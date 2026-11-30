import time
import uuid
from collections import defaultdict
from fastapi import APIRouter, HTTPException, Request, Response
from models.schemas import AnalyzeRequest, AnalyzeResponse, InputType, ShopProfile
from services.detector import detect_input_type
from services.scraper.shopee import scrape_shopee
from services.scraper.tiktok import scrape_tiktok
from services.scraper.facebook import scrape_facebook
from services.ai.gemini import analyze_with_gemini
from services.database import save_analysis, get_history

router = APIRouter()

# Rate limiting: max 10 requests per minute per IP
_rate_limit: dict[str, list[float]] = defaultdict(list)
RATE_LIMIT_MAX = 10
RATE_LIMIT_WINDOW = 60  # seconds


def _check_rate_limit(ip: str) -> bool:
    """Trả về True nếu IP vượt quá giới hạn"""
    now = time.time()
    timestamps = _rate_limit[ip]
    # Xóa timestamps cũ hơn 60 giây
    _rate_limit[ip] = [t for t in timestamps if now - t < RATE_LIMIT_WINDOW]
    if len(_rate_limit[ip]) >= RATE_LIMIT_MAX:
        return True
    _rate_limit[ip].append(now)
    return False


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze(request: AnalyzeRequest, http_request: Request, response: Response):
    """
    Phân tích link sản phẩm hoặc đoạn chat với người bán.
    Trả về điểm rủi ro, dấu hiệu lừa đảo và khuyến nghị hành động.
    """
    # Rate limiting
    client_ip = http_request.client.host if http_request.client else "unknown"
    if _check_rate_limit(client_ip):
        raise HTTPException(
            status_code=429,
            detail="Bạn đã gửi quá nhiều yêu cầu. Vui lòng chờ 1 phút rồi thử lại.",
        )

    # Request ID để truy vết
    request_id = str(uuid.uuid4())[:8]
    response.headers["X-Request-ID"] = request_id

    raw_input = request.input

    # Detect loại input
    input_type = detect_input_type(raw_input)

    # Scrape thông tin shop nếu là link
    shop_profile = None
    if input_type == InputType.LINK_SHOPEE:
        shop_profile = await scrape_shopee(raw_input)
    elif input_type == InputType.LINK_TIKTOK:
        shop_profile = await scrape_tiktok(raw_input)
    elif input_type == InputType.LINK_FACEBOOK:
        shop_profile = await scrape_facebook(raw_input)

    # Nếu scrape FB thất bại nhưng user cung cấp thêm thông tin qua form
    if (
        input_type == InputType.LINK_FACEBOOK
        and shop_profile is not None
        and shop_profile.scrape_failed
        and any([
            request.shop_age_days is not None,
            request.shop_rating is not None,
            request.shop_reviews is not None,
        ])
    ):
        shop_profile = ShopProfile(
            platform="facebook",
            shop_url=raw_input,
            created_days_ago=request.shop_age_days,
            rating=request.shop_rating,
            rating_count=request.shop_reviews,
            description=request.extra_context,
            scrape_failed=False,  # có dữ liệu từ user
        )

    # Thêm extra_context vào raw_input nếu có
    analysis_input = raw_input
    if request.extra_context:
        analysis_input = f"{raw_input}\n\nThông tin bổ sung: {request.extra_context}"

    # Phân tích bằng AI
    result = await analyze_with_gemini(
        input_type=input_type,
        raw_input=analysis_input,
        shop_profile=shop_profile,
    )

    # Lưu vào Supabase
    analysis_id = await save_analysis(
        input_type=input_type,
        raw_input=raw_input,
        result=result,
    )

    return AnalyzeResponse(
        input_type=input_type,
        result=result,
        analysis_id=analysis_id,
    )


@router.get("/history")
async def history(limit: int = 10):
    """Lấy lịch sử các phân tích gần nhất từ Supabase"""
    return await get_history(limit=limit)
