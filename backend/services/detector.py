import re
from models.schemas import InputType


SHOPEE_PATTERN = re.compile(r"https?://(www\.)?shopee\.vn/", re.IGNORECASE)
TIKTOK_PATTERN = re.compile(r"https?://(www\.)?(tiktok\.com|shop\.tiktok\.com)/", re.IGNORECASE)
FACEBOOK_PATTERN = re.compile(r"https?://(www\.)?(facebook\.com|fb\.com|m\.facebook\.com)/", re.IGNORECASE)


def detect_input_type(text: str) -> InputType:
    """
    Phát hiện loại input từ người dùng:
    - Link Shopee / TikTok Shop / Facebook
    - Đoạn chat text
    """
    text = text.strip()

    if SHOPEE_PATTERN.search(text):
        return InputType.LINK_SHOPEE
    if TIKTOK_PATTERN.search(text):
        return InputType.LINK_TIKTOK
    if FACEBOOK_PATTERN.search(text):
        return InputType.LINK_FACEBOOK

    # Nếu trông như URL nhưng không khớp pattern nào
    if text.startswith("http://") or text.startswith("https://"):
        return InputType.UNKNOWN

    # Còn lại là đoạn chat text
    return InputType.CHAT_TEXT
