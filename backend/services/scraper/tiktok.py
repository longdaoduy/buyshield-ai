"""
TikTok Shop scraper — dùng httpx (không cần Playwright).

TikTok có anti-bot detection mạnh. Strategy:
  1. Follow redirect nếu là short URL (vt.tiktok.com)
  2. Fetch trang shop với headers giả lập browser
  3. Parse HTML tìm shop name, follower count, rating
  4. Fallback về scrape_failed=True nếu bị block
"""
import re
import httpx
from models.schemas import ShopProfile

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) "
        "AppleWebKit/605.1.15 (KHTML, like Gecko) "
        "Version/17.0 Mobile/15E148 Safari/604.1"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
    "Accept-Encoding": "gzip, deflate, br",
}

# Patterns parse HTML TikTok
FOLLOWER_PATTERN = re.compile(r'"followerCount"\s*:\s*(\d+)')
NICKNAME_PATTERN = re.compile(r'"nickname"\s*:\s*"([^"]+)"')
UNIQUE_ID_PATTERN = re.compile(r'"uniqueId"\s*:\s*"([^"]+)"')
SHOP_USERNAME_PATTERN = re.compile(r"tiktok\.com/@([^/?#]+)")


async def scrape_tiktok(url: str) -> ShopProfile:
    """Scrape thông tin shop từ link TikTok"""
    try:
        async with httpx.AsyncClient(
            timeout=12.0,
            follow_redirects=True,
            headers=HEADERS,
        ) as client:
            # Resolve short URL nếu cần
            final_url = await _resolve_url(client, url)
            # Lấy username từ URL
            username = _parse_username(final_url or url)
            if not username:
                return ShopProfile(platform="tiktok", shop_url=url, scrape_failed=True)

            # Fetch trang profile
            profile_url = f"https://www.tiktok.com/@{username}"
            response = await client.get(profile_url)

            if response.status_code != 200:
                return ShopProfile(platform="tiktok", shop_url=url, scrape_failed=True)

            return _parse_profile(response.text, url, username)

    except Exception:
        return ShopProfile(platform="tiktok", shop_url=url, scrape_failed=True)


async def _resolve_url(client: httpx.AsyncClient, url: str) -> str | None:
    """Follow redirect cho short URL (vt.tiktok.com)"""
    if "vt.tiktok.com" in url:
        try:
            r = await client.head(url)
            return str(r.url)
        except Exception:
            return None
    return url


def _parse_username(url: str) -> str | None:
    """Trích xuất username từ TikTok URL"""
    match = SHOP_USERNAME_PATTERN.search(url)
    if match:
        username = match.group(1)
        # Bỏ /shop nếu có
        return username.rstrip("/").split("/")[0]
    return None


def _parse_profile(html: str, url: str, username: str) -> ShopProfile:
    """Parse HTML trang TikTok lấy thông tin shop"""
    shop_name = None
    follower_count = None

    nickname_match = NICKNAME_PATTERN.search(html)
    if nickname_match:
        shop_name = nickname_match.group(1)

    follower_match = FOLLOWER_PATTERN.search(html)
    if follower_match:
        follower_count = int(follower_match.group(1))

    # Nếu không parse được gì → scrape_failed
    if not shop_name and not follower_count:
        return ShopProfile(platform="tiktok", shop_url=url, scrape_failed=True)

    return ShopProfile(
        platform="tiktok",
        shop_name=shop_name or username,
        shop_url=url,
        follower_count=follower_count,
        scrape_failed=False,
    )
