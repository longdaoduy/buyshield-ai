from pydantic import BaseModel, field_validator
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


class Severity(str, Enum):
    LOW = "THAP"
    MEDIUM = "TRUNG_BINH"
    HIGH = "CAO"


class RedFlagDetail(BaseModel):
    """Một dấu hiệu nguy hiểm có bằng chứng và giải thích"""
    tieu_chi: str                   # Tên tiêu chí, e.g. "Chuyển hướng giao dịch"
    muc_do_nghiem_trong: Severity   # THAP | TRUNG_BINH | CAO
    bang_chung: str                 # Bằng chứng cụ thể trích từ input
    giai_thich: str                 # Giải thích tại sao đây là dấu hiệu nguy hiểm


class DetailedAnalysis(BaseModel):
    """Phân tích chi tiết theo khung cấu trúc"""
    loai_du_lieu: str                       # Loại input: ANH_HOI_THOAI | LINK_SAN_TMDT | LINK_MXH | DOAN_CHAT
    loai_hinh_nghi_ngo: str                 # Tên loại lừa đảo, e.g. "Giả mạo nhân viên sàn"
    tom_tat: str                            # Tóm tắt 1-2 câu
    dau_hieu: list[RedFlagDetail]           # Danh sách dấu hiệu có bằng chứng
    tam_ly_thao_tung: list[str]             # Các chiêu tâm lý bị dùng
    nen_lam: list[str]                      # Hành động nên làm
    tuyet_doi_tranh: list[str]              # Hành động tuyệt đối tránh


class ShopProfile(BaseModel):
    """Dữ liệu shop sau khi scrape, normalize từ mọi nền tảng"""
    platform: str
    shop_name: Optional[str] = None
    shop_url: Optional[str] = None
    created_days_ago: Optional[int] = None
    rating: Optional[float] = None
    rating_count: Optional[int] = None
    response_rate: Optional[float] = None
    response_time_minutes: Optional[int] = None
    total_sold: Optional[int] = None
    follower_count: Optional[int] = None
    is_verified: Optional[bool] = None
    item_count: Optional[int] = None
    description: Optional[str] = None
    scrape_failed: bool = False


class AnalyzeRequest(BaseModel):
    input: str

    # Optional fields từ FacebookFallbackForm (khi scrape thất bại)
    shop_age_days: Optional[int] = None
    shop_rating: Optional[float] = None
    shop_reviews: Optional[int] = None
    extra_context: Optional[str] = None

    @field_validator("input")
    @classmethod
    def validate_input(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 10:
            raise ValueError("Nội dung quá ngắn, vui lòng nhập ít nhất 10 ký tự")
        if len(v) > 5000:
            raise ValueError("Nội dung quá dài, vui lòng nhập tối đa 5000 ký tự")
        return v


class AnalysisResult(BaseModel):
    """Kết quả phân tích từ AI"""
    score: int
    risk_level: RiskLevel
    red_flags: list[str]
    explanation: str
    recommendation: str
    shop_profile: Optional[ShopProfile] = None
    detailed: Optional[DetailedAnalysis] = None   # Khung phân tích chi tiết


class AnalyzeResponse(BaseModel):
    input_type: InputType
    result: AnalysisResult
    analysis_id: Optional[str] = None
