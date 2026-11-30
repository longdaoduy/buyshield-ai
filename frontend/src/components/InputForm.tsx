"use client";

/**
 * InputForm — ô nhập link hoặc paste đoạn chat
 * Design: Trust Navy, clean minimal, Lexend font
 *
 * Props mới:
 *   onReset? — được truyền từ page.tsx khi đã có kết quả,
 *              hiển thị nút "Kiểm tra lại" thay thế submit
 */

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { detectInputType, INPUT_TYPE_LABELS, analyzeImage, type InputType } from "@/lib/api";

const MAX_CHARS = 5000; // khớp với backend validator

const EXAMPLES = [
  {
    label: "Chat lừa đảo",
    input: `Người bán: Em chào anh, sản phẩm này đang hot lắm, chỉ còn 1 cái thôi ạ. Hiện đang có 3 người hỏi rồi anh ơi.
Người mua: Giá bao nhiêu vậy em?
Người bán: Dạ 2 triệu thôi anh, rẻ hơn thị trường nhiều. Nhưng anh cần đặt cọc 500k trong 15 phút để em giữ hàng, không thì em bán cho người khác rồi. Anh chuyển khoản thẳng cho em nhé, không cần đặt qua app cho nhanh ạ.`,
  },
  {
    label: "Link Shopee",
    // Áo thun nam Uniqlo — shop chính hãng, nhiều đánh giá, dễ scrape
    input: "https://shopee.vn/-%C3%81o-thun-nam-ng%E1%BA%AFn-tay-UNIQLO-i.272118287.17760178117",
  },
  {
    label: "Chat bình thường",
    input: `Người mua: Shop ơi cho hỏi áo này còn size L không?
Người bán: Dạ còn ạ, anh đặt hàng trên app nhé để có bảo hành đổi trả shop hỗ trợ. Giao hàng 2-3 ngày ạ.`,
  },
];

const BADGE_STYLE: Record<InputType, string> = {
  link_shopee: "bg-orange-50 text-orange-700 border-orange-200",
  link_tiktok: "bg-pink-50   text-pink-700   border-pink-200",
  link_facebook: "bg-blue-50   text-blue-700   border-blue-200",
  chat_text: "bg-violet-50 text-violet-700 border-violet-200",
  unknown: "bg-slate-50  text-slate-600  border-slate-200",
};

interface InputFormProps {
  onSubmit: (input: string) => void;
  onImageResult?: (result: import("@/lib/api").AnalyzeResponse) => void;
  isLoading: boolean;
  /** Khi đã có kết quả — page.tsx truyền callback này để hiện nút "Kiểm tra lại" */
  onReset?: () => void;
}

export function InputForm({ onSubmit, onImageResult, isLoading, onReset }: InputFormProps) {
  const [value, setValue] = useState("");
  const [justPasted, setJustPasted] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [imageNames, setImageNames] = useState<string[]>([]);
  const pasteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const inputType = value.trim() ? detectInputType(value) : null;
  const charCount = value.length;
  const isOverLimit = charCount > MAX_CHARS;
  // Hiện char count khi: đã paste (flash 2s), hoặc > 200 ký tự, hoặc gần giới hạn
  const showCharCount = justPasted || charCount > 200 || charCount > MAX_CHARS * 0.8;

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
  };

  const handlePaste = () => {
    // Flash char count trong 2s sau khi paste
    setJustPasted(true);
    if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current);
    pasteTimerRef.current = setTimeout(() => setJustPasted(false), 2000);
  };

  const handleClear = () => {
    setValue("");
    setJustPasted(false);
    setImageNames([]);
    setImageError(null);
  };

  const handleImageClick = () => fileInputRef.current?.click();

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setImageError(null);
    setImageNames(files.map((f) => f.name));
    setImageLoading(true);
    try {
      const result = await analyzeImage(files);
      onImageResult?.(result);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : "Không thể phân tích ảnh");
      setImageNames([]);
    } finally {
      setImageLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim() && !isLoading && !isOverLimit) onSubmit(value.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {/* Label row */}
      <div className="flex items-center justify-between">
        <label
          htmlFor="bs-input"
          className="block text-sm font-semibold font-['Lexend'] text-[hsl(var(--foreground))]"
        >
          Link sản phẩm hoặc đoạn chat
        </label>

        {/* Nút "Kiểm tra lại" — chỉ hiện khi đã có kết quả */}
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--muted))] hover:text-[hsl(var(--foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5" aria-hidden="true">
              <path d="M1 4v6h6M23 20v-6h-6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4-4.64 4.36A9 9 0 0 1 3.51 15" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Kiểm tra lại
          </button>
        )}
      </div>

      {/* Textarea wrapper */}
      <div className="relative">
        <Textarea
          id="bs-input"
          value={value}
          onChange={handleChange}
          onPaste={handlePaste}
          placeholder={"Dán vào đây:\n• Link sản phẩm Shopee, TikTok Shop, Facebook\n• Đoạn hội thoại với người bán"}
          className={[
            "min-h-[120px] resize-none rounded-xl pb-8 text-sm leading-relaxed",
            "border-[hsl(var(--border))] bg-[hsl(var(--background))]",
            "focus-visible:border-[hsl(var(--secondary))] focus-visible:ring-[hsl(var(--secondary))]/30",
            isOverLimit ? "border-[hsl(var(--destructive))] focus-visible:ring-[hsl(var(--destructive))]/20" : "",
          ].join(" ")}
          disabled={isLoading}
          aria-describedby="bs-input-hint"
          aria-invalid={isOverLimit}
        />

        {/* Bottom row bên trong textarea: char count trái, badge phải */}
        <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-center justify-between">
          {/* Char count — fade in/out */}
          <span
            className={[
              "text-[11px] tabular-nums transition-opacity duration-300",
              showCharCount ? "opacity-100" : "opacity-0",
              isOverLimit
                ? "text-[hsl(var(--destructive))] font-medium"
                : charCount > MAX_CHARS * 0.8
                  ? "text-yellow-600"
                  : "text-[hsl(var(--muted-foreground))]",
            ].join(" ")}
            aria-live="polite"
            aria-atomic="true"
            aria-label={`${charCount} ký tự`}
          >
            {charCount.toLocaleString("vi-VN")}/{MAX_CHARS.toLocaleString("vi-VN")}
          </span>

          {/* Input type badge */}
          {inputType && (
            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${BADGE_STYLE[inputType]}`}>
              {INPUT_TYPE_LABELS[inputType]}
            </span>
          )}
        </div>

        {/* Nút X xoá — hiện khi có text và không loading */}
        {value && !isLoading && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Xoá nội dung"
            className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--muted))] hover:text-[hsl(var(--foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3 w-3" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      {/* Over-limit error */}
      {isOverLimit && (
        <p className="text-xs text-[hsl(var(--destructive))]" role="alert">
          Nội dung quá dài. Vui lòng nhập tối đa {MAX_CHARS.toLocaleString("vi-VN")} ký tự.
        </p>
      )}

      {/* Quick examples */}
      <div id="bs-input-hint" className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-[hsl(var(--muted-foreground))]">Thử ví dụ:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex.label}
            type="button"
            onClick={() => { setValue(ex.input); setJustPasted(true); if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current); pasteTimerRef.current = setTimeout(() => setJustPasted(false), 2000); }}
            disabled={isLoading}
            className="rounded-full border border-dashed border-[hsl(var(--border))] px-3 py-1 text-xs text-[hsl(var(--muted-foreground))] transition-colors hover:border-[hsl(var(--secondary))] hover:text-[hsl(var(--secondary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] disabled:pointer-events-none disabled:opacity-50"
          >
            {ex.label}
          </button>
        ))}
      </div>

      {/* Upload ảnh */}
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-[hsl(var(--border))]" />
        <span className="text-xs text-[hsl(var(--muted-foreground))]">hoặc</span>
        <div className="h-px flex-1 bg-[hsl(var(--border))]" />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={handleImageChange}
        aria-label="Upload ảnh screenshot chat"
      />

      <button
        type="button"
        onClick={handleImageClick}
        disabled={isLoading || imageLoading}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[hsl(var(--border))] px-4 py-3 text-sm text-[hsl(var(--muted-foreground))] transition-colors hover:border-[hsl(var(--secondary))] hover:bg-[hsl(var(--muted))] hover:text-[hsl(var(--secondary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] disabled:opacity-50 disabled:pointer-events-none"
      >
        {imageLoading ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
            Đang đọc ảnh...
          </>
        ) : (
          <>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <path d="M21 15l-5-5L5 21" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {imageNames.length > 0
              ? `${imageNames.length} ảnh đã chọn`
              : "Upload ảnh screenshot đoạn chat (tối đa 5 ảnh)"}
          </>
        )}
      </button>

      {imageError && (
        <p className="text-xs text-[hsl(var(--destructive))]" role="alert">
          ❌ {imageError}
        </p>
      )}

      {/* Submit */}
      <Button
        type="submit"
        disabled={!value.trim() || isLoading || isOverLimit}
        size="lg"
        className="w-full rounded-xl bg-[hsl(var(--primary))] font-['Lexend'] font-semibold tracking-tight hover:bg-[hsl(var(--secondary))] focus-visible:ring-[hsl(var(--ring))]"
      >
        {isLoading ? (
          <span className="flex items-center gap-2">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" />
            Đang phân tích...
          </span>
        ) : (
          <span className="flex items-center gap-2">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
              <path d="M12 2L4 6v6c0 5.25 3.5 10.15 8 11 4.5-.85 8-5.75 8-11V6L12 2z" strokeLinejoin="round" />
              <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Kiểm tra ngay
          </span>
        )}
      </Button>
    </form>
  );
}
