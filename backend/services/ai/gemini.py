"""
AI analysis engine — phân tích lừa đảo cọc hàng.

Dùng OpenRouter Decisions API với model perplexity/pplx-decider-v1.3:free.
API endpoint: https://openrouter.ai/api/alpha/decisions

Decisions API trả về structured answers thay vì free-form text:
  - noul: xác suất 0-1 (no → yes)
  - choice: chọn 1 trong N option kèm phân phối xác suất
  - score: điểm số kèm phân phối
"""
import os
import json
import requests
from models.schemas import AnalysisResult, InputType, RiskLevel, ShopProfile

OPENROUTER_API_URL = "https://openrouter.ai/api/alpha/decisions"
MODEL = "perplexity/pplx-decider-v1.3:free"


def _build_state_from_chat(chat_text: str) -> list:
    """Tạo state cho Decisions API từ đoạn chat text"""
    return [
        "Bạn là chuyên gia chống lừa đảo thương mại điện tử tại Việt Nam.",
        f"Đoạn hội thoại giữa người mua và người bán:\n{chat_text[:3000]}",
    ]


def _build_state_from_shop(shop: ShopProfile, url: str) -> list:
    """Tạo state cho Decisions API từ dữ liệu shop"""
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


# Các câu hỏi structured gửi cho Decisions API
SCAM_QUESTIONS = {
    "has_deposit_request": {
        "type": "noul",
        "instructions": (
            "Does the content contain a request for deposit, advance payment, "
            "or money transfer outside the platform (e.g. bank transfer, Momo, ZaloPay "
            "before receiving goods)?"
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
            "E.g. switching to Zalo, Messenger, Telegram, WhatsApp, or direct bank transfer."
        ),
        "criteria": {
            "true": "Yes, seller is pushing off-platform",
            "false": "No off-platform push detected",
        },
    },
    "risk_category": {
        "type": "choice",
        "instructions": (
            "Based on all the information provided, what is the overall fraud risk level "
            "for this transaction?"
        ),
        "criteria": {
            "safe": "Low risk — seller appears legitimate, no red flags",
            "warning": "Medium risk — some suspicious signs, buyer should be cautious",
            "danger": "High risk — strong indicators of scam, do not send money",
        },
    },
    "trust_score": {
        "type": "score",
        "instructions": (
            "Rate the trustworthiness of this seller/shop on a scale from 0 (completely untrustworthy) "
            "to 1 (completely trustworthy)."
        ),
        "criteria": ["Completely untrustworthy (scam)", "Somewhat suspicious", "Trustworthy"],
    },
}


def _call_decisions_api(state: list) -> dict:
    """Gọi OpenRouter Decisions API, trả về answers dict"""
    api_key = os.environ.get("OPENROUTER_API_KEY", "")

    response = requests.post(
        url=OPENROUTER_API_URL,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://buyshield.ai",
            "X-OpenRouter-Title": "BuyShield AI",
        },
        data=json.dumps({
            "model": MODEL,
            "state": state,
            "questions": SCAM_QUESTIONS,
        }),
        timeout=30,
    )
    response.raise_for_status()
    return response.json().get("answers", {})


def _answers_to_result(answers: dict, shop_profile: ShopProfile | None) -> AnalysisResult:
    """Chuyển structured answers từ Decisions API thành AnalysisResult"""

    # Lấy trust score (0-1) → đổi sang 0-100 (100 = an toàn)
    raw_trust = answers.get("trust_score", {}).get("score", 0.5)
    score = max(0, min(100, int(raw_trust * 100)))

    # Lấy risk category
    risk_choice = answers.get("risk_category", {}).get("choice", "warning")
    risk_level_map = {"safe": RiskLevel.SAFE, "warning": RiskLevel.WARNING, "danger": RiskLevel.DANGER}
    risk_level = risk_level_map.get(risk_choice, RiskLevel.WARNING)

    # Override score nếu risk category không khớp
    if risk_level == RiskLevel.DANGER and score > 39:
        score = min(score, 39)
    elif risk_level == RiskLevel.SAFE and score < 70:
        score = max(score, 70)

    # Tổng hợp red flags từ noul answers
    red_flags = []
    deposit_prob = answers.get("has_deposit_request", {}).get("noul", 0)
    urgency_prob = answers.get("has_urgency_pressure", {}).get("noul", 0)
    offplatform_prob = answers.get("has_off_platform_push", {}).get("noul", 0)

    if deposit_prob > 0.6:
        red_flags.append("Yêu cầu đặt cọc hoặc chuyển khoản ngoài nền tảng")
    if urgency_prob > 0.6:
        red_flags.append("Sử dụng ngôn ngữ tạo áp lực, khan hiếm giả tạo")
    if offplatform_prob > 0.6:
        red_flags.append("Đẩy người mua ra ngoài nền tảng (Zalo, Messenger...)")

    # Thêm red flag cho shop data nếu có
    if shop_profile and not shop_profile.scrape_failed:
        if shop_profile.created_days_ago is not None and shop_profile.created_days_ago < 30:
            red_flags.append(f"Shop mới tạo chỉ {shop_profile.created_days_ago} ngày")
        if shop_profile.total_sold is not None and shop_profile.total_sold == 0:
            red_flags.append("Shop chưa có đơn hàng nào")
        if shop_profile.is_verified is False and (shop_profile.rating_count or 0) < 10:
            red_flags.append("Shop chưa xác thực và ít lượt đánh giá")

    # Sinh explanation từ kết quả
    explanation = _build_explanation(risk_level, red_flags, deposit_prob, urgency_prob, offplatform_prob)

    # Recommendation
    recommendation_map = {
        RiskLevel.SAFE: "Nên mua",
        RiskLevel.WARNING: "Cẩn thận, hãy kiểm tra thêm",
        RiskLevel.DANGER: "Không nên cọc tiền",
    }

    return AnalysisResult(
        score=score,
        risk_level=risk_level,
        red_flags=red_flags,
        explanation=explanation,
        recommendation=recommendation_map[risk_level],
        shop_profile=shop_profile,
    )


def _build_explanation(
    risk_level: RiskLevel,
    red_flags: list[str],
    deposit_prob: float,
    urgency_prob: float,
    offplatform_prob: float,
) -> str:
    """Tạo giải thích tiếng Việt từ kết quả phân tích"""
    if risk_level == RiskLevel.SAFE:
        return (
            "Người bán có vẻ đáng tin cậy. Không phát hiện dấu hiệu lừa đảo rõ ràng. "
            "Bạn vẫn nên thanh toán qua nền tảng để được bảo vệ."
        )

    parts = []

    if deposit_prob > 0.6:
        parts.append("phát hiện yêu cầu đặt cọc hoặc chuyển khoản ngoài nền tảng — đây là dấu hiệu lừa đảo phổ biến nhất")
    if urgency_prob > 0.6:
        parts.append("người bán tạo áp lực thời gian hoặc khan hiếm giả tạo để thúc ép quyết định nhanh")
    if offplatform_prob > 0.6:
        parts.append("người bán đang cố đẩy cuộc trò chuyện ra ngoài nền tảng, bỏ qua bảo vệ của sàn")

    if not parts:
        if risk_level == RiskLevel.WARNING:
            return "Có một số dấu hiệu đáng ngờ. Hãy kiểm tra kỹ trước khi quyết định mua."
        return "Nhiều dấu hiệu rủi ro được phát hiện. Không nên chuyển tiền hay đặt cọc."

    base = "AI phát hiện: " + "; ".join(parts) + "."
    if risk_level == RiskLevel.DANGER:
        base += " Khuyến nghị KHÔNG đặt cọc hay chuyển khoản cho người bán này."
    else:
        base += " Hãy thận trọng và ưu tiên thanh toán qua nền tảng."

    return base


_FALLBACK = AnalysisResult(
    score=50,
    risk_level=RiskLevel.WARNING,
    red_flags=[],
    explanation="Không thể phân tích tự động, hãy kiểm tra thủ công.",
    recommendation="Cẩn thận, hãy kiểm tra thêm",
)


async def analyze_with_gemini(
    input_type: InputType,
    raw_input: str,
    shop_profile: ShopProfile | None,
) -> AnalysisResult:
    """
    Gọi OpenRouter Decisions API để phân tích và trả về AnalysisResult.
    Giữ tên hàm analyze_with_gemini để không phá vỡ router hiện tại.
    """
    try:
        if shop_profile is not None:
            state = _build_state_from_shop(shop_profile, raw_input)
        else:
            state = _build_state_from_chat(raw_input)

        answers = _call_decisions_api(state)
        return _answers_to_result(answers, shop_profile)

    except Exception:
        return _FALLBACK
