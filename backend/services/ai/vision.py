"""
Vision service — extract text từ screenshot chat bằng OpenRouter vision model.
Dùng google/gemini-2.0-flash-exp:free (có vision, free tier).
"""
import os
import json
import requests

OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions"
VISION_MODEL = "google/gemini-2.0-flash-exp:free"

EXTRACT_PROMPT = """Đây là screenshot một đoạn hội thoại mua bán online.
Hãy extract toàn bộ nội dung text từ ảnh, giữ nguyên cấu trúc hội thoại.
Chỉ trả về text thuần, không thêm giải thích hay markdown.
Nếu ảnh không phải đoạn chat, trả về: "KHÔNG_PHẢI_CHAT"
"""


def extract_text_from_image(image_base64: str, mime_type: str = "image/jpeg") -> str:
    """
    Gọi vision model để extract text từ ảnh base64.
    Trả về chuỗi text đã extract, hoặc raise Exception nếu lỗi.
    """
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
            "model": VISION_MODEL,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": EXTRACT_PROMPT,
                        },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:{mime_type};base64,{image_base64}",
                            },
                        },
                    ],
                }
            ],
            "temperature": 0.1,
        }),
        timeout=30,
    )
    response.raise_for_status()
    content = response.json()["choices"][0]["message"]["content"]
    return content.strip()
