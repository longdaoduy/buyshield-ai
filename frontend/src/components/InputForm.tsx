"use client";

/**
 * InputForm — ô nhập link hoặc paste đoạn chat
 *
 * TODO (Người 1 — Task 2):
 *  - Hoàn thiện loading state animation
 *  - Thêm nút "Thử ví dụ" với 3 input mẫu (Task 7)
 */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { detectInputType, INPUT_TYPE_LABELS, type InputType } from "@/lib/api";

// 3 ví dụ mẫu để ban giám khảo dùng thử nhanh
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

const INPUT_TYPE_COLORS: Record<InputType, string> = {
  link_shopee: "bg-orange-100 text-orange-700 border-orange-200",
  link_tiktok: "bg-pink-100 text-pink-700 border-pink-200",
  link_facebook: "bg-blue-100 text-blue-700 border-blue-200",
  chat_text: "bg-purple-100 text-purple-700 border-purple-200",
  unknown: "bg-gray-100 text-gray-600 border-gray-200",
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
    if (value.trim() && !isLoading) {
      onSubmit(value.trim());
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="relative">
        <Textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={
            "Dán vào đây:\n• Link sản phẩm Shopee, TikTok Shop, hoặc Facebook\n• Đoạn hội thoại với người bán"
          }
          className="min-h-[140px] resize-none text-sm leading-relaxed"
          disabled={isLoading}
        />
        {inputType && (
          <div className="absolute bottom-3 right-3">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${INPUT_TYPE_COLORS[inputType]}`}
            >
              {INPUT_TYPE_LABELS[inputType]}
            </span>
          </div>
        )}
      </div>

      {/* Nút ví dụ nhanh */}
      <div className="flex flex-wrap gap-2">
        <span className="text-xs text-muted-foreground self-center">Thử ví dụ:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex.label}
            type="button"
            onClick={() => setValue(ex.input)}
            className="text-xs px-3 py-1 rounded-full border border-dashed border-muted-foreground/40 text-muted-foreground hover:border-primary hover:text-primary transition-colors"
            disabled={isLoading}
          >
            {ex.label}
          </button>
        ))}
      </div>

      <Button
        type="submit"
        disabled={!value.trim() || isLoading}
        className="w-full"
        size="lg"
      >
        {isLoading ? (
          <span className="flex items-center gap-2">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            Đang phân tích...
          </span>
        ) : (
          "Kiểm tra ngay"
        )}
      </Button>
    </form>
  );
}
