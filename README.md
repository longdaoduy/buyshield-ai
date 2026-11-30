# BuyShield AI

Trợ lý AI chống lừa đảo cọc hàng khi mua sắm online (Shopee, TikTok Shop, Facebook).

Người dùng dán link sản phẩm hoặc đoạn hội thoại với người bán → AI phân tích và trả về **điểm rủi ro (0–100)** + danh sách dấu hiệu lừa đảo + khuyến nghị hành động, **trước khi** người dùng chuyển cọc.

## Chủ đề

- **Chống lừa đảo** (chính)
- **An ninh mạng** (phụ)

## Cấu trúc repo

```
buyshield-ai/
├── frontend/     # Next.js (App Router, TypeScript, Tailwind, shadcn/ui) — deploy Vercel
├──── backend/    # FastAPI (Python) — deploy Railway
└── README.md
```

## Tech stack

| Thành phần | Công nghệ |
|---|---|
| Frontend | Next.js 14, TypeScript, Tailwind CSS, shadcn/ui |
| Backend | Python FastAPI, Playwright |
| AI | Google Gemini 1.5 Flash (free tier) |
| Database | Supabase (PostgreSQL) |
| Deploy | Vercel (frontend), Railway (backend) |

## Cách chạy local

### Backend (port 8000)

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows
pip install -r requirements.txt
copy .env.example .env        # điền GEMINI_API_KEY
uvicorn main:app --reload
```

Kiểm tra: mở http://localhost:8000/ping

### Frontend (port 3000)

```bash
cd frontend
npm install
copy .env.local.example .env.local   # điền NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev
```

Mở http://localhost:3000

## Biến môi trường

### `backend/.env`

```
GEMINI_API_KEY=<lấy từ https://aistudio.google.com/apikey>
SUPABASE_URL=<từ Supabase project>
SUPABASE_KEY=<service key>
```

### `frontend/.env.local`

```
NEXT_PUBLIC_API_URL=http://localhost:8000   # local
NEXT_PUBLIC_API_URL=<URL Railway>           # production
```

## API endpoints

| Method | Path | Mô tả |
|---|---|---|
| GET | `/ping` | Health check |
| POST | `/analyze` | Phân tích link/chat — body: `{ "input": "..." }` |
| GET | `/history` | Lịch sử phân tích (Supabase) |

## Phân chia task

| Task | Người 1 (Frontend) | Người 2 (Backend) | Người 3 (AI) |
|---|---|---|---|
| Task 0: Scaffold | ✅ Done | Review | Review |
| Task 1: Deploy infra | Vercel | Railway + Supabase | — |
| Task 2: UI nhập liệu | ✅ | — | — |
| Task 3: Shopee scraper | — | ✅ | — |
| Task 4: Gemini engine | — | — | ✅ |
| Task 5: Pipeline E2E | UI kết quả | — | ✅ Lead |
| Task 6: TikTok + FB | — | ✅ | — |
| Task 7: Polish | UI polish | BE stability | Slide + video |

Xem implementation plan đầy đủ trong `docs/PLAN.md`.

## Tài sản có sẵn / mã nguồn mở / công cụ AI đã dùng

- Next.js, Tailwind CSS, shadcn/ui — MIT
- FastAPI, Playwright — open source
- Google Gemini API — AI engine
- Supabase — database
