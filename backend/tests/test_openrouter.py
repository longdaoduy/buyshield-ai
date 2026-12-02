"""
Unit tests cho AI analysis engine (Decisions API).
Tất cả API calls đều được mock — không cần OPENROUTER_API_KEY.
"""
import pytest
from unittest.mock import patch, MagicMock
from models.schemas import InputType, RiskLevel, ShopProfile
from services.ai.openrouter import analyze_with_gemini


def _mock_answers(
    deposit: float = 0.1,
    urgency: float = 0.1,
    offplatform: float = 0.1,
    risk_choice: str = "safe",
    trust_score: float = 0.85,
) -> dict:
    """Tạo mock answers từ Decisions API"""
    return {
        "has_deposit_request": {"noul": deposit},
        "has_urgency_pressure": {"noul": urgency},
        "has_off_platform_push": {"noul": offplatform},
        "risk_category": {
            "choice": risk_choice,
            "probabilities": {"safe": 0.1, "warning": 0.1, "danger": 0.8},
        },
        "trust_score": {"score": trust_score},
    }


@pytest.fixture(autouse=True)
def mock_decisions_api():
    """Mock _call_decisions_api cho tất cả test"""
    with patch("services.ai.openrouter._call_decisions_api") as mock:
        yield mock


# --- Test 1: Chat lừa đảo rõ ràng ---
@pytest.mark.asyncio
async def test_obvious_scam_chat(mock_decisions_api):
    mock_decisions_api.return_value = _mock_answers(
        deposit=0.95,
        urgency=0.92,
        offplatform=0.88,
        risk_choice="danger",
        trust_score=0.1,
    )

    result = await analyze_with_gemini(
        input_type=InputType.CHAT_TEXT,
        raw_input="Em chỉ còn 1 cái thôi, anh cọc 500k trong 15 phút nhé, chuyển khoản thẳng cho em",
        shop_profile=None,
    )

    assert result.score < 40, f"Expected score < 40 for scam chat, got {result.score}"
    assert result.risk_level == RiskLevel.DANGER
    assert len(result.red_flags) > 0
    assert result.explanation  # Có explanation
    assert result.recommendation == "Không nên cọc tiền! Rất có thể đây là lừa đảo"


# --- Test 2: Chat bình thường ---
@pytest.mark.asyncio
async def test_normal_chat(mock_decisions_api):
    mock_decisions_api.return_value = _mock_answers(
        deposit=0.05,
        urgency=0.08,
        offplatform=0.03,
        risk_choice="safe",
        trust_score=0.90,
    )

    result = await analyze_with_gemini(
        input_type=InputType.CHAT_TEXT,
        raw_input="Shop ơi còn size L không? Dạ còn ạ, anh đặt qua app nhé để có bảo hành.",
        shop_profile=None,
    )

    assert result.score > 70, f"Expected score > 70 for normal chat, got {result.score}"
    assert result.risk_level == RiskLevel.SAFE
    assert result.explanation  # Có explanation
    assert "an toàn" in result.explanation.lower()
    assert result.recommendation  # Có recommendation


# --- Test 3: Shop mới tạo, 0 đơn ---
@pytest.mark.asyncio
async def test_new_shop(mock_decisions_api):
    mock_decisions_api.return_value = _mock_answers(
        deposit=0.3,
        urgency=0.4,
        offplatform=0.2,
        risk_choice="warning",
        trust_score=0.35,
    )

    shop = ShopProfile(
        platform="shopee",
        shop_name="Shop Giày Rẻ VN",
        created_days_ago=10,
        rating=5.0,
        rating_count=2,
        total_sold=0,
        is_verified=False,
        scrape_failed=False,
    )

    result = await analyze_with_gemini(
        input_type=InputType.LINK_SHOPEE,
        raw_input="https://shopee.vn/shop/123456",
        shop_profile=shop,
    )

    assert result.score < 50, f"Expected score < 50 for new shop, got {result.score}"
    # Phải có red flag về shop mới
    flags_text = " ".join(result.red_flags).lower()
    assert "ngày" in flags_text or "đơn" in flags_text or "xác thực" in flags_text


# --- Test 4: Shop uy tín ---
@pytest.mark.asyncio
async def test_trusted_shop(mock_decisions_api):
    mock_decisions_api.return_value = _mock_answers(
        deposit=0.02,
        urgency=0.03,
        offplatform=0.01,
        risk_choice="safe",
        trust_score=0.95,
    )

    shop = ShopProfile(
        platform="shopee",
        shop_name="Nike Official Store",
        created_days_ago=1500,
        rating=4.8,
        rating_count=2000,
        total_sold=50000,
        is_verified=True,
        scrape_failed=False,
    )

    result = await analyze_with_gemini(
        input_type=InputType.LINK_SHOPEE,
        raw_input="https://shopee.vn/shop/nike-official",
        shop_profile=shop,
    )

    assert result.score > 70, f"Expected score > 70 for trusted shop, got {result.score}"
    assert result.risk_level == RiskLevel.SAFE


# --- Test 5: Chat mơ hồ — có dấu hiệu nhẹ ---
@pytest.mark.asyncio
async def test_ambiguous_chat(mock_decisions_api):
    mock_decisions_api.return_value = _mock_answers(
        deposit=0.3,
        urgency=0.25,
        offplatform=0.75,  # hỏi chuyển Zalo nhưng chưa rõ lý do
        risk_choice="warning",
        trust_score=0.50,
    )

    result = await analyze_with_gemini(
        input_type=InputType.CHAT_TEXT,
        raw_input="Mình chat qua Zalo cho tiện nha bạn, số tôi là 0909...",
        shop_profile=None,
    )

    assert result.risk_level == RiskLevel.WARNING
    # Off-platform push phải được đánh dấu
    flags_text = " ".join(result.red_flags).lower()
    assert "nền tảng" in flags_text or "zalo" in flags_text or "messenger" in flags_text
