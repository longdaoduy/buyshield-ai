"use client";

/**
 * InputForm — Chat-style interface for link or text input
 * Design: Trust Navy, chat-like minimal, Lexend font
 *
 * Props:
 *   onSubmit — callback for text/link analysis
 *   onImageResult — callback for image analysis result
 *   isLoading — loading state
 *   onReset — callback to reset form when result exists
 */

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { detectInputType, INPUT_TYPE_LABELS, type InputType } from "@/lib/api";

const MAX_CHARS = 5000;

const EXAMPLES = [
  {
    label: "Chat lừa đảo",
    input: `Người bán: Em chào anh, sản phẩm này đang hot lắm, chỉ còn 1 cái thôi ạ. Hiện đang có 3 người hỏi rồi anh ơi.
Người mua: Giá bao nhiêu vậy em?
Người bán: Dạ 2 triệu thôi anh, rẻ hơn thị trường nhiều. Nhưng anh cần đặt cọc 500k trong 15 phút để em giữ hàng, không thì em bán cho người khác rồi. Anh chuyển khoản thẳng cho em nhé, không cần đặt qua app cho nhanh ạ.`,
  },
  {
    label: "Link Shopee",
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
  onSubmit: (input: string, images?: File[]) => void;
  onImageResult?: (result: import("@/lib/api").AnalyzeResponse) => void;
  isLoading: boolean;
  onReset?: () => void;
}

export function InputForm({ onSubmit, isLoading, onReset }: InputFormProps) {
  const [value, setValue] = useState("");
  const [justPasted, setJustPasted] = useState(false);
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const pasteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const inputType = value.trim() ? detectInputType(value) : null;
  const charCount = value.length;
  const isOverLimit = charCount > MAX_CHARS;
  const showCharCount = justPasted || charCount > 200 || charCount > MAX_CHARS * 0.8;

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
  };

  const handlePaste = () => {
    setJustPasted(true);
    if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current);
    pasteTimerRef.current = setTimeout(() => setJustPasted(false), 2000);
  };

  const handleClear = () => {
    setValue("");
    setJustPasted(false);
    clearImages();
  };

  const handleImageClick = () => fileInputRef.current?.click();

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    // Limit to 5 images
    const limitedFiles = files.slice(0, 5);
    setSelectedImages(limitedFiles);

    // Create preview URLs
    const previews = limitedFiles.map((file) => URL.createObjectURL(file));
    setImagePreviews(previews);

    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const clearImages = () => {
    // Revoke preview URLs to free memory
    imagePreviews.forEach((url) => URL.revokeObjectURL(url));
    setSelectedImages([]);
    setImagePreviews([]);
  };

  const removeImage = (index: number) => {
    URL.revokeObjectURL(imagePreviews[index]);
    setSelectedImages((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || isOverLimit) return;
    
    // Submit with text and/or images
    if (value.trim() || selectedImages.length > 0) {
      onSubmit(value.trim(), selectedImages.length > 0 ? selectedImages : undefined);
      // Clear form after submission
      setValue("");
      clearImages();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {/* Header with reset button */}
      <div className="flex items-center justify-between">
        <label
          htmlFor="bs-input"
          className="block text-sm font-semibold font-['Lexend'] text-[hsl(var(--foreground))]"
        >
          Nhập tin nhắn
        </label>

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

      {/* Quick examples */}
      <div id="bs-input-hint" className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-[hsl(var(--muted-foreground))]">Thử ví dụ:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex.label}
            type="button"
            onClick={() => { 
              setValue(ex.input); 
              setJustPasted(true); 
              if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current); 
              pasteTimerRef.current = setTimeout(() => setJustPasted(false), 2000); 
            }}
            disabled={isLoading}
            className="rounded-full border border-dashed border-[hsl(var(--border))] px-3 py-1 text-xs text-[hsl(var(--muted-foreground))] transition-colors hover:border-[hsl(var(--secondary))] hover:text-[hsl(var(--secondary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] disabled:pointer-events-none disabled:opacity-50"
          >
            {ex.label}
          </button>
        ))}
      </div>

      {/* Image previews */}
      {imagePreviews.length > 0 && (
        <div className="flex flex-wrap gap-2 p-2 rounded-lg bg-[hsl(var(--muted))]">
          {imagePreviews.map((preview, index) => (
            <div key={index} className="relative group">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview}
                alt={`Preview ${index + 1}`}
                className="h-20 w-20 rounded-lg object-cover border border-[hsl(var(--border))]"
              />
              <button
                type="button"
                onClick={() => removeImage(index)}
                className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[hsl(var(--destructive))] text-white opacity-0 group-hover:opacity-100 transition-opacity focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
                aria-label={`Xóa ảnh ${index + 1}`}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-3 w-3" aria-hidden="true">
                  <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Chat-style input container */}
      <div className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] p-3 focus-within:border-[hsl(var(--secondary))] focus-within:ring-2 focus-within:ring-[hsl(var(--secondary))]/20 transition-all">
        {/* Textarea */}
        <div className="relative">
          <Textarea
            id="bs-input"
            value={value}
            onChange={handleChange}
            onPaste={handlePaste}
            placeholder="Nhập link sản phẩm hoặc đoạn chat với người bán..."
            className={[
              "min-h-[80px] max-h-[200px] resize-none border-0 p-0 text-sm leading-relaxed",
              "bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0",
              isOverLimit ? "text-[hsl(var(--destructive))]" : "",
            ].join(" ")}
            disabled={isLoading}
            aria-describedby="bs-input-hint"
            aria-invalid={isOverLimit}
          />

          {/* Clear button inside textarea */}
          {(value || selectedImages.length > 0) && !isLoading && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Xoá tất cả"
              className="absolute right-0 top-0 flex h-6 w-6 items-center justify-center rounded-full text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--muted))] hover:text-[hsl(var(--foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5" aria-hidden="true">
                <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>

        {/* Bottom toolbar: input type badge, char count, image button, send button */}
        <div className="mt-2 flex items-center gap-2">
          {/* Left side: type badge and char count */}
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {inputType && (
              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium shrink-0 ${BADGE_STYLE[inputType]}`}>
                {INPUT_TYPE_LABELS[inputType]}
              </span>
            )}
            
            <span
              className={[
                "text-[10px] tabular-nums transition-opacity duration-300",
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
              {charCount > 0 && `${charCount.toLocaleString("vi-VN")}/${MAX_CHARS.toLocaleString("vi-VN")}`}
            </span>
          </div>

          {/* Right side: image upload and send button */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={handleImageChange}
              aria-label="Upload ảnh"
            />

            {/* Image upload button */}
            <button
              type="button"
              onClick={handleImageClick}
              disabled={isLoading}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--muted))] hover:text-[hsl(var(--secondary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] disabled:opacity-50 disabled:pointer-events-none"
              aria-label="Thêm ảnh"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="M21 15l-5-5L5 21" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            {/* Send button */}
            <Button
              type="submit"
              disabled={(!value.trim() && selectedImages.length === 0) || isLoading || isOverLimit}
              size="sm"
              className="h-8 rounded-lg bg-[hsl(var(--primary))] px-4 font-['Lexend'] font-semibold hover:bg-[hsl(var(--secondary))] focus-visible:ring-[hsl(var(--ring))] disabled:opacity-50"
            >
              {isLoading ? (
                <span className="flex items-center gap-1.5">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" />
                  <span className="text-xs">Đang xử lý...</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
                    <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="text-xs">Gửi</span>
                </span>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Over-limit error */}
      {isOverLimit && (
        <p className="text-xs text-[hsl(var(--destructive))]" role="alert">
          Nội dung quá dài. Vui lòng nhập tối đa {MAX_CHARS.toLocaleString("vi-VN")} ký tự.
        </p>
      )}
    </form>
  );
}
