"""
Facebook scraper — Facebook yêu cầu đăng nhập nên không scrape trực tiếp được.

Fallback: trả về scrape_failed=True, frontend sẽ hiển thị form hỏi thêm
thông tin shop để Gemini vẫn có thể phân tích.

TODO (Người 2 — Task 6):
  Nếu có thời gian, có thể thêm:
  - Scrape Page Transparency (tên trang, ngày tạo, lịch sử đổi tên)
  - Scrape thông tin hiển thị công khai không cần login
"""
from models.schemas import ShopProfile


async def scrape_facebook(url: str) -> ShopProfile:
    """
    Facebook yêu cầu auth để xem thông tin seller đầy đủ.
    Trả về scrape_failed=True để frontend hiển thị form hỏi thêm.
    """
    return ShopProfile(
        platform="facebook",
        shop_url=url,
        scrape_failed=True,
    )
