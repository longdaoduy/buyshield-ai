from pydantic import BaseModel
from typing import Optional
from enum import Enum


class InputType(str, Enum):
    LINK_SHOPEE = "link_shopee"
    LINK_TIKTOK = "link_tiktok"
    LINK_FACEBOOK = "link_facebook"
    CHAT_TEXT = "chat_text"
    UNKNOWN = "unknown"


class RiskLevel(str, Enum):
    SAFE = "safe"          # score 70–100
    WARNING = "warning"    # score 40–69
    DANGER = "danger"      # score 0–39


class ShopProfile(BaseModel):
    """Dữ liệu shop sau khi scrape, normalize từ mọi nền tảng"""
    platform: str                          # "shopee" | "tiktok" | "facebook"
    shop_name: Optional[str] = None
    shop_url: Optional[str] = None
    created_days_ago: Optional[int] = None # tuổi shop tính bằng ngày
    rating: Optional[float] = None         # 0–5
    rating_count: Optional[int] = None
    response_rate: Optional[float] = None  # 0–100 (%)
    response_time_minutes: Optional[int] = None
    total_sold: Optional[int] = None
    follower_count: Optional[int] = None
    is_verified: Optional[bool] = None     # Mall / Official / Verified
    item_count: Optional[int] = None
    description: Optional[str] = None
    scrape_failed: bool = False            # True nếu scraping thất bại


class AnalyzeRequest(BaseModel):
    input: str  # link URL hoặc đoạn chat text


class AnalysisResult(BaseModel):
    """Kết quả phân tích từ Gemini AI"""
    score: int                      # 0–100 (100 = rất an toàn, 0 = rất nguy hiểm)
    risk_level: RiskLevel
    red_flags: list[str]            # danh sách dấu hiệu nguy hiểm phát hiện được
    explanation: str                # giải thích tự nhiên tiếng Việt
    recommendation: str             # "Nên mua" | "Cẩn thận" | "Không nên cọc"
    shop_profile: Optional[ShopProfile] = None


class AnalyzeResponse(BaseModel):
    input_type: InputType
    result: AnalysisResult
    analysis_id: Optional[str] = None  # ID lưu trong Supabase
