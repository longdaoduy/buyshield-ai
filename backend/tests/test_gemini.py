"""
Unit tests for the scam detection AI engine (services/ai/gemini.py).

All tests mock the OpenRouter API — no real network calls are made.
"""
import json
import sys
import os

# Ensure the backend package root is on sys.path so imports resolve correctly
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from models.schemas import AnalysisResult, InputType, ShopProfile
from services.ai.gemini import analyze_with_gemini


def _make_api_response(score: int, risk_level: str, red_flags: list[str],
                       explanation: str = "Test explanation",
                       recommendation: str = "Cẩn thận, hãy kiểm tra thêm") -> MagicMock:
    """Build a minimal mock that mimics openai.ChatCompletion response structure."""
    payload = {
        "score": score,
        "risk_level": risk_level,
        "red_flags": red_flags,
        "explanation": explanation,
        "recommendation": recommendation,
    }
    message = MagicMock()
    message.content = json.dumps(payload, ensure_ascii=False)

    choice = MagicMock()
    choice.message = message

    response = MagicMock()
    response.choices = [choice]
    return response


# ---------------------------------------------------------------------------
# Test 1 — Obvious scam chat
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_obvious_scam_chat():
    """Chat with deposit request, urgency language, off-platform push → danger."""
    mock_response = _make_api_response(
        score=20,
        risk_level="danger",
        red_flags=[
            "Yêu cầu đặt cọc ngoài nền tảng",
            "Tạo áp lực khẩn cấp giả tạo",
            "Yêu cầu chuyển sang Zalo/Telegram",
        ],
        explanation="Shop yêu cầu cọc tiền qua Zalo với lý do khan hiếm hàng.",
        recommendation="Không nên cọc tiền",
    )

    chat_text = (
        "Người bán: Em ơi, sản phẩm này chỉ còn 1 cái thôi, đang có người khác hỏi.\n"
        "Người bán: Em cần đặt cọc 500k qua Zalo của chị ngay để giữ hàng nhé.\n"
        "Người bán: Nền tảng này lâu lắm, chị gửi số tài khoản cho em chuyển thẳng đi.\n"
        "Người mua: Nhưng mà em muốn thanh toán qua app.\n"
        "Người bán: Không được đâu em, hàng sắp hết rồi, chuyển ngay đi không là mất hàng."
    )

    with patch("services.ai.gemini.AsyncOpenAI") as MockClient:
        mock_instance = MagicMock()
        mock_instance.chat.completions.create = AsyncMock(return_value=mock_response)
        MockClient.return_value = mock_instance

        result = await analyze_with_gemini(
            input_type=InputType.CHAT_TEXT,
            raw_input=chat_text,
            shop_profile=None,
        )

    assert isinstance(result, AnalysisResult)
    assert result.score < 40, f"Expected score < 40, got {result.score}"
    assert result.risk_level == "danger", f"Expected 'danger', got {result.risk_level}"
    assert len(result.red_flags) > 0, "Expected non-empty red_flags"


# ---------------------------------------------------------------------------
# Test 2 — Normal chat
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_normal_chat():
    """Normal buyer/seller chat about ordering on platform → safe."""
    mock_response = _make_api_response(
        score=85,
        risk_level="safe",
        red_flags=[],
        explanation="Hội thoại bình thường, thanh toán qua nền tảng.",
        recommendation="Nên mua",
    )

    chat_text = (
        "Người mua: Shop ơi, áo này còn size L không ạ?\n"
        "Người bán: Dạ còn ạ, em đặt hàng trên app rồi shop giao trong 2-3 ngày nhé.\n"
        "Người mua: Phí ship bao nhiêu vậy shop?\n"
        "Người bán: Miễn phí ship cho đơn từ 150k trên Shopee nha em.\n"
        "Người mua: Vậy em đặt qua app luôn ạ, cảm ơn shop."
    )

    with patch("services.ai.gemini.AsyncOpenAI") as MockClient:
        mock_instance = MagicMock()
        mock_instance.chat.completions.create = AsyncMock(return_value=mock_response)
        MockClient.return_value = mock_instance

        result = await analyze_with_gemini(
            input_type=InputType.CHAT_TEXT,
            raw_input=chat_text,
            shop_profile=None,
        )

    assert isinstance(result, AnalysisResult)
    assert result.score > 70, f"Expected score > 70, got {result.score}"
    assert result.risk_level == "safe", f"Expected 'safe', got {result.risk_level}"


# ---------------------------------------------------------------------------
# Test 3 — New shop with no sales
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_new_shop():
    """New shop with no sales history → score < 50."""
    mock_response = _make_api_response(
        score=25,
        risk_level="danger",
        red_flags=[
            "Shop mới tạo dưới 30 ngày",
            "Không có đơn hàng nào",
            "Chưa được xác thực",
        ],
        explanation="Shop mới hoạt động 10 ngày, chưa có đơn hàng và chưa xác thực.",
        recommendation="Không nên cọc tiền",
    )

    shop_profile = ShopProfile(
        platform="shopee",
        shop_name="Shop Mới Test",
        created_days_ago=10,
        total_sold=0,
        is_verified=False,
        rating=None,
        rating_count=0,
        scrape_failed=False,
    )

    with patch("services.ai.gemini.AsyncOpenAI") as MockClient:
        mock_instance = MagicMock()
        mock_instance.chat.completions.create = AsyncMock(return_value=mock_response)
        MockClient.return_value = mock_instance

        result = await analyze_with_gemini(
            input_type=InputType.LINK_SHOPEE,
            raw_input="https://shopee.vn/shop/new_shop_test",
            shop_profile=shop_profile,
        )

    assert isinstance(result, AnalysisResult)
    assert result.score < 50, f"Expected score < 50, got {result.score}"


# ---------------------------------------------------------------------------
# Test 4 — Trusted established shop
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_trusted_shop():
    """Trusted established shop with high rating and many sales → score > 70."""
    mock_response = _make_api_response(
        score=90,
        risk_level="safe",
        red_flags=[],
        explanation="Shop uy tín lâu năm, nhiều đánh giá tích cực và xác thực chính hãng.",
        recommendation="Nên mua",
    )

    shop_profile = ShopProfile(
        platform="shopee",
        shop_name="Apple Official Store",
        created_days_ago=1500,
        total_sold=50000,
        is_verified=True,
        rating=4.8,
        rating_count=2000,
        response_rate=98.0,
        response_time_minutes=5,
        scrape_failed=False,
    )

    with patch("services.ai.gemini.AsyncOpenAI") as MockClient:
        mock_instance = MagicMock()
        mock_instance.chat.completions.create = AsyncMock(return_value=mock_response)
        MockClient.return_value = mock_instance

        result = await analyze_with_gemini(
            input_type=InputType.LINK_SHOPEE,
            raw_input="https://shopee.vn/apple_official",
            shop_profile=shop_profile,
        )

    assert isinstance(result, AnalysisResult)
    assert result.score > 70, f"Expected score > 70, got {result.score}"
    assert result.risk_level == "safe", f"Expected 'safe', got {result.risk_level}"


# ---------------------------------------------------------------------------
# Test 5 — Ambiguous chat with off-platform mention
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_ambiguous_chat():
    """Vague chat where seller mentions Zalo → risk_level == 'warning'."""
    mock_response = _make_api_response(
        score=55,
        risk_level="warning",
        red_flags=["Đề xuất liên lạc ngoài nền tảng (Zalo)"],
        explanation="Chat phần lớn bình thường nhưng người bán đề nghị nhắn Zalo để hỗ trợ.",
        recommendation="Cẩn thận, hãy kiểm tra thêm",
    )

    chat_text = (
        "Người mua: Shop ơi, em muốn hỏi thêm về sản phẩm này.\n"
        "Người bán: Dạ sản phẩm còn hàng em ơi, chất lượng tốt lắm.\n"
        "Người mua: Cho em hỏi bảo hành bao lâu ạ?\n"
        "Người bán: Bảo hành 12 tháng nha em. Nếu cần tư vấn thêm thì nhắn Zalo "
        "của shop cho nhanh nha em: 0909xxxxxx.\n"
        "Người mua: À vậy ạ, em cân nhắc thêm."
    )

    with patch("services.ai.gemini.AsyncOpenAI") as MockClient:
        mock_instance = MagicMock()
        mock_instance.chat.completions.create = AsyncMock(return_value=mock_response)
        MockClient.return_value = mock_instance

        result = await analyze_with_gemini(
            input_type=InputType.CHAT_TEXT,
            raw_input=chat_text,
            shop_profile=None,
        )

    assert isinstance(result, AnalysisResult)
    assert result.risk_level == "warning", f"Expected 'warning', got {result.risk_level}"
