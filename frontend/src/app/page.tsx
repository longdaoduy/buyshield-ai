"use client";

/**
 * Trang chính BuyShield AI
 *
 * TODO (Người 1 — Task 5 + 7):
 *  - Thêm section lịch sử phân tích ở dưới
 *  - Thêm loading message thay đổi theo thời gian ("Đang kiểm tra shop...", "Đang phân tích AI...")
 */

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

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [lastInput, setLastInput] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [loadingMsg, setLoadingMsg] = useState(LOADING_MESSAGES[0]);

  const handleSubmit = async (input: string) => {
    setIsLoading(true);
    setResult(null);
    setError(null);
    setLastInput(input);

    // Rotate loading messages mỗi 2 giây
    let msgIndex = 0;
    const msgInterval = setInterval(() => {
      msgIndex = (msgIndex + 1) % LOADING_MESSAGES.length;
      setLoadingMsg(LOADING_MESSAGES[msgIndex]);
    }, 2000);

    try {
      const data = await analyze(input);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Có lỗi xảy ra, vui lòng thử lại");
    } finally {
      clearInterval(msgInterval);
      setIsLoading(false);
      setLoadingMsg(LOADING_MESSAGES[0]);
    }
  };

  /** Phân tích lại với context Facebook do user cung cấp */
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
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="mx-auto max-w-2xl px-4 py-10">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-blue-50 px-4 py-1.5 text-sm text-blue-700 border border-blue-100">
            🛡️ AI chống lừa đảo cọc hàng
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            BuyShield AI
          </h1>
          <p className="mt-3 text-muted-foreground">
            Dán link sản phẩm hoặc đoạn chat với người bán — AI phân tích độ uy tín
            và cảnh báo dấu hiệu lừa đảo <strong>trước khi bạn chuyển tiền</strong>.
          </p>
          <Link
            href="/history"
            className="mt-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            🕐 Xem lịch sử phân tích
          </Link>
        </div>

        {/* Input form */}
        <div className="rounded-2xl border bg-white p-6 shadow-sm mb-6">
          <InputForm onSubmit={handleSubmit} isLoading={isLoading} />
        </div>

        {/* Loading state */}
        {isLoading && (
          <div className="flex flex-col items-center gap-3 py-8 text-muted-foreground animate-in fade-in duration-300">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-blue-500 border-t-transparent" />
            <p className="text-sm">{loadingMsg}</p>
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 animate-in fade-in duration-300">
            ❌ {error}
          </div>
        )}

        {/* Result */}
        {result && !isLoading && (
          <ResultCard
            data={result}
            onReanalyze={handleReanalyze}
            isReanalyzing={isReanalyzing}
          />
        )}
      </div>
    </main>
  );
}
