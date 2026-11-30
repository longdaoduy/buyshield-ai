"use client";

/**
 * InputForm — ô nhập link hoặc paste đoạn chat
 * Design: Trust Navy, clean minimal, Lexend font
 */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { detectInputType, INPUT_TYPE_LABELS, type InputType } from "@/lib/api";

const EXAMPLES = [
  {
    label: "Chat lừa đảo",
    input: `Người bán: Em chào anh, sản phẩm này đang hot lắm, chỉ còn 1 cái thôi ạ. Hiện đang có 3 người hỏi rồi anh ơi.
Người mua: Giá bao nhiêu vậy em?
Người bán: Dạ 2 triệu thôi anh, rẻ hơn thị trường nhiều. Nhưng anh cần đặt cọc 500k trong 15 phút để em giữ hàng, không thì em bán cho người khác rồi. Anh chuyển khoản thẳng cho em nhé, không cần đặt qua app cho nhanh ạ.`,
  },
  {
    label: "Link Shopee",
    input: "https://shopee.vn/Ph%C3%B3ng-to-t%E1%BB%B1-do-i.1234567.9876543",
  },
  {
    label: "Chat bình thường",
    input: `Người mua: Shop ơi cho hỏi áo này còn size L không?
Người bán: Dạ còn ạ, anh đặt hàng trên app nhé để có bảo hành đổi trả shop hỗ trợ. Giao hàng 2-3 ngày ạ.`,
  },
];

// Badge màu theo platform
const BADGE_STYLE: Record<InputType, string> = {
  link_shopee: "bg-orange-50 text-orange-700 border-orange-200",
  link_tiktok: "bg-pink-50   text-pink-700   border-pink-200",
  link_facebook: "bg-blue-50   text-blue-700   border-blue-200",
  chat_text: "bg-violet-50 text-violet-700 border-violet-200",
  unknown: "bg-slate-50  text-slate-600  border-slate-200",
};

interface InputFormProps {
  onSubmit: (input: string) => void;
  isLoading: boolean;
}

export function InputForm({ onSubmit, isLoading }: InputFormProps) {
  const [value, setValue] = useState("");
  const inputType = value.trim() ? detectInputType(value) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim() && !isLoading) onSubmit(value.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {/* Label */}
      <label htmlFor="bs-input" className="block text-sm font-semibold font-['Lexend'] text-[hsl(var(--foreground))]">
        Link sản phẩm hoặc đoạn chat
      </label>

      {/* Textarea wrapper */}
      <div className="relative">
        <Textarea
          id="bs-input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={"Dán vào đây:\n• Link sản phẩm Shopee, TikTok Shop, Facebook\n• Đoạn hội thoại với người bán"}
          className="min-h-[120px] resize-none rounded-xl border-[hsl(var(--border))] bg-[hsl(var(--background))] pb-10 text-sm leading-relaxed focus-visible:border-[hsl(var(--secondary))] focus-visible:ring-[hsl(var(--secondary))]/30"
          disabled={isLoading}
          aria-describedby="bs-input-hint"
        />

        {/* Input type badge — absolute bottom-right */}
        {inputType && (
          <div className="pointer-events-none absolute bottom-3 right-3">
            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${BADGE_STYLE[inputType]}`}>
              {INPUT_TYPE_LABELS[inputType]}
            </span>
          </div>
        )}
      </div>

      {/* Quick examples */}
      <div id="bs-input-hint" className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-[hsl(var(--muted-foreground))]">Thử ví dụ:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex.label}
            type="button"
            onClick={() => setValue(ex.input)}
            disabled={isLoading}
            className="rounded-full border border-dashed border-[hsl(var(--border))] px-3 py-1 text-xs text-[hsl(var(--muted-foreground))] transition-colors hover:border-[hsl(var(--secondary))] hover:text-[hsl(var(--secondary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] disabled:pointer-events-none disabled:opacity-50"
          >
            {ex.label}
          </button>
        ))}
      </div>

      {/* Submit */}
      <Button
        type="submit"
        disabled={!value.trim() || isLoading}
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
