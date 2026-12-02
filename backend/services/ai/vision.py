"""
Vision service — phân tích ảnh screenshot chat bằng NVIDIA Nemotron 3.5 Super VL.

Dùng OpenRouter API với model nvidia/nemotron-3.5-super-vl:free.
Model vision mạnh cho OCR và phân tích nội dung chat.
"""
import os
import json
import requests

OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions"
VISION_MODEL = "nvidia/nemotron-3.5-super-vl:free"

# Prompt cho NVIDIA Nemotron để phân tích ảnh chat
VISION_PROMPT = """You are a fraud detection expert for Vietnamese e-commerce.

Analyze this chat screenshot image and extract the following information in JSON format:

1. is_chat_screenshot: true/false - Is this a chat conversation screenshot?
2. chat_content: string - Full extracted text from the chat (Vietnamese language preserved)
3. has_deposit_request: true/false - Does seller ask for deposit/advance payment outside platform?
4. has_urgency_pressure: true/false - Does seller use urgency tactics (limited time, only 1 left, etc.)?
5. has_off_platform_push: true/false - Does seller push to Zalo/Messenger/direct transfer?
6. risk_level: "safe"/"warning"/"danger" - Overall fraud risk assessment
7. trust_score: 0-100 - Seller trustworthiness score

Look for Vietnamese keywords:
- Deposit: đặt cọc, cọc tiền, chuyển khoản trước, thanh toán trước
- Urgency: chỉ còn, đang có người khác hỏi, quyết định trong X phút, flash sale
- Off-platform: chat qua Zalo, nhắn Messenger, chuyển thẳng, không qua app

Return ONLY valid JSON, no extra text:
```json
{
  "is_chat_screenshot": true,
  "chat_content": "extracted chat text here...",
  "has_deposit_request": false,
  "has_urgency_pressure": false,
  "has_off_platform_push": false,
  "risk_level": "safe",
  "trust_score": 85
}
```

If not a chat screenshot, return:
```json
{"is_chat_screenshot": false}
```
"""


def analyze_image_with_nemotron(
    image_base64: str,
    mime_type: str = "image/jpeg",
) -> dict:
    """
    Gọi NVIDIA Nemotron 3.5 Super VL qua OpenRouter.
    Trả về parsed JSON từ response.
    """
    api_key = os.environ.get("OPENROUTER_API_KEY", "")

    messages = [
        {
            "role": "user",
            "content": [
                {
                    "type": "text",
                    "text": VISION_PROMPT,
                },
                {
                    "type": "image_url",
                    "image_url": {
                        "url": f"data:{mime_type};base64,{image_base64}",
                    },
                },
            ],
        }
    ]

    response = requests.post(
        url=OPENROUTER_CHAT_URL,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://buyshield.ai",
            "X-OpenRouter-Title": "BuyShield AI",
        },
        json={
            "model": VISION_MODEL,
            "messages": messages,
            "temperature": 0.1,
        },
        timeout=30,
    )
    response.raise_for_status()
    
    # Parse response
    result = response.json()
    content = result.get("choices", [{}])[0].get("message", {}).get("content", "{}")
    
    # Extract JSON from markdown code block if present
    if "```json" in content:
        content = content.split("```json")[1].split("```")[0].strip()
    elif "```" in content:
        content = content.split("```")[1].split("```")[0].strip()
    
    try:
        return json.loads(content)
    except json.JSONDecodeError:
        # Fallback if parsing fails
        return {
            "is_chat_screenshot": False,
            "error": "Failed to parse vision model response"
        }


def extract_text_from_image(image_base64: str, mime_type: str = "image/jpeg") -> str:
    """
    Wrapper tương thích với code cũ.
    Phân tích ảnh bằng NVIDIA Nemotron, trả về chuỗi mô tả kết quả
    để đưa vào pipeline analyze_with_gemini.
    """
    result = analyze_image_with_nemotron(image_base64, mime_type)

    # Nếu không phải chat screenshot
    if not result.get("is_chat_screenshot", False):
        return "KHÔNG_PHẢI_CHAT"

    # Tổng hợp kết quả thành text mô tả để Decisions AI phân tích tiếp
    lines = ["[Phân tích từ ảnh screenshot chat - NVIDIA Nemotron 3.5 Super VL]"]
    
    # Add extracted chat content first
    chat_content = result.get("chat_content", "")
    if chat_content:
        lines.append(f"\nNội dung chat:\n{chat_content}\n")

    # Add detected red flags — dùng câu khẳng định mạnh để Decisions API nhận tín hiệu rõ
    if result.get("has_deposit_request", False):
        lines.append("- CẢNH BÁO: Người bán YÊU CẦU ĐẶT CỌC hoặc CHUYỂN KHOẢN trước khi giao hàng, ngoài nền tảng.")
    if result.get("has_urgency_pressure", False):
        lines.append("- CẢNH BÁO: Người bán SỬ DỤNG ÁP LỰC thời gian, khan hiếm giả tạo để thúc ép người mua quyết định ngay.")
    if result.get("has_off_platform_push", False):
        lines.append("- CẢNH BÁO: Người bán ĐẨY CUỘC TRÒ CHUYỆN ra ngoài nền tảng (Zalo, Messenger, chuyển khoản thẳng).")

    risk = result.get("risk_level", "warning")
    trust = result.get("trust_score", 50)

    lines.append(f"- Mức độ rủi ro từ vision model: {risk}")
    lines.append(f"- Điểm tin cậy người bán từ vision: {trust}/100")

    return "\n".join(lines)
