"""
TikTok Shop scraper — dùng Playwright vì TikTok render bằng JavaScript.

TikTok có anti-bot detection mạnh. Nếu Playwright bị block, service trả về
scrape_failed=True và Gemini vẫn phân tích được từ URL raw.

TODO (Người 2 — Task 6):
  1. Install Playwright: `playwright install chromium`
  2. Scrape shop profile page lấy: rating, joined date, follower count, response rate
  3. Normalize về ShopProfile schema
"""
from models.schemas import ShopProfile


async def scrape_tiktok(url: str) -> ShopProfile:
    """
    Scrape thông tin shop từ link TikTok Shop.
    Dùng Playwright headless Chromium.
    """
    # TODO: implement Playwright scraping
    # Placeholder trả về scrape_failed=True để pipeline vẫn chạy được
    return ShopProfile(
        platform="tiktok",
        shop_url=url,
        scrape_failed=True,
    )
