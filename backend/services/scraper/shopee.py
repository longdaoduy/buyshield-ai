"""
Shopee scraper — lấy thông tin shop từ Shopee internal API.

Shopee expose các API không cần auth cho dữ liệu public:
  - GET /api/v4/item/get?itemid=X&shopid=Y   → thông tin sản phẩm + shop cơ bản
  - GET /api/v4/shop/get_shop_detail?shopid=Y → thông tin shop chi tiết
"""
import re
import httpx
from datetime import datetime, timezone
from models.schemas import ShopProfile

SHOPEE_API_BASE = "https://shopee.vn/api/v4"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/120.0.0.0 Safari/537.36"
    ),
    "Referer": "https://shopee.vn/",
    "Accept": "application/json",
}

# Shopee URL patterns:
# https://shopee.vn/product-name-i.{shopid}.{itemid}
# https://shopee.vn/shop/{shopid}
ITEM_URL_PATTERN = re.compile(r"i\.(\d+)\.(\d+)")
SHOP_URL_PATTERN = re.compile(r"shopee\.vn/shop/(\d+)")


async def scrape_shopee(url: str) -> ShopProfile:
    """Scrape thông tin shop từ link Shopee sản phẩm hoặc shop"""
    shop_id, item_id = _parse_ids(url)

    if not shop_id:
        return ShopProfile(platform="shopee", shop_url=url, scrape_failed=True)

    try:
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
            shop_data = await _fetch_shop_detail(client, shop_id)
            return _normalize(shop_data, url)
    except Exception:
        return ShopProfile(platform="shopee", shop_url=url, scrape_failed=True)


def _parse_ids(url: str) -> tuple[str | None, str | None]:
    """Trích xuất shopId và itemId từ URL Shopee"""
    item_match = ITEM_URL_PATTERN.search(url)
    if item_match:
        return item_match.group(1), item_match.group(2)

    shop_match = SHOP_URL_PATTERN.search(url)
    if shop_match:
        return shop_match.group(1), None

    return None, None


async def _fetch_shop_detail(client: httpx.AsyncClient, shop_id: str) -> dict:
    """Gọi Shopee API lấy thông tin shop"""
    response = await client.get(
        f"{SHOPEE_API_BASE}/shop/get_shop_detail",
        params={"shopid": shop_id},
        headers=HEADERS,
    )
    response.raise_for_status()
    data = response.json()
    return data.get("data", {})


def _normalize(data: dict, url: str) -> ShopProfile:
    """Chuyển Shopee API response sang ShopProfile chuẩn"""
    # Tính tuổi shop từ ctime (Unix timestamp)
    created_days_ago = None
    ctime = data.get("ctime")
    if ctime:
        created_at = datetime.fromtimestamp(ctime, tz=timezone.utc)
        created_days_ago = (datetime.now(tz=timezone.utc) - created_at).days

    # Response time: Shopee trả về đơn vị giây
    response_time_seconds = data.get("response_time")
    response_time_minutes = (
        int(response_time_seconds / 60) if response_time_seconds else None
    )

    return ShopProfile(
        platform="shopee",
        shop_name=data.get("name"),
        shop_url=url,
        created_days_ago=created_days_ago,
        rating=data.get("rating_star"),
        rating_count=data.get("rating_count"),
        response_rate=data.get("response_rate"),
        response_time_minutes=response_time_minutes,
        total_sold=data.get("total_sold"),
        follower_count=data.get("follower_count"),
        is_verified=bool(
            data.get("is_official_shop")
            or data.get("is_preferred_plus_seller")
            or data.get("is_shopee_mall")
        ),
        item_count=data.get("item_count"),
        description=data.get("description"),
        scrape_failed=False,
    )
