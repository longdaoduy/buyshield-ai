# BuyShield AI — Implementation Plan

## Task Overview

| Task | Mô tả | Người | Status |
|---|---|---|---|
| Task 0 | Scaffold monorepo | Người 1 | ✅ Done |
| Task 1 | Deploy infra (Vercel + Railway + Supabase) | Người 1 + 2 | 🔲 |
| Task 2 | UI nhập liệu | Người 1 | 🔲 |
| Task 3 | Shopee scraper | Người 2 | 🔲 |
| Task 4 | Gemini AI engine | Người 3 | 🔲 |
| Task 5 | Pipeline end-to-end | Người 3 (lead) + Người 1 (UI) | 🔲 |
| Task 6 | TikTok + Facebook scraper | Người 2 | 🔲 |
| Task 7 | Polish + slide + video | Cả nhóm | 🔲 |

## Task 1: Deploy infrastructure

**Người 1 — Vercel**
1. Push code lên GitHub
2. Vào vercel.com → Import repo → chọn `frontend/` làm root directory
3. Thêm env var: `NEXT_PUBLIC_API_URL=<URL Railway>`
4. Deploy

**Người 2 — Railway + Supabase**
1. Vào railway.app → New Project → Deploy from GitHub → chọn `backend/`
2. Set root directory: `backend`
3. Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
4. Thêm env vars từ `.env.example`
5. Vào supabase.com → New project → SQL Editor → chạy:

```sql
CREATE TABLE analyses (
  id             UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  input_type     TEXT NOT NULL,
  raw_input      TEXT NOT NULL,
  score          INTEGER NOT NULL,
  risk_level     TEXT NOT NULL,
  red_flags      JSONB,
  explanation    TEXT,
  recommendation TEXT,
  created_at     TIMESTAMPTZ DEFAULT NOW()
);
```

## Task 3: Shopee Scraper (Người 2)

File: `backend/services/scraper/shopee.py` — stub đã có, cần implement.

Shopee API endpoints (không cần auth):
- `GET https://shopee.vn/api/v4/item/get?itemid=X&shopid=Y`
- `GET https://shopee.vn/api/v4/shop/get_shop_detail?shopid=Y`

Parse shopId/itemId từ URL pattern: `i.{shopId}.{itemId}`

## Task 4: Gemini AI Engine (Người 3)

File: `backend/services/ai/gemini.py` — logic cơ bản đã có, cần tinh chỉnh prompt.

1. Lấy API key: https://aistudio.google.com/apikey
2. Thêm vào `backend/.env`
3. Test với 5 case trong `tests/test_gemini.py` (tự tạo)

Key prompt signals cần nhận diện:
- Shop mới < 90 ngày + ít đơn → warning
- Yêu cầu cọc / chuyển khoản ngoài app → danger
- "chỉ còn X cái", "đang có người khác hỏi" → pressure tactic
- "chat qua Zalo/Messenger" → off-platform push

## Task 5: Pipeline E2E (Người 3)

Flow: `POST /analyze` (router) → `detect_input_type` → scraper → `analyze_with_gemini` → `save_analysis` → response

Frontend nhận response từ `AnalyzeResponse` schema và render `ResultCard`.

## Task 6: TikTok + Facebook (Người 2)

**TikTok**: dùng Playwright
```bash
playwright install chromium
```
Scrape `https://www.tiktok.com/@{shop}/shop` lấy: rating, joined date, follower count.

**Facebook**: fallback — `scrape_facebook` đã trả `scrape_failed=True`.
Frontend cần hiển thị form hỏi thêm khi `scrape_failed=True` và `platform="facebook"`.

## Task 7: Polish (Cả nhóm)

**Người 1**: 
- Nút "Thử ví dụ" đã có trong `InputForm.tsx`, cập nhật examples với link thật
- Trang `/history` hiển thị lịch sử từ `GET /history`

**Người 3**:
- Slide 10 trang PDF: vấn đề → giải pháp → demo → tech stack → team
- Video 3 phút: quay màn hình dùng thật, không cần voiceover phức tạp
- Tài liệu 1 trang A4 PDF: link deploy + tài khoản demo (nếu cần)
