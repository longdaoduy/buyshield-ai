# 🛡️ BuyShield AI

> **AI-powered fraud detection for online shopping deposits**

Detect scam signals in 10 seconds - Before you transfer money.

[![Live Demo](https://img.shields.io/badge/🌐_Live_Demo-buyshield--ai.vercel.app-blue?style=for-the-badge)](https://buyshield-ai.vercel.app)
[![Backend API](https://img.shields.io/badge/⚡_API-Railway-purple?style=for-the-badge)](https://buyshield-ai-production.up.railway.app/ping)

---

## 🎯 Problem

Thousands of Vietnamese shoppers lose money every year to deposit scams on e-commerce platforms:
- 💸 **Upfront deposits**: "Transfer $20 within 15 minutes to hold the item"
- ⏰ **Time pressure**: "Only 1 left, 3 others are asking"
- 🔗 **Off-platform push**: "Transfer directly via Zalo for faster processing"

Users lack a **fast verification tool** before making payment decisions.

---

## ✨ Solution: BuyShield AI

**Paste product link or chat conversation → AI analyzes instantly → Get results in 10 seconds**

### Core Features:
✅ **Multi-platform analysis**: Shopee, TikTok Shop, Facebook  
✅ **Chat analysis**: Paste text or upload screenshot images  
✅ **Detect 5+ scam signals**: Deposit requests, urgency tactics, off-platform push...  
✅ **Trust score 0-100**: Easy to understand with clear recommendations  
✅ **Analysis history**: Review past checks  
✅ **Free, no signup required**

---

## 🚀 Try it Now

### 🌐 Live Deployment:
- **Frontend**: [https://buyshield-ai.vercel.app](https://buyshield-ai.vercel.app)
- **Backend API**: [https://buyshield-ai-production.up.railway.app](https://buyshield-ai-production.up.railway.app/ping)

### 📖 Quick Start (3 steps):
1. **Open web** → Paste product link or chat with seller
2. **Click Submit** → AI analyzes in 5-10 seconds
3. **View results** → Trust score + Red flags + Action recommendations

---

## 🏗️ Architecture & Tech Stack

### Tech Stack:
| Component | Technology |
|-----------|------------|
| **Frontend** | Next.js 14, TypeScript, Tailwind CSS, shadcn/ui |
| **Backend** | Python FastAPI, Playwright (scraping) |
| **AI Engine** | NVIDIA Nemotron 3.5 Super VL (Vision) + OpenRouter Decisions API |
| **Database** | Supabase (PostgreSQL) |
| **Deployment** | Vercel (FE) + Railway (BE) |

### Unique AI Pipeline:

```
┌─────────────┐
│ User Input  │
└──────┬──────┘
       │
       ├─────────┐
       │         │
   ┌───▼────┐  ┌▼─────────┐
   │ Link   │  │ Chat/Img │
   └───┬────┘  └┬─────────┘
       │        │
   ┌───▼────────▼────┐
   │  Playwright     │
   │  Scraper / OCR  │
   └────────┬────────┘
            │
   ┌────────▼────────────┐
   │  Shop Profile Data  │
   └────────┬────────────┘
            │
   ┌────────▼─────────────────┐
   │   Decisions API          │
   │   (Structured Reasoning) │
   └────────┬─────────────────┘
            │
   ┌────────▼──────────────────┐
   │  Risk Signals             │
   │  deposit, urgency, trust  │
   └────────┬──────────────────┘
            │
   ┌────────▼─────────────────┐
   │  Template Engine         │
   │  (Natural Explanation)   │
   └────────┬─────────────────┘
            │
   ┌────────▼─────────────────┐
   │  Result                  │
   │  Score + Flags + Advice  │
   └────────┬─────────────────┘
            │
       ┌────▼──────┐
       │ Supabase  │
       │ History   │
       └───────────┘
```

**Key Strengths**:
- **NVIDIA Nemotron 3.5 Super VL**: State-of-the-art vision model for accurate Vietnamese chat OCR and fraud pattern detection in screenshots
- **Decisions API (pplx-decider)**: Structured analysis returning clear risk signals
- **Score Alignment Logic**: Ensures score and risk level always match (DANGER: 0-39, WARNING: 40-69, SAFE: 70-100)
- **Multi-platform Scraping**: Real-time data extraction from Shopee, TikTok, Facebook

---

## 📂 Project Structure

```
buyshield-ai/
├── frontend/          # Next.js App Router
│   ├── src/
│   │   ├── app/      # Pages: home, history
│   │   ├── components/  # UI components
│   │   └── lib/      # API client, utilities
│   └── package.json
├── backend/           # FastAPI
│   ├── routers/      # API endpoints
│   ├── services/     # Scraper, AI, database
│   ├── models/       # Pydantic schemas
│   └── requirements.txt
└── README.md
```

---

## 💻 Run Locally

### Prerequisites:
- Node.js 18+
- Python 3.11+
- API Keys: Google Gemini, OpenRouter, Supabase

### Backend (port 8000):
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # Mac/Linux
pip install -r requirements.txt

# Create .env from .env.example and fill in API keys
copy .env.example .env        # Windows
# cp .env.example .env        # Mac/Linux

uvicorn main:app --reload
```

Check: [http://localhost:8000/ping](http://localhost:8000/ping)

### Frontend (port 3000):
```bash
cd frontend
npm install

# Create .env.local
copy .env.local.example .env.local  # Windows
# cp .env.local.example .env.local  # Mac/Linux

# Edit NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev
```

Open: [http://localhost:3000](http://localhost:3000)

---

## 🔑 Environment Variables

### Backend `.env`:
```env
OPENROUTER_API_KEY=<your-key-from-https://openrouter.ai>
SUPABASE_URL=<your-supabase-project-url>
SUPABASE_KEY=<your-supabase-service-key>
```

### Frontend `.env.local`:
```env
# Local development
NEXT_PUBLIC_API_URL=http://localhost:8000

# Production
NEXT_PUBLIC_API_URL=https://buyshield-ai-production.up.railway.app
```

---

## 📡 API Endpoints

| Method | Path | Description | Body |
|--------|------|-------------|------|
| GET | `/ping` | Health check | - |
| POST | `/analyze` | Analyze link/chat | `{"input": "..."}` |
| POST | `/analyze-image` | Analyze screenshot images | `multipart/form-data` with 1-5 images |
| GET | `/history` | Analysis history | Query param: `?limit=20` |

### Example Request:
```bash
curl -X POST https://buyshield-ai-production.up.railway.app/analyze \
  -H "Content-Type: application/json" \
  -d '{"input": "https://shopee.vn/product/123456"}'
```

### Example Response:
```json
{
  "input_type": "link_shopee",
  "result": {
    "score": 85,
    "risk_level": "safe",
    "red_flags": [],
    "explanation": "Shop is verified with high ratings and many orders. Safe to purchase.",
    "recommendation": "You can proceed with purchase through the platform for buyer protection",
    "shop_profile": {
      "shop_name": "Example Shop",
      "rating": 4.8,
      "rating_count": 2000,
      "is_verified": true
    }
  }
}
```

---

## 🧪 Testing

### Backend Tests:
```bash
cd backend
pytest tests/
```

### Manual Testing:
1. Test trusted Shopee shop link → expect score 70-100
2. Test chat with deposit request → expect score 0-39, red flags
3. Test screenshot upload → expect OCR + correct analysis
4. Test rate limiting → 10+ consecutive requests → expect 429 error

---

## 📦 Open Source & AI Tools Used

### Frameworks & Libraries (Open Source):
- **Next.js 14** (MIT) - React framework
- **FastAPI** (MIT) - Python web framework  
- **Tailwind CSS** (MIT) - Utility-first CSS
- **shadcn/ui** (MIT) - Headless UI components
- **Playwright** (Apache 2.0) - Browser automation
- **Supabase Client** (MIT) - Database client library

### AI Services (API-based):
- **NVIDIA Nemotron 3.5 Super VL** (via OpenRouter) - Advanced vision model for OCR + chat screenshot analysis
- **OpenRouter Decisions API** (pplx-decider-v1.3) - Structured reasoning engine for fraud detection

### Deployment & Infrastructure:
- **Vercel** - Frontend hosting (free tier)
- **Railway** - Backend hosting + PostgreSQL
- **Supabase** - Managed PostgreSQL database

### Design & Icons:
- **Heroicons** (MIT) - Icon library
- **Google Fonts** - Lexend, Inter typography

### Development Tools:
- **TypeScript** (Apache 2.0)
- **Python 3.11**
- **Git** - Version control

**Note**: All code written by the team, no pre-built templates used. AI assistants (GitHub Copilot, ChatGPT) used for code writing support, debugging, and optimization.

---

## 🎓 Use Cases

### 1. Detect Scam Chat:
**Input**:
```
Seller: Hi! This product is very hot, only 1 left.
3 people are asking about it right now.
You need to deposit $20 within 15 minutes to hold it.
Transfer directly to my account via Momo for faster processing, don't go through the app.
```

**Output**: 
- 🔴 Score: **18/100** - DANGER
- Red flags: 
  - Off-platform deposit request
  - 15-minute time pressure
  - Push to external payment (Momo)
  - Artificial scarcity

### 2. Verify Shopee Shop:
**Input**: `https://shopee.vn/shop/123456789`

**Output**:
- 🟢 Score: **92/100** - SAFE
- Shop info:
  - Verified ✓
  - Rating 4.8/5 (2000+ reviews)
  - Shop age: 500+ days
  - Sold: 5000+ orders

---

## 🤝 Contributing

This project is currently in competition phase. After completion, we'll open source it for community contributions.

**Future Roadmap**:
- [ ] Support Lazada, Sendo platforms
- [ ] Chrome Extension for instant product page checks
- [ ] Public API for third-party integration
- [ ] Mobile app (React Native)
- [ ] Report scammers to authorities

---

## 📄 License

MIT License - See [LICENSE](LICENSE) file for details.

---

## 👥 Team

Built for [Competition Name] by [Team Name].

**Contact**: [Email or GitHub]

---

## 🙏 Acknowledgments

- Google Gemini team for free AI API access
- OpenRouter for Decisions API
- Supabase team for database infrastructure
- shadcn/ui for excellent component library

---

<div align="center">

**🛡️ BuyShield AI - Shop Smarter, Shop Safer**

[🌐 Try Now](https://buyshield-ai.vercel.app) • [📖 Docs](#) • [🐛 Report Bug](#) • [💡 Request Feature](#)

Made with ❤️ in Vietnam

</div>
