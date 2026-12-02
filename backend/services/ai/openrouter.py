"""
AI analysis engine — phân tích lừa đảo cọc hàng.

Pipeline:
  1. typesafe/jev-1.14 (Decisions API) → AI phân tích risk signals (deposit, urgency, trust score...)
  2. Template engine → tạo explanation tự nhiên từ risk signals
"""
import os
import json
import logging
import requests
from models.schemas import AnalysisResult, InputType, RiskLevel, ShopProfile

logger = logging.getLogger(__name__)

OPENROUTER_DECISIONS_URL = "https://openrouter.ai/api/alpha/decisions"
DECISIONS_MODEL = "typesafe/jev-1.14"

HEADERS = {
    "Content-Type": "application/json",
    "HTTP-Referer": "https://buyshield.ai",
    "X-OpenRouter-Title": "BuyShield AI",
}


# ── Decisions API ────────────────────────────────────────────────────────────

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
    "risk_category": {
        "type": "choice",
        "instructions": (
            "Based on all the information provided, what is the overall fraud risk level?"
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
            "Rate the trustworthiness of this seller/shop "
            "from 0 (completely untrustworthy) to 1 (completely trustworthy)."
        ),
        "criteria": ["Completely untrustworthy (scam)", "Somewhat suspicious", "Trustworthy"],
    },
}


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


# ── Main pipeline ────────────────────────────────────────────────────────────

def _build_explanation(
    risk_level: RiskLevel,
    red_flags: list[str],
    shop_profile: ShopProfile | None,
    deposit_prob: float = 0.0,
    urgency_prob: float = 0.0,
    offplatform_prob: float = 0.0,
) -> str:
    """Tạo explanation tự nhiên dựa trên risk signals từ AI."""
    if risk_level == RiskLevel.SAFE:
        return "Giao dịch này có vẻ an toàn. Không phát hiện dấu hiệu lừa đảo rõ ràng."

    # Nếu có red_flags đã xác nhận → dùng chúng
    if red_flags:
        if risk_level == RiskLevel.DANGER:
            if any("cọc" in f.lower() or "chuyển khoản" in f.lower() for f in red_flags):
                base = "Đây là dấu hiệu lừa đảo rõ ràng! Người bán yêu cầu bạn chuyển tiền trước khi nhận hàng."
            else:
                base = "Giao dịch này có nhiều dấu hiệu đáng ngờ."
        else:
            base = "Shop này có một số điểm cần lưu ý." if (shop_profile and not shop_profile.scrape_failed) else "Có vài dấu hiệu cần cẩn thận trong cuộc trò chuyện này."
        return f"{base} {' '.join(red_flags[:2])}."

    # Không có red_flags → dùng xác suất noul thô để tạo câu cụ thể
    hints = []
    if deposit_prob > 0.3:
        hints.append("có dấu hiệu yêu cầu chuyển tiền hoặc đặt cọc ngoài nền tảng")
    if urgency_prob > 0.3:
        hints.append("người bán tạo áp lực hoặc khan hiếm giả tạo")
    if offplatform_prob > 0.3:
        hints.append("cuộc trò chuyện bị đẩy ra ngoài ứng dụng")

    if hints:
        joined = ", ".join(hints).capitalize() + "."
        prefix = "Cảnh báo: " if risk_level == RiskLevel.DANGER else "Lưu ý: "
        return prefix + joined

    # Fallback cuối cùng
    if risk_level == RiskLevel.DANGER:
        return "Giao dịch này có nhiều dấu hiệu đáng ngờ, hãy kiểm tra kỹ trước khi thanh toán."
    return "Có vài điểm cần lưu ý trong giao dịch này."


def _build_recommendation(risk_level: RiskLevel) -> str:
    """Recommendation ngắn gọn, actionable"""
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
    # Score từ trust_score (0 = không tin tưởng, 1 = tin tưởng)
    raw_trust = answers.get("trust_score", {}).get("score", 0.5)
    score = max(0, min(100, int(raw_trust * 100)))

    # Risk level từ risk_category
    risk_choice = answers.get("risk_category", {}).get("choice", "warning")
    risk_level_map = {"safe": RiskLevel.SAFE, "warning": RiskLevel.WARNING, "danger": RiskLevel.DANGER}
    risk_level = risk_level_map.get(risk_choice, RiskLevel.WARNING)

    # ĐẢM BẢO score và risk_level LUÔN khớp nhau:
    # - DANGER: 0-39 điểm
    # - WARNING: 40-69 điểm  
    # - SAFE: 70-100 điểm
    
    # Trường hợp 1: Score và risk_level mâu thuẫn → ƯU TIÊN SCORE (tin AI trust_score hơn)
    if score >= 70:
        risk_level = RiskLevel.SAFE
    elif score <= 39:
        risk_level = RiskLevel.DANGER
    else:
        # Score 40-69 → giữ risk_level từ AI hoặc default WARNING
        if risk_level not in [RiskLevel.WARNING, RiskLevel.DANGER, RiskLevel.SAFE]:
            risk_level = RiskLevel.WARNING
    
    # Trường hợp 2: Điều chỉnh score để khớp với risk_level (chỉ khi cần)
    if risk_level == RiskLevel.DANGER and score > 39:
        score = min(score, 39)
    elif risk_level == RiskLevel.SAFE and score < 70:
        score = max(score, 70)
    elif risk_level == RiskLevel.WARNING:
        # Đảm bảo WARNING nằm trong 40-69
        if score < 40:
            score = 40
        elif score > 69:
            score = 69

    # Red flags từ noul answers — ngưỡng 0.4 để bắt được nhiều tín hiệu thật hơn
    deposit_prob = answers.get("has_deposit_request", {}).get("noul", 0)
    urgency_prob = answers.get("has_urgency_pressure", {}).get("noul", 0)
    offplatform_prob = answers.get("has_off_platform_push", {}).get("noul", 0)

    red_flags = []
    if deposit_prob > 0.4:
        red_flags.append("Yêu cầu đặt cọc hoặc chuyển khoản ngoài nền tảng")
    if urgency_prob > 0.4:
        red_flags.append("Sử dụng ngôn ngữ tạo áp lực, khan hiếm giả tạo")
    if offplatform_prob > 0.4:
        red_flags.append("Đẩy người mua ra ngoài nền tảng (Zalo, Messenger...)")

    if shop_profile and not shop_profile.scrape_failed:
        if (shop_profile.created_days_ago or 999) < 30:
            red_flags.append(f"Shop mới tạo chỉ {shop_profile.created_days_ago} ngày")
        if shop_profile.total_sold == 0:
            red_flags.append("Shop chưa có đơn hàng nào")
        if not shop_profile.is_verified and (shop_profile.rating_count or 0) < 10:
            red_flags.append("Shop chưa xác thực và ít lượt đánh giá")

    # Build natural explanation và recommendation từ AI risk signals
    explanation = _build_explanation(
        risk_level, red_flags, shop_profile,
        deposit_prob=deposit_prob,
        urgency_prob=urgency_prob,
        offplatform_prob=offplatform_prob,
    )
    recommendation = _build_recommendation(risk_level)

    return AnalysisResult(
        score=score,
        risk_level=risk_level,
        red_flags=red_flags,
        explanation=explanation,
        recommendation=recommendation,
        shop_profile=shop_profile,
    )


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
    Pipeline:
      1. Decisions API (typesafe/jev-1.14) → AI structured risk analysis
      2. Template → natural Vietnamese explanation from AI signals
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
