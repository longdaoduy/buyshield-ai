from fastapi import APIRouter, HTTPException
from models.schemas import AnalyzeRequest, AnalyzeResponse, InputType
from services.detector import detect_input_type
from services.scraper.shopee import scrape_shopee
from services.scraper.tiktok import scrape_tiktok
from services.scraper.facebook import scrape_facebook
from services.ai.gemini import analyze_with_gemini
from services.database import save_analysis, get_history

router = APIRouter()


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze(request: AnalyzeRequest):
    """
    Phân tích link sản phẩm hoặc đoạn chat với người bán.
    Trả về điểm rủi ro, dấu hiệu lừa đảo và khuyến nghị hành động.
    """
    raw_input = request.input.strip()
    if not raw_input:
        raise HTTPException(status_code=400, detail="Input không được để trống")

    # 1. Detect loại input
    input_type = detect_input_type(raw_input)

    # 2. Scrape thông tin shop nếu là link
    shop_profile = None
    if input_type == InputType.LINK_SHOPEE:
        shop_profile = await scrape_shopee(raw_input)
    elif input_type == InputType.LINK_TIKTOK:
        shop_profile = await scrape_tiktok(raw_input)
    elif input_type == InputType.LINK_FACEBOOK:
        shop_profile = await scrape_facebook(raw_input)

    # 3. Phân tích bằng Gemini AI
    result = await analyze_with_gemini(
        input_type=input_type,
        raw_input=raw_input,
        shop_profile=shop_profile,
    )

    # 4. Lưu vào Supabase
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
