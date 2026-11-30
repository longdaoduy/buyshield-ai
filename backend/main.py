from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import analyze

app = FastAPI(
    title="BuyShield AI API",
    description="Phân tích độ uy tín shop và phát hiện lừa đảo cọc hàng",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(analyze.router)


@app.get("/ping")
async def ping():
    return {"status": "ok", "message": "BuyShield AI is running"}
