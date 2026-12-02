"""
AI analysis engine — phân tích lừa đảo cọc hàng.

Pipeline:
  1. typesafe/jev-1.14 (Decisions API) → AI phân tích risk signals
  2. Template engine → build DetailedAnalysis có cấu trúc từ AI signals
"""
import os
import json
import logging
from models.schemas import (
    AnalysisResult, DetailedAnalysis, RedFlagDetail,
    InputType, RiskLevel, Severity, ShopProfile,
)
import requests

logger = logging.getLogger(__name__)

OPENROUTER_DECISIONS_URL = "https://openrouter.ai/api/alpha/decisions"
DECISIONS_MODEL = "typesafe/jev-1.14"

HEADERS = {
    "Content-Type": "application/json",
    "HTTP-Referer": "https://buyshield.ai",
    "X-OpenRouter-Title": "BuyShield AI",
}


# ── Decisions API questions ──────────────────────────────────────────────────

SCAM_QUESTIONS = {
    "has_deposit_request": {
        "type": "noul",
        "instructions": (
            "Does the content contain a request for deposit, advance payment, "
            "or money transfer outside the platform (bank transfer, Momo, ZaloPay before receiving goods)?"
        ),
        "criteria": {
            "true": "Yes, there is a deposit or off-platform payment request",
            "false": "No such request found",
        },
    },
    "has_urgency_pressure": {
        "type": "noul",
        "instructions": (
            "Does the seller use urgency or artificial scarcity tactics? "
            "E.g. 'only 1 left', 'other buyers are waiting', 'must decide in 15 minutes', "
            "'chỉ còn 1 cái', 'đang có người khác hỏi'."
        ),
        "criteria": {
            "true": "Yes, urgency or scarcity tactics are used",
            "false": "No urgency tactics detected",
        },
    },
    "has_off_platform_push": {
        "type": "noul",
        "instructions": (
            "Does the seller push the buyer to communicate or transact outside the platform? "
            "E.g. switching to Zalo, Messenger, Telegram, or direct bank transfer."
        ),
        "criteria": {
            "true": "Yes, seller is pushing off-platform",
            "false": "No off-platform push detected",
        },
    },
    "has_impersonation": {
        "type": "noul",
        "instructions": (
            "Does the content suggest the seller is impersonating platform staff, "
            "customer support, or a well-known brand? "
            "E.g. claiming to be Shopee support, using official-looking logos, "
            "asking to cancel order and re-order through them for a 'discount'."
        ),
        "criteria": {
            "true": "Yes, impersonation or brand spoofing detected",
            "false": "No impersonation detected",
        },
    },
    "has_phishing_link": {
        "type": "noul",
        "instructions": (
            "Does the content contain suspicious links, fake domains, or URLs "
            "that mimic official platforms? E.g. shopee-khuyenmai.xyz, "
            "links sent via chat asking user to click for discount or verify account."
        ),
        "criteria": {
            "true": "Yes, phishing link or fake domain detected",
            "false": "No phishing link detected",
        },
    },
    "risk_category": {
        "type": "choice",
        "instructions": "Based on all the information provided, what is the overall fraud risk level?",
        "criteria": {
            "safe": "Low risk — seller appears legitimate, no red flags",
            "warning": "Medium risk — some suspicious signs, buyer should be cautious",
            "danger": "High risk — strong indicators of scam, do not send money",
        },
    },
    "trust_score": {
        "type": "score",
        "instructions": (
            "Rate the trustworthiness of this seller/shop "
            "from 0 (completely untrustworthy) to 1 (completely trustworthy)."
        ),
        "criteria": ["Completely untrustworthy (scam)", "Somewhat suspicious", "Trustworthy"],
    },
    "scam_type": {
        "type": "choice",
        "instructions": (
            "What is the most likely type of fraud or scam pattern detected? "
            "Choose the best match based on the content."
        ),
        "criteria": {
            "deposit_scam": "Lừa đảo cọc hàng — yêu cầu chuyển tiền trước khi nhận hàng",
            "impersonation": "Giả mạo nhân viên sàn / thương hiệu để lấy tiền hoặc thông tin",
            "off_platform": "Dẫn dụ ra ngoài nền tảng để giao dịch không được bảo vệ",
            "phishing": "Lừa đảo đường link / website giả mạo để lấy thông tin cá nhân",
            "fake_shop": "Shop giả mạo — mới tạo, không có lịch sử, hàng không thật",
            "none": "Không phát hiện dấu hiệu lừa đảo rõ ràng",
        },
    },
}


# ── State builders ───────────────────────────────────────────────────────────

def _build_state_from_chat(chat_text: str) -> list:
    return [
        "Bạn là chuyên gia chống lừa đảo thương mại điện tử tại Việt Nam.",
        f"Đoạn hội thoại giữa người mua và người bán:\n{chat_text[:3000]}",
    ]


def _build_state_from_shop(shop: ShopProfile, url: str) -> list:
    if shop.scrape_failed:
        return [
            "Bạn là chuyên gia chống lừa đảo thương mại điện tử tại Việt Nam.",
            f"Thông tin shop (không scrape được tự động): URL = {url}, nền tảng = {shop.platform}",
        ]
    lines = [f"Thông tin shop trên {shop.platform}:"]
    if shop.shop_name:
        lines.append(f"Tên shop: {shop.shop_name}")
    if shop.created_days_ago is not None:
        lines.append(f"Tuổi shop: {shop.created_days_ago} ngày")
    if shop.rating is not None:
        lines.append(f"Rating: {shop.rating}/5 ({shop.rating_count or 0} đánh giá)")
    if shop.response_rate is not None:
        lines.append(f"Tỷ lệ phản hồi: {shop.response_rate}%")
    if shop.total_sold is not None:
        lines.append(f"Tổng đơn đã bán: {shop.total_sold}")
    if shop.follower_count is not None:
        lines.append(f"Người theo dõi: {shop.follower_count}")
    if shop.is_verified is not None:
        lines.append(f"Đã xác thực/Mall: {'Có' if shop.is_verified else 'Không'}")
    if shop.item_count is not None:
        lines.append(f"Số sản phẩm: {shop.item_count}")
    return [
        "Bạn là chuyên gia chống lừa đảo thương mại điện tử tại Việt Nam.",
        "\n".join(lines),
    ]


def _call_decisions_api(state: list) -> dict:
    api_key = os.environ.get("OPENROUTER_API_KEY", "")
    response = requests.post(
        url=OPENROUTER_DECISIONS_URL,
        headers={"Authorization": f"Bearer {api_key}", **HEADERS},
        data=json.dumps({"model": DECISIONS_MODEL, "state": state, "questions": SCAM_QUESTIONS}),
        timeout=30,
    )
    response.raise_for_status()
    return response.json().get("answers", {})


# ── Detailed analysis builder ────────────────────────────────────────────────

_SCAM_TYPE_LABELS = {
    "deposit_scam": "Lừa đảo cọc hàng / Yêu cầu chuyển tiền trước",
    "impersonation": "Giả mạo nhân viên sàn hoặc thương hiệu",
    "off_platform": "Dẫn dụ giao dịch ngoài nền tảng",
    "phishing": "Đường link / website giả mạo",
    "fake_shop": "Shop giả mạo không có lịch sử",
    "none": "Không phát hiện lừa đảo rõ ràng",
}

_PSYCHOLOGY_BY_SCAM = {
    "deposit_scam": [
        "Tạo cảm giác khan hiếm (chỉ còn 1 sản phẩm)",
        "Tạo áp lực thời gian để hạn chế suy nghĩ",
    ],
    "impersonation": [
        "Lợi dụng lòng tin vào thương hiệu lớn",
        "Tạo cảm giác uy tín giả tạo qua logo / ngôn ngữ chính thức",
    ],
    "off_platform": [
        "Hứa hẹn ưu đãi, giảm giá nếu giao dịch ngoài app",
        "Tạo cảm giác thân thiện để giảm cảnh giác",
    ],
    "phishing": [
        "Tạo trang web giả giống thật để đánh lừa thị giác",
        "Đánh vào sự tò mò hoặc lòng tham (trúng thưởng, hoàn tiền)",
    ],
    "fake_shop": [
        "Rating ảo, đánh giá giả để tạo tin tưởng",
        "Giá quá rẻ so với thị trường để thu hút người mua",
    ],
    "none": [],
}

_ACTIONS_BY_RISK = {
    RiskLevel.DANGER: {
        "nen_lam": [
            "Dừng ngay mọi giao dịch với người bán này.",
            "Chặn và báo cáo tài khoản trong ứng dụng.",
            "Chỉ mua hàng và thanh toán trực tiếp trên nền tảng chính thức.",
        ],
        "tuyet_doi_tranh": [
            "Không chuyển khoản hay đặt cọc trước khi nhận hàng qua nền tảng.",
            "Không nhắn tin hay giao dịch ngoài ứng dụng (Zalo, Messenger, Telegram).",
            "Không nhấn vào đường link lạ được gửi trong tin nhắn.",
            "Không cung cấp mã OTP, mật khẩu hoặc thông tin cá nhân.",
        ],
    },
    RiskLevel.WARNING: {
        "nen_lam": [
            "Kiểm tra kỹ lịch sử shop, đánh giá và số đơn hàng đã bán.",
            "Chỉ thanh toán qua hệ thống của nền tảng để được bảo vệ.",
            "Hỏi thêm thông tin sản phẩm và yêu cầu ảnh thực tế trước khi đặt.",
        ],
        "tuyet_doi_tranh": [
            "Không chuyển khoản trực tiếp khi chưa chắc chắn về độ uy tín.",
            "Không bỏ qua những dấu hiệu bất thường trong cách giao tiếp.",
        ],
    },
    RiskLevel.SAFE: {
        "nen_lam": [
            "Tiếp tục giao dịch bình thường qua nền tảng.",
            "Luôn giữ toàn bộ giao dịch trong ứng dụng để được bảo vệ.",
        ],
        "tuyet_doi_tranh": [
            "Không chuyển khoản ngoài nền tảng dù người bán có vẻ uy tín.",
        ],
    },
}


def _prob_to_severity(prob: float) -> Severity:
    if prob >= 0.7:
        return Severity.HIGH
    if prob >= 0.45:
        return Severity.MEDIUM
    return Severity.LOW


def _build_red_flag_details(
    answers: dict,
    shop_profile: ShopProfile | None,
    raw_input: str,
) -> list[RedFlagDetail]:
    """Build danh sách RedFlagDetail có bằng chứng và giải thích."""
    details: list[RedFlagDetail] = []

    deposit_prob = answers.get("has_deposit_request", {}).get("noul", 0)
    urgency_prob = answers.get("has_urgency_pressure", {}).get("noul", 0)
    offplatform_prob = answers.get("has_off_platform_push", {}).get("noul", 0)
    impersonation_prob = answers.get("has_impersonation", {}).get("noul", 0)
    phishing_prob = answers.get("has_phishing_link", {}).get("noul", 0)

    if deposit_prob > 0.4:
        details.append(RedFlagDetail(
            tieu_chi="Yêu cầu đặt cọc / chuyển khoản trước",
            muc_do_nghiem_trong=_prob_to_severity(deposit_prob),
            bang_chung=_extract_evidence(raw_input, ["cọc", "chuyển khoản", "momo", "bank", "chuyển tiền", "thanh toán trước"]),
            giai_thich="Các sàn TMĐT không yêu cầu chuyển tiền trực tiếp — mọi thanh toán phải qua hệ thống của nền tảng để được bảo vệ.",
        ))

    if urgency_prob > 0.4:
        details.append(RedFlagDetail(
            tieu_chi="Tạo áp lực thời gian / khan hiếm giả tạo",
            muc_do_nghiem_trong=_prob_to_severity(urgency_prob),
            bang_chung=_extract_evidence(raw_input, ["chỉ còn", "đang có người", "hết hàng", "nhanh lên", "giờ", "phút", "flash sale"]),
            giai_thich="Chiến thuật tạo áp lực nhằm ngăn người mua suy nghĩ kỹ. Người bán uy tín không cần thúc ép.",
        ))

    if offplatform_prob > 0.4:
        details.append(RedFlagDetail(
            tieu_chi="Dẫn dụ giao dịch ngoài nền tảng",
            muc_do_nghiem_trong=_prob_to_severity(offplatform_prob),
            bang_chung=_extract_evidence(raw_input, ["zalo", "messenger", "telegram", "số điện thoại", "chat ngoài", "số tài khoản"]),
            giai_thich="Giao dịch ngoài nền tảng khiến người mua mất hoàn toàn sự bảo vệ từ chính sách hoàn tiền của sàn.",
        ))

    if impersonation_prob > 0.4:
        details.append(RedFlagDetail(
            tieu_chi="Giả mạo nhân viên / thương hiệu chính thức",
            muc_do_nghiem_trong=_prob_to_severity(impersonation_prob),
            bang_chung=_extract_evidence(raw_input, ["shopee", "lazada", "tiktok", "nhân viên", "hỗ trợ", "cskh", "admin", "official"]),
            giai_thich="Nhân viên sàn TMĐT không bao giờ liên hệ trực tiếp qua chat để yêu cầu hủy đơn hay chuyển khoản.",
        ))

    if phishing_prob > 0.4:
        details.append(RedFlagDetail(
            tieu_chi="Đường link / tên miền đáng ngờ",
            muc_do_nghiem_trong=_prob_to_severity(phishing_prob),
            bang_chung=_extract_evidence(raw_input, ["http", "www.", ".xyz", ".top", ".club", "bit.ly", "tinyurl", "link"]),
            giai_thich="Tên miền giả mạo được thiết kế giống trang chính thức để đánh lừa người dùng nhập thông tin cá nhân.",
        ))

    # Shop-based flags
    if shop_profile and not shop_profile.scrape_failed:
        if (shop_profile.created_days_ago or 999) < 30:
            details.append(RedFlagDetail(
                tieu_chi="Shop mới tạo",
                muc_do_nghiem_trong=Severity.MEDIUM,
                bang_chung=f"Shop chỉ mới tạo {shop_profile.created_days_ago} ngày",
                giai_thich="Shop mới thiếu lịch sử giao dịch để xác minh độ uy tín. Rủi ro cao hơn so với shop lâu năm.",
            ))
        if shop_profile.total_sold == 0:
            details.append(RedFlagDetail(
                tieu_chi="Chưa có đơn hàng nào",
                muc_do_nghiem_trong=Severity.MEDIUM,
                bang_chung="Tổng đơn đã bán: 0",
                giai_thich="Shop chưa có bất kỳ giao dịch thành công nào. Không có cơ sở để đánh giá độ tin cậy.",
            ))
        if not shop_profile.is_verified and (shop_profile.rating_count or 0) < 10:
            details.append(RedFlagDetail(
                tieu_chi="Chưa xác thực, ít đánh giá",
                muc_do_nghiem_trong=Severity.LOW,
                bang_chung=f"Chưa xác thực · {shop_profile.rating_count or 0} đánh giá",
                giai_thich="Shop chưa được nền tảng xác minh danh tính và có rất ít đánh giá từ người mua thực.",
            ))

    return details


def _extract_evidence(text: str, keywords: list[str]) -> str:
    """Tìm câu hoặc đoạn trong raw_input có chứa keyword để làm bằng chứng."""
    text_lower = text.lower()
    for kw in keywords:
        idx = text_lower.find(kw.lower())
        if idx != -1:
            # Lấy 80 ký tự xung quanh keyword
            start = max(0, idx - 30)
            end = min(len(text), idx + 50)
            snippet = text[start:end].strip()
            # Làm sạch xuống dòng
            snippet = " ".join(snippet.split())
            return f'"{snippet}..."' if len(snippet) >= 10 else f'Phát hiện từ khóa: "{kw}"'
    return "Phát hiện qua phân tích ngữ cảnh toàn bộ nội dung"


def _detect_input_data_type(shop_profile: ShopProfile | None, raw_input: str) -> str:
    if shop_profile:
        platform = shop_profile.platform.lower()
        if platform in ("shopee", "tiktok"):
            return "LINK_SAN_TMDT"
        if platform == "facebook":
            return "LINK_MXH"
    if raw_input.startswith("[Phân tích từ ảnh"):
        return "ANH_HOI_THOAI"
    return "DOAN_CHAT"


def _build_detailed_analysis(
    answers: dict,
    risk_level: RiskLevel,
    shop_profile: ShopProfile | None,
    raw_input: str,
) -> DetailedAnalysis:
    scam_type = answers.get("scam_type", {}).get("choice", "none")
    loai_hinh = _SCAM_TYPE_LABELS.get(scam_type, "Không xác định")
    tam_ly = _PSYCHOLOGY_BY_SCAM.get(scam_type, [])

    dau_hieu = _build_red_flag_details(answers, shop_profile, raw_input)

    # Tóm tắt dựa trên risk level và scam type
    if risk_level == RiskLevel.DANGER:
        tom_tat = f"Phát hiện dấu hiệu lừa đảo rõ ràng: {loai_hinh.lower()}. Không nên tiếp tục giao dịch."
    elif risk_level == RiskLevel.WARNING:
        tom_tat = f"Có một số điểm bất thường cần chú ý: {loai_hinh.lower()}. Hãy kiểm tra kỹ trước khi quyết định."
    else:
        tom_tat = "Không phát hiện dấu hiệu lừa đảo rõ ràng. Giao dịch có vẻ bình thường."

    actions = _ACTIONS_BY_RISK[risk_level]

    return DetailedAnalysis(
        loai_du_lieu=_detect_input_data_type(shop_profile, raw_input),
        loai_hinh_nghi_ngo=loai_hinh,
        tom_tat=tom_tat,
        dau_hieu=dau_hieu,
        tam_ly_thao_tung=tam_ly,
        nen_lam=actions["nen_lam"],
        tuyet_doi_tranh=actions["tuyet_doi_tranh"],
    )


# ── Score + risk builders ────────────────────────────────────────────────────

def _build_recommendation(risk_level: RiskLevel) -> str:
    return {
        RiskLevel.SAFE: "Bạn có thể mua hàng, nhớ đặt qua nền tảng để được bảo vệ",
        RiskLevel.WARNING: "Hãy cẩn thận và kiểm tra kỹ trước khi quyết định",
        RiskLevel.DANGER: "Không nên cọc tiền! Rất có thể đây là lừa đảo",
    }[risk_level]


def _answers_to_result(
    answers: dict,
    shop_profile: ShopProfile | None,
    raw_input: str,
) -> AnalysisResult:
    # Score từ trust_score
    raw_trust = answers.get("trust_score", {}).get("score", 0.5)
    score = max(0, min(100, int(raw_trust * 100)))

    # Risk level từ risk_category
    risk_choice = answers.get("risk_category", {}).get("choice", "warning")
    risk_level_map = {"safe": RiskLevel.SAFE, "warning": RiskLevel.WARNING, "danger": RiskLevel.DANGER}
    risk_level = risk_level_map.get(risk_choice, RiskLevel.WARNING)

    # Đảm bảo score và risk_level khớp nhau
    if score >= 70:
        risk_level = RiskLevel.SAFE
    elif score <= 39:
        risk_level = RiskLevel.DANGER
    else:
        if risk_level not in (RiskLevel.WARNING, RiskLevel.DANGER, RiskLevel.SAFE):
            risk_level = RiskLevel.WARNING

    if risk_level == RiskLevel.DANGER and score > 39:
        score = min(score, 39)
    elif risk_level == RiskLevel.SAFE and score < 70:
        score = max(score, 70)
    elif risk_level == RiskLevel.WARNING:
        score = max(40, min(69, score))

    # Red flags (simple list — backward compat)
    deposit_prob = answers.get("has_deposit_request", {}).get("noul", 0)
    urgency_prob = answers.get("has_urgency_pressure", {}).get("noul", 0)
    offplatform_prob = answers.get("has_off_platform_push", {}).get("noul", 0)
    impersonation_prob = answers.get("has_impersonation", {}).get("noul", 0)
    phishing_prob = answers.get("has_phishing_link", {}).get("noul", 0)

    red_flags: list[str] = []
    if deposit_prob > 0.4:
        red_flags.append("Yêu cầu đặt cọc hoặc chuyển khoản ngoài nền tảng")
    if urgency_prob > 0.4:
        red_flags.append("Sử dụng ngôn ngữ tạo áp lực, khan hiếm giả tạo")
    if offplatform_prob > 0.4:
        red_flags.append("Đẩy người mua ra ngoài nền tảng (Zalo, Messenger...)")
    if impersonation_prob > 0.4:
        red_flags.append("Giả mạo nhân viên sàn hoặc thương hiệu chính thức")
    if phishing_prob > 0.4:
        red_flags.append("Chứa đường link hoặc tên miền đáng ngờ")

    if shop_profile and not shop_profile.scrape_failed:
        if (shop_profile.created_days_ago or 999) < 30:
            red_flags.append(f"Shop mới tạo chỉ {shop_profile.created_days_ago} ngày")
        if shop_profile.total_sold == 0:
            red_flags.append("Shop chưa có đơn hàng nào")
        if not shop_profile.is_verified and (shop_profile.rating_count or 0) < 10:
            red_flags.append("Shop chưa xác thực và ít lượt đánh giá")

    # Explanation ngắn gọn cho score card
    if risk_level == RiskLevel.SAFE:
        explanation = "Giao dịch này có vẻ an toàn. Không phát hiện dấu hiệu lừa đảo rõ ràng."
    elif red_flags:
        explanation = f"Phát hiện {len(red_flags)} dấu hiệu đáng ngờ. Xem chi tiết bên dưới."
    elif risk_level == RiskLevel.DANGER:
        explanation = "Giao dịch này có nhiều dấu hiệu đáng ngờ, hãy kiểm tra kỹ trước khi thanh toán."
    else:
        explanation = "Có vài điểm cần lưu ý trong giao dịch này."

    # Build detailed analysis
    detailed = _build_detailed_analysis(answers, risk_level, shop_profile, raw_input)

    return AnalysisResult(
        score=score,
        risk_level=risk_level,
        red_flags=red_flags,
        explanation=explanation,
        recommendation=_build_recommendation(risk_level),
        shop_profile=shop_profile,
        detailed=detailed,
    )


_FALLBACK = AnalysisResult(
    score=50,
    risk_level=RiskLevel.WARNING,
    red_flags=[],
    explanation="Không thể phân tích tự động, hãy kiểm tra thủ công.",
    recommendation="Cẩn thận, hãy kiểm tra thêm",
    detailed=None,
)


async def analyze_with_gemini(
    input_type: InputType,
    raw_input: str,
    shop_profile: ShopProfile | None,
) -> AnalysisResult:
    """
    Pipeline:
      1. Decisions API (typesafe/jev-1.14) → structured risk signals
      2. Template → DetailedAnalysis với bằng chứng và hành động cụ thể
    """
    try:
        state = (
            _build_state_from_shop(shop_profile, raw_input)
            if shop_profile is not None
            else _build_state_from_chat(raw_input)
        )
        answers = _call_decisions_api(state)
        return _answers_to_result(answers, shop_profile, raw_input)
    except Exception as e:
        logger.error("Decisions API error: %s", e, exc_info=True)
        return _FALLBACK
