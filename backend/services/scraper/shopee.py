"""
Shopee scraper — lấy thông tin shop từ Shopee internal API.

Endpoints (không cần auth):
  - GET /api/v4/shop/get_shop_detail?shopid=Y
  - GET /api/v2/shop/get?shopid=Y  (fallback)
"""
import re
import httpx
from datetime import datetime, timezone
from models.schemas import ShopProfile

SHOPEE_API_BASE = "https://shopee.vn/api/v4"
SHOPEE_API_V2 = "https://shopee.vn/api/v2"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/120.0.0.0 Safari/537.36"
    ),
    "Referer": "https://shopee.vn/",
    "Accept": "application/json",
    "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
    "X-Requested-With": "XMLHttpRequest",
}

# Shopee URL patterns:
# https://shopee.vn/product-name-i.{shopid}.{itemid}
# https://shopee.vn/shop/{shopid}
# https://shopee.vn/{username}
ITEM_URL_PATTERN = re.compile(r"i\.(\d+)\.(\d+)")
SHOP_ID_PATTERN = re.compile(r"shopee\.vn/shop/(\d+)")
SHOP_USERNAME_PATTERN = re.compile(r"shopee\.vn/([^/?#]+)")


async def scrape_shopee(url: str) -> ShopProfile:
    """Scrape thông tin shop từ link Shopee sản phẩm hoặc shop"""
    shop_id, _ = _parse_ids(url)

    if not shop_id:
        return ShopProfile(platform="shopee", shop_url=url, scrape_failed=True)

    try:
        async with httpx.AsyncClient(
            timeout=12.0,
            follow_redirects=True,
            headers=HEADERS,
        ) as client:
            # Try v4 API first
            data = await _fetch_v4(client, shop_id)
            if not data:
                # Fallback to v2
                data = await _fetch_v2(client, shop_id)
            if not data:
                return ShopProfile(
                    platform="shopee",
                    shop_url=url,
                    scrape_failed=True,
                )
            return _normalize(data, url, shop_id)
    except Exception:
        return ShopProfile(platform="shopee", shop_url=url, scrape_failed=True)


def _parse_ids(url: str) -> tuple[str | None, str | None]:
    """Trích xuất shopId và itemId từ URL Shopee"""
    item_match = ITEM_URL_PATTERN.search(url)
    if item_match:
        return item_match.group(1), item_match.group(2)

    shop_match = SHOP_ID_PATTERN.search(url)
    if shop_match:
        return shop_match.group(1), None

    return None, None


async def _fetch_v4(client: httpx.AsyncClient, shop_id: str) -> dict | None:
    """Gọi Shopee API v4"""
    try:
        response = await client.get(
            f"{SHOPEE_API_BASE}/shop/get_shop_detail",
            params={"shopid": shop_id},
        )
        if response.status_code == 200:
            return response.json().get("data") or {}
    except Exception:
        pass
    return None


async def _fetch_v2(client: httpx.AsyncClient, shop_id: str) -> dict | None:
    """Fallback: Shopee API v2"""
    try:
        response = await client.get(
            f"{SHOPEE_API_V2}/shop/get",
            params={"shopid": shop_id},
        )
        if response.status_code == 200:
            data = response.json()
            return data.get("data") or data
    except Exception:
        pass
    return None


def _normalize(data: dict, url: str, shop_id: str) -> ShopProfile:
    """Chuyển Shopee API response sang ShopProfile chuẩn"""
    created_days_ago = None
    ctime = data.get("ctime")
    if ctime:
        created_at = datetime.fromtimestamp(ctime, tz=timezone.utc)
        created_days_ago = (datetime.now(tz=timezone.utc) - created_at).days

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
