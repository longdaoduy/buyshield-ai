"""
AI analysis engine — phân tích lừa đảo cọc hàng.

Pipeline:
  1. pplx-decider-v1.3:free (Decisions API) → structured risk signals
  2. google/gemini-2.0-flash-exp:free (Chat API) → explanation + recommendation viết tự nhiên bằng AI
"""
import os
import json
import requests
from models.schemas import AnalysisResult, InputType, RiskLevel, ShopProfile

OPENROUTER_DECISIONS_URL = "https://openrouter.ai/api/alpha/decisions"
OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions"
DECISIONS_MODEL = "perplexity/pplx-decider-v1.3:free"
CHAT_MODEL = "google/gemini-2.0-flash-exp:free"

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


# ── Chat API — AI viết explanation ──────────────────────────────────────────

def _call_chat_for_explanation(
    risk_level: str,
    score: int,
    red_flags: list[str],
    raw_input: str,
    shop_profile: ShopProfile | None,
) -> tuple[str, str]:
    """
    Gọi Gemini Flash để AI tự viết explanation và recommendation bằng tiếng Việt.
    Trả về (explanation, recommendation).
    """
    api_key = os.environ.get("OPENROUTER_API_KEY", "")

    # Tóm tắt context cho AI
    context_lines = [f"Mức độ rủi ro: {risk_level} (điểm {score}/100)"]
    if red_flags:
        context_lines.append("Dấu hiệu nguy hiểm phát hiện được:")
        for flag in red_flags:
            context_lines.append(f"  - {flag}")
    else:
        context_lines.append("Không phát hiện dấu hiệu nguy hiểm rõ ràng.")

    if shop_profile and not shop_profile.scrape_failed:
        context_lines.append(f"Nền tảng: {shop_profile.platform}")
        if shop_profile.created_days_ago is not None:
            context_lines.append(f"Tuổi shop: {shop_profile.created_days_ago} ngày")
        if shop_profile.total_sold is not None:
            context_lines.append(f"Đơn đã bán: {shop_profile.total_sold}")

    context_lines.append(f"\nNội dung người dùng gửi (tóm tắt):\n{raw_input[:500]}")

    prompt = f"""Bạn là chuyên gia chống lừa đảo thương mại điện tử tại Việt Nam.
Dựa trên kết quả phân tích sau, hãy viết:
1. "explanation": giải thích 2-3 câu tự nhiên, thân thiện, dễ hiểu bằng tiếng Việt về tình trạng của giao dịch này
2. "recommendation": một câu ngắn gọn khuyến nghị hành động cho người dùng

{chr(10).join(context_lines)}

Trả về JSON với 2 key: "explanation" và "recommendation".
Không dùng markdown, không giải thích thêm."""

    response = requests.post(
        url=OPENROUTER_CHAT_URL,
        headers={"Authorization": f"Bearer {api_key}", **HEADERS},
        data=json.dumps({
            "model": CHAT_MODEL,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.3,
        }),
        timeout=20,
    )
    response.raise_for_status()
    content = response.json()["choices"][0]["message"]["content"]
    
    # Try parse JSON from response (may have markdown wrapper)
    try:
        # Remove markdown code blocks if present
        clean = content.strip()
        if clean.startswith("```json"):
            clean = clean[7:]
        if clean.startswith("```"):
            clean = clean[3:]
        if clean.endswith("```"):
            clean = clean[:-3]
        data = json.loads(clean.strip())
        return data.get("explanation", ""), data.get("recommendation", "")
    except (json.JSONDecodeError, KeyError):
        # Fallback: parse manually if JSON failed
        lines = content.split("\n")
        explanation = recommendation = ""
        for line in lines:
            if "giải thích" in line.lower() or len(line) > 50:
                explanation = line.strip().strip('"-,.:')
            if "khuyến" in line.lower() or "nên" in line.lower():
                recommendation = line.strip().strip('"-,.:')
        return explanation or "Không rõ", recommendation or "Hãy cẩn thận"


# ── Main pipeline ────────────────────────────────────────────────────────────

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

    # Align score với risk_level
    if risk_level == RiskLevel.DANGER and score > 39:
        score = min(score, 39)
    elif risk_level == RiskLevel.SAFE and score < 70:
        score = max(score, 70)

    # Red flags từ noul answers
    deposit_prob = answers.get("has_deposit_request", {}).get("noul", 0)
    urgency_prob = answers.get("has_urgency_pressure", {}).get("noul", 0)
    offplatform_prob = answers.get("has_off_platform_push", {}).get("noul", 0)

    red_flags = []
    if deposit_prob > 0.6:
        red_flags.append("Yêu cầu đặt cọc hoặc chuyển khoản ngoài nền tảng")
    if urgency_prob > 0.6:
        red_flags.append("Sử dụng ngôn ngữ tạo áp lực, khan hiếm giả tạo")
    if offplatform_prob > 0.6:
        red_flags.append("Đẩy người mua ra ngoài nền tảng (Zalo, Messenger...)")

    if shop_profile and not shop_profile.scrape_failed:
        if (shop_profile.created_days_ago or 999) < 30:
            red_flags.append(f"Shop mới tạo chỉ {shop_profile.created_days_ago} ngày")
        if shop_profile.total_sold == 0:
            red_flags.append("Shop chưa có đơn hàng nào")
        if not shop_profile.is_verified and (shop_profile.rating_count or 0) < 10:
            red_flags.append("Shop chưa xác thực và ít lượt đánh giá")

    # Gọi AI viết explanation + recommendation
    try:
        explanation, recommendation = _call_chat_for_explanation(
            risk_level=risk_level.value,
            score=score,
            red_flags=red_flags,
            raw_input=raw_input,
            shop_profile=shop_profile,
        )
    except Exception as e:
        # Fallback đơn giản nếu chat API lỗi
        import traceback
        print(f"[ERROR] Chat API failed: {e}")
        traceback.print_exc()
        rec_map = {
            RiskLevel.SAFE: "Nên mua",
            RiskLevel.WARNING: "Cẩn thận, hãy kiểm tra thêm",
            RiskLevel.DANGER: "Không nên cọc tiền",
        }   
        explanation = "Không thể tạo giải thích chi tiết. Xem các dấu hiệu ở trên."
        recommendation = rec_map[risk_level]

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
      1. Decisions API → structured risk signals
      2. Chat API → AI viết explanation + recommendation
    """
    try:
        state = (
            _build_state_from_shop(shop_profile, raw_input)
            if shop_profile is not None
            else _build_state_from_chat(raw_input)
        )
        answers = _call_decisions_api(state)
        return _answers_to_result(answers, shop_profile, raw_input)
    except Exception:
        return _FALLBACK
