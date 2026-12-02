"""
Vision service — đọc ảnh screenshot chat bằng NVIDIA Nemotron 3.5 Super VL.

Nhiệm vụ duy nhất: OCR + mô tả tự nhiên những gì thấy trong ảnh.
Việc đánh giá rủi ro do Decisions API (openrouter.py) xử lý tiếp theo.
"""
import os
import logging
import requests

logger = logging.getLogger(__name__)

OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions"
VISION_MODEL = "nvidia/nemotron-3.5-super-vl:free"

VISION_PROMPT = """Bạn là chuyên gia phân tích ảnh cho hệ thống chống lừa đảo thương mại điện tử tại Việt Nam.

Hãy xem ảnh này và thực hiện 2 việc:

1. Xác định đây có phải ảnh chụp màn hình đoạn hội thoại (chat) giữa người mua và người bán không.
   - Nếu KHÔNG phải: chỉ trả lời đúng một dòng: "KHÔNG_PHẢI_CHAT"
   - Nếu CÓ: tiếp tục bước 2.

2. Mô tả lại toàn bộ nội dung ảnh theo cấu trúc sau (viết tự nhiên bằng tiếng Việt):

**Nội dung hội thoại:**
[Chép lại toàn bộ tin nhắn trong ảnh, giữ nguyên ngôn ngữ và thứ tự]

**Nhận xét:**
[Mô tả những điều bất thường bạn quan sát được — ví dụ: người bán có yêu cầu chuyển tiền không, có tạo áp lực thời gian không, có đề nghị chuyển sang Zalo/Messenger không, có link lạ không, giọng điệu có khẩn cấp hay đáng ngờ không. Mô tả cụ thể những gì thấy, không phán xét.]

Chỉ mô tả những gì thực sự thấy trong ảnh. Nếu không thấy rõ một chi tiết nào đó thì bỏ qua, đừng bịa."""


def _call_vision_model(image_base64: str, mime_type: str) -> str:
    """Gọi Nemotron, trả về text mô tả thuần túy từ model."""
    api_key = os.environ.get("OPENROUTER_API_KEY", "")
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
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": VISION_PROMPT},
                        {"type": "image_url", "image_url": {"url": f"data:{mime_type};base64,{image_base64}"}},
                    ],
                }
            ],
            "temperature": 0.2,
        },
        timeout=45,
    )
    response.raise_for_status()
    return response.json().get("choices", [{}])[0].get("message", {}).get("content", "").strip()


def extract_text_from_image(image_base64: str, mime_type: str = "image/jpeg") -> str:
    """
    Phân tích ảnh bằng Nemotron, trả về mô tả tự nhiên để đưa vào Decisions API.
    Trả về "KHÔNG_PHẢI_CHAT" nếu ảnh không phải đoạn hội thoại.
    """
    try:
        description = _call_vision_model(image_base64, mime_type)
    except Exception as e:
        logger.error("Vision model error: %s", e, exc_info=True)
        return "KHÔNG_PHẢI_CHAT"

    if not description:
        return "KHÔNG_PHẢI_CHAT"

    # Model trả lời không phải chat
    first_line = description.splitlines()[0].strip()
    if "KHÔNG_PHẢI_CHAT" in first_line or len(description) < 30:
        return "KHÔNG_PHẢI_CHAT"

    # Trả về mô tả tự nhiên — Decisions API sẽ tự đánh giá rủi ro từ đây
    return f"[Mô tả từ ảnh screenshot - NVIDIA Nemotron]\n\n{description}"
