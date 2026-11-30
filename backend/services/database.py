"""
Supabase database service — lưu và lấy lịch sử phân tích.

Schema bảng `analyses` (tạo trong Supabase dashboard):

CREATE TABLE analyses (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  input_type  TEXT NOT NULL,
  raw_input   TEXT NOT NULL,
  score       INTEGER NOT NULL,
  risk_level  TEXT NOT NULL,
  red_flags   JSONB,
  explanation TEXT,
  recommendation TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

TODO (Người 2 — Task 1):
  1. Tạo Supabase project tại https://supabase.com
  2. Chạy SQL trên để tạo bảng
  3. Copy URL và service key vào .env
"""
import os
from models.schemas import AnalysisResult, InputType
from supabase import create_client, Client

_client: Client | None = None


def _get_client() -> Client:
    global _client
    if _client is None:
        url = os.environ.get("SUPABASE_URL", "")
        key = os.environ.get("SUPABASE_KEY", "")
        if not url or not key:
            # Nếu chưa config Supabase, skip silently
            return None
        _client = create_client(url, key)
    return _client


async def save_analysis(
    input_type: InputType,
    raw_input: str,
    result: AnalysisResult,
) -> str | None:
    """Lưu kết quả phân tích vào Supabase, trả về ID"""
    client = _get_client()
    if client is None:
        return None

    try:
        response = (
            client.table("analyses")
            .insert({
                "input_type": input_type.value,
                "raw_input": raw_input[:500],  # giới hạn độ dài lưu
                "score": result.score,
                "risk_level": result.risk_level.value,
                "red_flags": result.red_flags,
                "explanation": result.explanation,
                "recommendation": result.recommendation,
            })
            .execute()
        )
        return response.data[0]["id"] if response.data else None
    except Exception:
        return None


async def get_history(limit: int = 10) -> list[dict]:
    """Lấy lịch sử phân tích gần nhất"""
    client = _get_client()
    if client is None:
        return []

    try:
        response = (
            client.table("analyses")
            .select("id, input_type, score, risk_level, recommendation, created_at")
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return response.data or []
    except Exception:
        return []
