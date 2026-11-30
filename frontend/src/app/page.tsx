"use client";

import { useState } from "react";
import Link from "next/link";
import { InputForm } from "@/components/InputForm";
import { ResultCard } from "@/components/ResultCard";
import { analyze, analyzeWithContext, type AnalyzeResponse, type FacebookContext } from "@/lib/api";

const LOADING_MESSAGES = [
  "Đang kiểm tra thông tin shop...",
  "Đang phân tích hành vi người bán...",
  "AI đang đánh giá mức độ rủi ro...",
  "Sắp xong rồi...",
];

// ── How it works ─────────────────────────────────────────────────────────────

const STEPS = [
  {
    num: "1",
    title: "Dán link hoặc đoạn chat",
    desc: "Link Shopee, TikTok Shop, Facebook hoặc hội thoại với người bán.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
        <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    num: "2",
    title: "AI phân tích tức thì",
    desc: "Scrape dữ liệu shop + phân tích hành vi người bán bằng AI.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
        <circle cx="12" cy="12" r="3" /><path d="M12 2v2m0 16v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M2 12h2m16 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    num: "3",
    title: "Nhận kết quả & hành động",
    desc: "Điểm uy tín 0–100, dấu hiệu nguy hiểm và khuyến nghị rõ ràng.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
        <path d="M12 2L4 6v6c0 5.25 3.5 10.15 8 11 4.5-.85 8-5.75 8-11V6L12 2z" strokeLinejoin="round" />
        <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

const STATS = [
  { value: "0–100", label: "Thang điểm uy tín" },
  { value: "3", label: "Nền tảng hỗ trợ" },
  { value: "< 10s", label: "Thời gian phân tích" },
];

function HowItWorks() {
  return (
    <div className="mt-10 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500" style={{ animationDelay: "0.15s" }}>
      {/* Stats strip */}
      <div className="grid grid-cols-3 divide-x divide-[hsl(var(--border))] rounded-2xl border border-[hsl(var(--border))] bg-white shadow-sm">
        {STATS.map((s) => (
          <div key={s.label} className="flex flex-col items-center gap-0.5 py-4 px-2 text-center">
            <span className="font-['Lexend'] text-lg font-bold text-[hsl(var(--secondary))] tabular-nums sm:text-xl">
              {s.value}
            </span>
            <span className="text-[11px] leading-tight text-[hsl(var(--muted-foreground))]">
              {s.label}
            </span>
          </div>
        ))}
      </div>

      {/* Steps */}
      <div>
        <p className="mb-4 text-center text-xs font-semibold uppercase tracking-widest text-[hsl(var(--muted-foreground))]">
          Cách hoạt động
        </p>
        <ol className="space-y-3" role="list">
          {STEPS.map((step, i) => (
            <li
              key={step.num}
              className="flex items-start gap-4 rounded-2xl border border-[hsl(var(--border))] bg-white p-4 shadow-sm"
              style={{ animationDelay: `${0.2 + i * 0.08}s` }}
            >
              {/* Step number circle */}
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[hsl(var(--accent))] text-[hsl(var(--secondary))]">
                {step.icon}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold font-['Lexend'] text-[hsl(var(--foreground))]">
                  {step.title}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">
                  {step.desc}
                </p>
              </div>
              {/* Step num badge */}
              <span className="ml-auto shrink-0 text-xs font-bold tabular-nums text-[hsl(var(--muted-foreground))]/40 font-['Lexend']">
                0{step.num}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {/* Warning note */}
      <div className="flex items-start gap-3 rounded-xl border border-yellow-200 bg-yellow-50 px-4 py-3 text-xs text-yellow-800">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="mt-0.5 h-4 w-4 shrink-0 text-yellow-600" aria-hidden="true">
          <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" strokeLinejoin="round" />
          <path d="M12 9v4m0 4h.01" strokeLinecap="round" />
        </svg>
        <span>
          <strong>Lưu ý:</strong> BuyShield AI hỗ trợ ra quyết định, không thay thế phán xét cá nhân.
          Luôn ưu tiên giao dịch qua nền tảng có bảo vệ người mua.
        </span>
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [lastInput, setLastInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loadingMsg, setLoadingMsg] = useState(LOADING_MESSAGES[0]);

  const handleSubmit = async (input: string, images?: File[]) => {
    setIsLoading(true);
    setResult(null);
    setError(null);
    setLastInput(input);

    let msgIndex = 0;
    const msgInterval = setInterval(() => {
      msgIndex = (msgIndex + 1) % LOADING_MESSAGES.length;
      setLoadingMsg(LOADING_MESSAGES[msgIndex]);
    }, 2000);

    try {
      let data;
      if (images && images.length > 0) {
        // Analyze images
        const { analyzeImage } = await import("@/lib/api");
        data = await analyzeImage(images);
      } else {
        // Analyze text/link
        data = await analyze(input);
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Có lỗi xảy ra, vui lòng thử lại");
    } finally {
      clearInterval(msgInterval);
      setIsLoading(false);
      setLoadingMsg(LOADING_MESSAGES[0]);
    }
  };

  const handleReset = () => {
    setResult(null);
    setError(null);
    setLastInput("");
  };

  const handleReanalyze = async (ctx: FacebookContext) => {
    if (!lastInput) return;
    setIsReanalyzing(true);
    setError(null);
    try {
      const data = await analyzeWithContext(lastInput, ctx);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Có lỗi xảy ra, vui lòng thử lại");
    } finally {
      setIsReanalyzing(false);
    }
  };

  return (
    <main className="min-h-screen bg-[hsl(var(--background))]">
      {/* ── Top nav ───────────────────────────────────────── */}
      <header className="sticky top-0 z-10 border-b border-[hsl(var(--border))] bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            {/* Shield icon */}
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[hsl(var(--primary))]">
              <svg viewBox="0 0 24 24" fill="none" className="h-4.5 w-4.5" aria-hidden="true">
                <path
                  d="M12 2L4 6v6c0 5.25 3.5 10.15 8 11 4.5-.85 8-5.75 8-11V6L12 2z"
                  fill="white"
                  fillOpacity="0.9"
                />
                <path
                  d="M9 12l2 2 4-4"
                  stroke="hsl(var(--primary))"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <span className="font-['Lexend'] text-sm font-semibold tracking-tight text-[hsl(var(--foreground))]">
              BuyShield AI
            </span>
          </div>
          <Link
            href="/history"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--muted))] hover:text-[hsl(var(--foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5" aria-hidden="true">
              <path d="M12 8v4l3 3" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="12" cy="12" r="9" strokeLinecap="round" />
            </svg>
            Lịch sử
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 pb-16 pt-10">
        {/* ── Hero ──────────────────────────────────────────── */}
        <div className="mb-10 text-center animate-in fade-in slide-in-from-bottom-2 duration-500">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[hsl(var(--border))] bg-white px-4 py-1.5 text-xs font-medium text-[hsl(var(--muted-foreground))] shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-green-500" aria-hidden="true" />
            Miễn phí · Không cần đăng ký
          </div>

          <h1 className="text-balance text-3xl font-['Lexend'] font-semibold tracking-tight text-[hsl(var(--foreground))] sm:text-4xl">
            Kiểm tra uy tín shop<br />
            <span className="text-[hsl(var(--secondary))]">trước khi chuyển tiền</span>
          </h1>

          <p className="mx-auto mt-4 max-w-md text-[hsl(var(--muted-foreground))] text-sm leading-relaxed">
            Dán link Shopee, TikTok Shop, Facebook hoặc đoạn chat với người bán —
            AI phân tích độ uy tín và phát hiện dấu hiệu lừa đảo cọc hàng.
          </p>
        </div>

        {/* ── Input card ────────────────────────────────────── */}
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500" style={{ animationDelay: "0.08s" }}>
          <div className="rounded-2xl border border-[hsl(var(--border))] bg-white p-6 shadow-sm">
            <InputForm
              onSubmit={handleSubmit}
              isLoading={isLoading}
              onReset={result ? handleReset : undefined}
            />
          </div>
        </div>

        {/* ── Loading ───────────────────────────────────────── */}
        {isLoading && (
          <div
            className="mt-8 flex flex-col items-center gap-4 py-6 animate-in fade-in duration-300"
            aria-live="polite"
            aria-label={loadingMsg}
          >
            {/* Animated shield */}
            <div className="relative flex h-14 w-14 items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-[hsl(var(--border))]" />
              <div className="absolute inset-0 rounded-full border-2 border-t-[hsl(var(--secondary))] animate-spin" />
              <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
                <path
                  d="M12 2L4 6v6c0 5.25 3.5 10.15 8 11 4.5-.85 8-5.75 8-11V6L12 2z"
                  fill="hsl(var(--secondary))"
                  fillOpacity="0.15"
                  stroke="hsl(var(--secondary))"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
            <p className="text-sm font-medium text-[hsl(var(--muted-foreground))]">{loadingMsg}</p>
          </div>
        )}

        {/* ── Error ─────────────────────────────────────────── */}
        {error && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-xl border border-[hsl(var(--risk-danger-border))] bg-[hsl(var(--risk-danger-bg))] p-4 text-sm text-[hsl(var(--risk-danger))] animate-in fade-in duration-300"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true">
              <circle cx="12" cy="12" r="9" /><path d="M12 8v4m0 4h.01" strokeLinecap="round" />
            </svg>
            {error}
          </div>
        )}

        {/* ── Result ────────────────────────────────────────── */}
        {result && !isLoading && (
          <div className="mt-6">
            <ResultCard
              data={result}
              onReanalyze={handleReanalyze}
              isReanalyzing={isReanalyzing}
            />
          </div>
        )}

        {/* ── How it works — chỉ hiện khi chưa có kết quả ── */}
        {!result && !isLoading && !error && <HowItWorks />}
      </div>

      {/* ── Footer ────────────────────────────────────────── */}
      <footer className="border-t border-[hsl(var(--border))] py-6 text-center text-xs text-[hsl(var(--muted-foreground))]">
        BuyShield AI · Phân tích bởi AI, không phải lời khuyên pháp lý
      </footer>
    </main>
  );
}
