"use client";

/**
 * FacebookFallbackForm
 *
 * Hiển thị khi backend không scrape được shop Facebook (scrape_failed=true).
 * User tự điền thêm thông tin → submit lại với các field đúng của backend:
 *   shop_age_days, shop_rating, shop_reviews, extra_context (shop_name + follower_count)
 */

import { useState, useId } from "react";
import { Button } from "@/components/ui/button";
import type { FacebookContext } from "@/lib/api";

interface FacebookFallbackFormProps {
  onSubmit: (ctx: FacebookContext) => void;
  isLoading: boolean;
}

function parsePositiveInt(val: string): number | undefined {
  const n = parseInt(val.replace(/[^0-9]/g, ""), 10);
  return isNaN(n) || n < 0 ? undefined : n;
}

function parsePositiveFloat(val: string): number | undefined {
  const n = parseFloat(val.replace(/[^0-9.]/g, ""));
  if (isNaN(n) || n < 0) return undefined;
  return Math.round(n * 10) / 10; // 1 decimal
}

export function FacebookFallbackForm({ onSubmit, isLoading }: FacebookFallbackFormProps) {
  const uid = useId();

  const [shopName, setShopName] = useState("");
  const [followers, setFollowers] = useState("");
  const [daysOld, setDaysOld] = useState("");
  const [rating, setRating] = useState("");
  const [reviewCount, setReviewCount] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!shopName.trim())
      e.shopName = "Vui lòng nhập tên shop hoặc fanpage.";
    if (daysOld !== "" && parsePositiveInt(daysOld) === undefined)
      e.daysOld = "Phải là số nguyên dương.";
    if (rating !== "") {
      const r = parsePositiveFloat(rating);
      if (r === undefined || r > 5)
        e.rating = "Rating từ 0 đến 5.";
    }
    if (reviewCount !== "" && parsePositiveInt(reviewCount) === undefined)
      e.reviewCount = "Phải là số nguyên dương.";
    if (followers !== "" && parsePositiveInt(followers) === undefined)
      e.followers = "Phải là số nguyên dương.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || isLoading) return;
    onSubmit({
      shop_name: shopName.trim(),
      follower_count: parsePositiveInt(followers),
      shop_age_days: parsePositiveInt(daysOld),
      shop_rating: parsePositiveFloat(rating),
      shop_reviews: parsePositiveInt(reviewCount),
    });
  };

  const inputCls = (err?: string) =>
    [
      "w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none transition-colors",
      "placeholder:text-[hsl(var(--muted-foreground))]",
      "focus-visible:border-[hsl(var(--secondary))] focus-visible:ring-2 focus-visible:ring-[hsl(var(--secondary))]/30",
      "disabled:cursor-not-allowed disabled:opacity-50",
      err
        ? "border-[hsl(var(--destructive))] focus-visible:ring-[hsl(var(--destructive))]/20"
        : "border-[hsl(var(--border))]",
    ].join(" ");

  const labelCls = "block text-sm font-medium text-[hsl(var(--foreground))] mb-1";
  const errCls = "mt-1 text-xs text-[hsl(var(--destructive))]";
  const hintCls = "ml-1 font-normal text-[hsl(var(--muted-foreground))]";

  return (
    <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/60 p-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="mb-4 flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 text-blue-600">
            <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
          </svg>
        </div>
        <div>
          <p className="text-sm font-semibold font-['Lexend'] text-blue-900">
            Không thể tự động lấy dữ liệu Facebook
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-blue-700">
            Thêm thông tin bên dưới để AI phân tích chính xác hơn — hoặc bỏ qua nếu không có.
          </p>
        </div>
      </div>

      {/* Error summary */}
      {Object.keys(errors).length > 0 && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <p className="font-semibold mb-1">Vui lòng kiểm tra lại:</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {Object.values(errors).map((msg, i) => <li key={i}>{msg}</li>)}
          </ul>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">

        {/* Tên shop — bắt buộc */}
        <div>
          <label htmlFor={`${uid}-name`} className={labelCls}>
            Tên shop / Fanpage <span className="text-[hsl(var(--destructive))]" aria-label="bắt buộc">*</span>
          </label>
          <input
            id={`${uid}-name`}
            type="text"
            value={shopName}
            onChange={(e) => { setShopName(e.target.value); setErrors(p => ({ ...p, shopName: "" })); }}
            onBlur={() => { if (!shopName.trim()) setErrors(p => ({ ...p, shopName: "Vui lòng nhập tên shop hoặc fanpage." })); }}
            placeholder="VD: Shop Thời Trang ABC"
            className={inputCls(errors.shopName)}
            aria-invalid={!!errors.shopName}
            aria-describedby={errors.shopName ? `${uid}-name-err` : undefined}
            disabled={isLoading}
            autoComplete="off"
          />
          {errors.shopName && <p id={`${uid}-name-err`} className={errCls} role="alert">{errors.shopName}</p>}
        </div>

        {/* Row 1: Tuổi shop + Lượt theo dõi */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`${uid}-days`} className={labelCls}>
              Lập shop cách đây <span className={hintCls}>(tuỳ chọn)</span>
            </label>
            <div className="relative">
              <input
                id={`${uid}-days`}
                type="text"
                inputMode="numeric"
                value={daysOld}
                onChange={(e) => { setDaysOld(e.target.value); setErrors(p => ({ ...p, daysOld: "" })); }}
                onBlur={() => { if (daysOld !== "" && parsePositiveInt(daysOld) === undefined) setErrors(p => ({ ...p, daysOld: "Phải là số nguyên dương." })); }}
                placeholder="30"
                className={inputCls(errors.daysOld) + " pr-10"}
                aria-invalid={!!errors.daysOld}
                aria-describedby={errors.daysOld ? `${uid}-days-err` : undefined}
                disabled={isLoading}
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[hsl(var(--muted-foreground))]">ngày</span>
            </div>
            {errors.daysOld && <p id={`${uid}-days-err`} className={errCls} role="alert">{errors.daysOld}</p>}
          </div>

          <div>
            <label htmlFor={`${uid}-followers`} className={labelCls}>
              Lượt theo dõi <span className={hintCls}>(tuỳ chọn)</span>
            </label>
            <input
              id={`${uid}-followers`}
              type="text"
              inputMode="numeric"
              value={followers}
              onChange={(e) => { setFollowers(e.target.value); setErrors(p => ({ ...p, followers: "" })); }}
              onBlur={() => { if (followers !== "" && parsePositiveInt(followers) === undefined) setErrors(p => ({ ...p, followers: "Phải là số nguyên dương." })); }}
              placeholder="1200"
              className={inputCls(errors.followers)}
              aria-invalid={!!errors.followers}
              aria-describedby={errors.followers ? `${uid}-followers-err` : undefined}
              disabled={isLoading}
            />
            {errors.followers && <p id={`${uid}-followers-err`} className={errCls} role="alert">{errors.followers}</p>}
          </div>
        </div>

        {/* Row 2: Rating + Số đánh giá */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`${uid}-rating`} className={labelCls}>
              Rating <span className={hintCls}>(0–5, tuỳ chọn)</span>
            </label>
            <div className="relative">
              <input
                id={`${uid}-rating`}
                type="text"
                inputMode="decimal"
                value={rating}
                onChange={(e) => { setRating(e.target.value); setErrors(p => ({ ...p, rating: "" })); }}
                onBlur={() => {
                  if (rating !== "") {
                    const r = parsePositiveFloat(rating);
                    if (r === undefined || r > 5) setErrors(p => ({ ...p, rating: "Rating từ 0 đến 5." }));
                  }
                }}
                placeholder="4.5"
                className={inputCls(errors.rating) + " pr-6"}
                aria-invalid={!!errors.rating}
                aria-describedby={errors.rating ? `${uid}-rating-err` : undefined}
                disabled={isLoading}
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[hsl(var(--muted-foreground))]]">/5</span>
            </div>
            {errors.rating && <p id={`${uid}-rating-err`} className={errCls} role="alert">{errors.rating}</p>}
          </div>

          <div>
            <label htmlFor={`${uid}-reviews`} className={labelCls}>
              Số đánh giá <span className={hintCls}>(tuỳ chọn)</span>
            </label>
            <input
              id={`${uid}-reviews`}
              type="text"
              inputMode="numeric"
              value={reviewCount}
              onChange={(e) => { setReviewCount(e.target.value); setErrors(p => ({ ...p, reviewCount: "" })); }}
              onBlur={() => { if (reviewCount !== "" && parsePositiveInt(reviewCount) === undefined) setErrors(p => ({ ...p, reviewCount: "Phải là số nguyên dương." })); }}
              placeholder="128"
              className={inputCls(errors.reviewCount)}
              aria-invalid={!!errors.reviewCount}
              aria-describedby={errors.reviewCount ? `${uid}-reviews-err` : undefined}
              disabled={isLoading}
            />
            {errors.reviewCount && <p id={`${uid}-reviews-err`} className={errCls} role="alert">{errors.reviewCount}</p>}
          </div>
        </div>

        {/* Submit */}
        <Button
          type="submit"
          disabled={isLoading}
          size="lg"
          className="w-full rounded-xl bg-[hsl(var(--primary))] font-['Lexend'] font-semibold hover:bg-[hsl(var(--secondary))]"
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" />
              Đang phân tích lại...
            </span>
          ) : (
            "Phân tích lại với thông tin này"
          )}
        </Button>
      </form>
    </div>
  );
}
