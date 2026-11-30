"""
Vision service — phân tích ảnh screenshot chat bằng pplx-decider-v1.3:free.

Dùng OpenRouter Decisions API với ảnh trong state.
Model trả về structured answers (noul, choice, score) thay vì free-form text.
"""
import os
import json
import requests

OPENROUTER_DECISIONS_URL = "https://openrouter.ai/api/alpha/decisions"
VISION_MODEL = "perplexity/pplx-decider-v1.3:free"

# Câu hỏi structured để phân tích ảnh screenshot chat
IMAGE_SCAM_QUESTIONS = {
    "is_chat_screenshot": {
        "type": "noul",
        "instructions": "Is this image a screenshot of a chat conversation between a buyer and a seller?",
        "criteria": {
            "true": "Yes, this is a chat/messaging conversation screenshot",
            "false": "No, this is not a chat screenshot (product photo, receipt, etc.)",
        },
    },
    "has_deposit_request": {
        "type": "noul",
        "instructions": (
            "Does the chat in this image contain a request for deposit, advance payment, "
            "or money transfer outside the platform? "
            "Look for Vietnamese phrases like: đặt cọc, cọc tiền, chuyển khoản, "
            "chuyển tiền trước, thanh toán trước."
        ),
        "criteria": {
            "true": "Yes, there is a deposit or advance payment request",
            "false": "No such request found",
        },
    },
    "has_urgency_pressure": {
        "type": "noul",
        "instructions": (
            "Does the seller in this chat use urgency or artificial scarcity tactics? "
            "Look for: chỉ còn X cái, đang có người khác hỏi, "
            "quyết định trong X phút, flash sale hết hôm nay."
        ),
        "criteria": {
            "true": "Yes, urgency or scarcity tactics are used",
            "false": "No urgency tactics detected",
        },
    },
    "has_off_platform_push": {
        "type": "noul",
        "instructions": (
            "Does the seller push the buyer to chat or pay outside the platform? "
            "Look for: chat qua Zalo, nhắn Messenger, chuyển khoản thẳng, "
            "không cần đặt qua app."
        ),
        "criteria": {
            "true": "Yes, seller is pushing off-platform communication or payment",
            "false": "No off-platform push detected",
        },
    },
    "risk_category": {
        "type": "choice",
        "instructions": (
            "Based on the chat visible in this image, what is the overall fraud risk level?"
        ),
        "criteria": {
            "safe": "Low risk — normal conversation, no red flags",
            "warning": "Medium risk — some suspicious signs",
            "danger": "High risk — clear scam indicators, do not send money",
        },
    },
    "trust_score": {
        "type": "score",
        "instructions": "Rate the seller's trustworthiness based on the chat in this image.",
        "criteria": ["Completely untrustworthy (scam)", "Somewhat suspicious", "Trustworthy"],
    },
}


def analyze_image_with_decisions(
    image_base64: str,
    mime_type: str = "image/jpeg",
) -> dict:
    """
    Gọi pplx-decider với ảnh trong state.
    Trả về answers dict từ Decisions API.
    """
    api_key = os.environ.get("OPENROUTER_API_KEY", "")

    state = [
        "Bạn là chuyên gia chống lừa đảo thương mại điện tử tại Việt Nam. "
        "Hãy phân tích screenshot đoạn chat mua bán dưới đây.",
        {
            "type": "image_url",
            "image_url": {
                "url": f"data:{mime_type};base64,{image_base64}",
            },
        },
    ]

    response = requests.post(
        url=OPENROUTER_DECISIONS_URL,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://buyshield.ai",
            "X-OpenRouter-Title": "BuyShield AI",
        },
        data=json.dumps({
            "model": VISION_MODEL,
            "state": state,
            "questions": IMAGE_SCAM_QUESTIONS,
        }),
        timeout=30,
    )
    response.raise_for_status()
    return response.json().get("answers", {})


def extract_text_from_image(image_base64: str, mime_type: str = "image/jpeg") -> str:
    """
    Wrapper tương thích với code cũ.
    Phân tích ảnh bằng Decisions API, trả về chuỗi mô tả kết quả
    để đưa vào pipeline analyze_with_gemini.
    """
    answers = analyze_image_with_decisions(image_base64, mime_type)

    # Nếu không phải chat screenshot
    is_chat = answers.get("is_chat_screenshot", {}).get("noul", 0)
    if is_chat < 0.4:
        return "KHÔNG_PHẢI_CHAT"

    # Tổng hợp answers thành text mô tả để Decisions AI phân tích tiếp
    lines = ["[Phân tích từ ảnh screenshot chat]"]

    deposit = answers.get("has_deposit_request", {}).get("noul", 0)
    urgency = answers.get("has_urgency_pressure", {}).get("noul", 0)
    offplatform = answers.get("has_off_platform_push", {}).get("noul", 0)
    risk = answers.get("risk_category", {}).get("choice", "warning")
    trust = answers.get("trust_score", {}).get("score", 0.5)

    if deposit > 0.5:
        lines.append("- Phát hiện yêu cầu đặt cọc hoặc chuyển khoản ngoài nền tảng")
    if urgency > 0.5:
        lines.append("- Người bán sử dụng ngôn ngữ tạo áp lực, khan hiếm giả tạo")
    if offplatform > 0.5:
        lines.append("- Người bán đẩy cuộc trò chuyện ra ngoài nền tảng (Zalo, Messenger...)")

    lines.append(f"- Mức độ rủi ro tổng thể: {risk}")
    lines.append(f"- Điểm tin cậy người bán: {int(trust * 100)}/100")

    return "\n".join(lines)
