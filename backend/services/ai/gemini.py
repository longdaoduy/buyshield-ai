"""
Gemini AI analysis engine — phân tích lừa đảo cọc hàng.

Dùng Google Gemini 1.5 Flash (free tier: 1500 req/ngày).
Output JSON schema cố định để parse ổn định.

TODO (Người 3 — Task 4):
  1. Lấy API key tại https://aistudio.google.com/apikey
  2. Tinh chỉnh SYSTEM_PROMPT và các prompt template
  3. Test với 5 test case: shop uy tín, shop mới, chat lừa đảo, chat bình thường, chat mơ hồ
"""
import json
import os
import google.generativeai as genai
from models.schemas import AnalysisResult, InputType, RiskLevel, ShopProfile

# Khởi tạo Gemini client
genai.configure(api_key=os.environ["GEMINI_API_KEY"])
model = genai.GenerativeModel("gemini-1.5-flash")

SYSTEM_PROMPT = """Bạn là chuyên gia chống lừa đảo thương mại điện tử tại Việt Nam.
Nhiệm vụ của bạn là phân tích thông tin shop hoặc đoạn hội thoại với người bán 
và đánh giá xem có dấu hiệu lừa đảo cọc tiền hay không.

Các dấu hiệu lừa đảo phổ biến bạn cần nhận diện:
- Shop mới tạo (dưới 3 tháng), ít đơn hàng, rating thấp hoặc bất thường
- Yêu cầu cọc tiền / đặt cọc / chuyển khoản trước ngoài nền tảng
- Ngôn ngữ tạo áp lực, khan hiếm giả tạo ("chỉ còn 1 cái", "đang có người khác hỏi")
- Yêu cầu chuyển sang chat Zalo/Messenger thay vì dùng chat nền tảng
- Giá quá rẻ so với thị trường mà không có lý do hợp lý
- Từ chối cung cấp thêm ảnh/video sản phẩm
- "Nền tảng yêu cầu đặt cọc để xác minh" (luôn là giả)
- Tài khoản ngân hàng mới tạo gần đây

Luôn trả lời bằng tiếng Việt, thân thiện và dễ hiểu.
"""

RESPONSE_SCHEMA = {
    "score": "số nguyên 0-100 (100 = rất an toàn, 0 = rất nguy hiểm)",
    "risk_level": "safe | warning | danger",
    "red_flags": ["danh sách các dấu hiệu nguy hiểm phát hiện được, mỗi item là 1 câu ngắn"],
    "explanation": "giải thích chi tiết 2-4 câu bằng tiếng Việt tự nhiên",
    "recommendation": "Nên mua | Cẩn thận, hãy kiểm tra thêm | Không nên cọc tiền"
}


def _build_shop_prompt(shop: ShopProfile, url: str) -> str:
    """Tạo prompt phân tích từ dữ liệu shop đã scrape"""
    lines = [f"Phân tích độ uy tín shop sau đây (nguồn: {shop.platform}):"]

    if shop.scrape_failed:
        lines.append(f"Link: {url}")
        lines.append("(Không thể scrape tự động, hãy phân tích từ URL và những gì có thể suy ra)")
    else:
        if shop.shop_name:
            lines.append(f"Tên shop: {shop.shop_name}")
        if shop.created_days_ago is not None:
            lines.append(f"Tuổi shop: {shop.created_days_ago} ngày")
        if shop.rating is not None:
            lines.append(f"Rating: {shop.rating}/5 ({shop.rating_count or 0} đánh giá)")
        if shop.response_rate is not None:
            lines.append(f"Tỷ lệ phản hồi: {shop.response_rate}%")
        if shop.response_time_minutes is not None:
            lines.append(f"Thời gian phản hồi trung bình: {shop.response_time_minutes} phút")
        if shop.total_sold is not None:
            lines.append(f"Tổng đơn đã bán: {shop.total_sold}")
        if shop.follower_count is not None:
            lines.append(f"Người theo dõi: {shop.follower_count}")
        if shop.is_verified is not None:
            lines.append(f"Đã xác thực/Mall: {'Có' if shop.is_verified else 'Không'}")
        if shop.item_count is not None:
            lines.append(f"Số sản phẩm: {shop.item_count}")
        if shop.description:
            lines.append(f"Mô tả shop: {shop.description[:300]}")

    lines.append(f"\nHãy trả về JSON theo schema: {json.dumps(RESPONSE_SCHEMA, ensure_ascii=False)}")
    return "\n".join(lines)


def _build_chat_prompt(chat_text: str) -> str:
    """Tạo prompt phân tích từ đoạn hội thoại"""
    return f"""Phân tích đoạn hội thoại sau với người bán và xác định có dấu hiệu lừa đảo cọc hàng không:

--- BẮT ĐẦU ĐOẠN CHAT ---
{chat_text[:3000]}
--- KẾT THÚC ĐOẠN CHAT ---

Hãy trả về JSON theo schema: {json.dumps(RESPONSE_SCHEMA, ensure_ascii=False)}"""


def _parse_risk_level(score: int) -> RiskLevel:
    if score >= 70:
        return RiskLevel.SAFE
    if score >= 40:
        return RiskLevel.WARNING
    return RiskLevel.DANGER


async def analyze_with_gemini(
    input_type: InputType,
    raw_input: str,
    shop_profile: ShopProfile | None,
) -> AnalysisResult:
    """Gọi Gemini Flash để phân tích và trả về AnalysisResult"""
    # Build prompt tùy loại input
    if shop_profile is not None:
        user_prompt = _build_shop_prompt(shop_profile, raw_input)
    else:
        user_prompt = _build_chat_prompt(raw_input)

    full_prompt = f"{SYSTEM_PROMPT}\n\n{user_prompt}"

    response = model.generate_content(
        full_prompt,
        generation_config=genai.types.GenerationConfig(
            response_mime_type="application/json",
            temperature=0.2,  # thấp để output ổn định, ít hallucinate
        ),
    )

    data = json.loads(response.text)

    score = max(0, min(100, int(data.get("score", 50))))

    return AnalysisResult(
        score=score,
        risk_level=_parse_risk_level(score),
        red_flags=data.get("red_flags", []),
        explanation=data.get("explanation", ""),
        recommendation=data.get("recommendation", "Cẩn thận, hãy kiểm tra thêm"),
        shop_profile=shop_profile,
    )
