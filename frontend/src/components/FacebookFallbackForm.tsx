"use client";

/**
 * FacebookFallbackForm
 *
 * Hiển thị khi backend không scrape được shop Facebook (scrape_failed=true).
 * User tự điền thêm thông tin → submit lại cùng original input để AI phân tích
 * chính xác hơn.
 */

import { useState, useId } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { FacebookContext } from "@/lib/api";

interface FacebookFallbackFormProps {
  /** Gọi khi user submit form với context bổ sung */
  onSubmit: (ctx: FacebookContext) => void;
  isLoading: boolean;
}

/** Validate số nguyên dương hoặc rỗng */
function parsePositiveInt(val: string): number | undefined {
  const n = parseInt(val.replace(/[^0-9]/g, ""), 10);
  return isNaN(n) || n < 0 ? undefined : n;
}

export function FacebookFallbackForm({
  onSubmit,
  isLoading,
}: FacebookFallbackFormProps) {
  const uid = useId();

  const [shopName, setShopName] = useState("");
  const [followers, setFollowers] = useState("");
  const [daysOld, setDaysOld] = useState("");
  const [hasReviews, setHasReviews] = useState<"yes" | "no" | "">("");

  // Lỗi inline
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!shopName.trim()) {
      newErrors.shopName = "Vui lòng nhập tên shop hoặc fanpage.";
    }
    if (followers !== "" && parsePositiveInt(followers) === undefined) {
      newErrors.followers = "Số lượt theo dõi phải là số nguyên dương.";
    }
    if (daysOld !== "" && parsePositiveInt(daysOld) === undefined) {
      newErrors.daysOld = "Số ngày phải là số nguyên dương.";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || isLoading) return;

    onSubmit({
      shop_name: shopName.trim(),
      follower_count: parsePositiveInt(followers),
      created_days_ago: parsePositiveInt(daysOld),
      has_reviews: hasReviews === "yes" ? true : hasReviews === "no" ? false : undefined,
    });
  };

  const inputBase =
    "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";
  const errorInput = "border-destructive focus-visible:ring-destructive/30";
  const labelBase = "block text-sm font-medium text-foreground mb-1";
  const errorMsg = "mt-1 text-xs text-destructive";

  return (
    <Card className="border-2 border-blue-200 bg-blue-50/50 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2 text-blue-800">
          {/* Facebook icon — SVG để không dùng emoji như icon hệ thống */}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="currentColor"
            className="h-4 w-4 text-blue-600 shrink-0"
          >
            <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
          </svg>
          Không thể tự động lấy dữ liệu Facebook
        </CardTitle>
        <p className="text-xs text-blue-700 leading-relaxed mt-0.5">
          Facebook hạn chế truy cập tự động. Thêm thông tin shop bên dưới để AI
          phân tích chính xác hơn — hoặc bỏ qua nếu không có.
        </p>
      </CardHeader>

      <CardContent>
        {/* Error summary — xuất hiện khi có lỗi, focus bằng ref cho a11y */}
        {Object.keys(errors).length > 0 && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive"
          >
            <p className="font-semibold mb-1">Vui lòng kiểm tra lại:</p>
            <ul className="list-disc pl-4 space-y-0.5">
              {Object.values(errors).map((msg, i) => (
                <li key={i}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Tên shop */}
          <div>
            <label htmlFor={`${uid}-name`} className={labelBase}>
              Tên shop / Fanpage
              <span className="ml-1 text-destructive" aria-label="bắt buộc">*</span>
            </label>
            <input
              id={`${uid}-name`}
              type="text"
              value={shopName}
              onChange={(e) => {
                setShopName(e.target.value);
                if (errors.shopName) setErrors((p) => ({ ...p, shopName: "" }));
              }}
              onBlur={() => {
                if (!shopName.trim())
                  setErrors((p) => ({ ...p, shopName: "Vui lòng nhập tên shop hoặc fanpage." }));
              }}
              placeholder="VD: Shop Thời Trang ABC"
              className={`${inputBase} ${errors.shopName ? errorInput : ""}`}
              aria-invalid={!!errors.shopName}
              aria-describedby={errors.shopName ? `${uid}-name-err` : undefined}
              disabled={isLoading}
              autoComplete="off"
            />
            {errors.shopName && (
              <p id={`${uid}-name-err`} className={errorMsg} role="alert">
                {errors.shopName}
              </p>
            )}
          </div>

          {/* Row: Followers + Ngày tạo */}
          <div className="grid grid-cols-2 gap-3">
            {/* Số followers */}
            <div>
              <label htmlFor={`${uid}-followers`} className={labelBase}>
                Lượt theo dõi
                <span className="ml-1 text-muted-foreground font-normal">(tuỳ chọn)</span>
              </label>
              <input
                id={`${uid}-followers`}
                type="text"
                inputMode="numeric"
                value={followers}
                onChange={(e) => {
                  setFollowers(e.target.value);
                  if (errors.followers) setErrors((p) => ({ ...p, followers: "" }));
                }}
                onBlur={() => {
                  if (followers !== "" && parsePositiveInt(followers) === undefined)
                    setErrors((p) => ({ ...p, followers: "Phải là số nguyên dương." }));
                }}
                placeholder="VD: 1200"
                className={`${inputBase} ${errors.followers ? errorInput : ""}`}
                aria-invalid={!!errors.followers}
                aria-describedby={errors.followers ? `${uid}-followers-err` : undefined}
                disabled={isLoading}
              />
              {errors.followers && (
                <p id={`${uid}-followers-err`} className={errorMsg} role="alert">
                  {errors.followers}
                </p>
              )}
            </div>

            {/* Ngày tạo shop */}
            <div>
              <label htmlFor={`${uid}-days`} className={labelBase}>
                Lập shop cách đây
                <span className="ml-1 text-muted-foreground font-normal">(tuỳ chọn)</span>
              </label>
              <div className="relative">
                <input
                  id={`${uid}-days`}
                  type="text"
                  inputMode="numeric"
                  value={daysOld}
                  onChange={(e) => {
                    setDaysOld(e.target.value);
                    if (errors.daysOld) setErrors((p) => ({ ...p, daysOld: "" }));
                  }}
                  onBlur={() => {
                    if (daysOld !== "" && parsePositiveInt(daysOld) === undefined)
                      setErrors((p) => ({ ...p, daysOld: "Phải là số nguyên dương." }));
                  }}
                  placeholder="VD: 30"
                  className={`${inputBase} pr-10 ${errors.daysOld ? errorInput : ""}`}
                  aria-invalid={!!errors.daysOld}
                  aria-describedby={errors.daysOld ? `${uid}-days-err` : undefined}
                  disabled={isLoading}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  ngày
                </span>
              </div>
              {errors.daysOld && (
                <p id={`${uid}-days-err`} className={errorMsg} role="alert">
                  {errors.daysOld}
                </p>
              )}
            </div>
          </div>

          {/* Có đánh giá không */}
          <div>
            <p className={`${labelBase} mb-2`} id={`${uid}-reviews-label`}>
              Shop có đánh giá / review không?
              <span className="ml-1 text-muted-foreground font-normal">(tuỳ chọn)</span>
            </p>
            <div
              className="flex gap-3"
              role="radiogroup"
              aria-labelledby={`${uid}-reviews-label`}
            >
              {(["yes", "no", ""] as const).map((val) => {
                const label = val === "yes" ? "Có" : val === "no" ? "Không" : "Không rõ";
                const id = `${uid}-reviews-${val || "unknown"}`;
                return (
                  <label
                    key={val}
                    htmlFor={id}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors select-none ${
                      hasReviews === val
                        ? "border-blue-400 bg-blue-50 text-blue-800"
                        : "border-border hover:bg-muted"
                    } ${isLoading ? "pointer-events-none opacity-50" : ""}`}
                  >
                    <input
                      id={id}
                      type="radio"
                      name={`${uid}-reviews`}
                      value={val}
                      checked={hasReviews === val}
                      onChange={() => setHasReviews(val)}
                      className="sr-only"
                      disabled={isLoading}
                    />
                    {label}
                  </label>
                );
              })}
            </div>
          </div>

          {/* Submit */}
          <Button
            type="submit"
            disabled={isLoading}
            size="lg"
            className="w-full"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Đang phân tích lại...
              </span>
            ) : (
              "Phân tích lại với thông tin này"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
