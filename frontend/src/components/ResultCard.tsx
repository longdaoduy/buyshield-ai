"use client";

/**
 * ResultCard — hiển thị kết quả phân tích từ AI
 *
 * TODO (Người 1 — Task 5):
 *  - Thêm animation khi score meter fill dần
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FacebookFallbackForm } from "@/components/FacebookFallbackForm";
import type { AnalyzeResponse, RiskLevel, FacebookContext } from "@/lib/api";

const RISK_CONFIG: Record<
  RiskLevel,
  { label: string; color: string; meterColor: string; icon: string }
> = {
  safe: {
    label: "An toàn",
    color: "text-green-700 bg-green-50 border-green-200",
    meterColor: "bg-green-500",
    icon: "✅",
  },
  warning: {
    label: "Cẩn thận",
    color: "text-yellow-700 bg-yellow-50 border-yellow-200",
    meterColor: "bg-yellow-500",
    icon: "⚠️",
  },
  danger: {
    label: "Nguy hiểm",
    color: "text-red-700 bg-red-50 border-red-200",
    meterColor: "bg-red-500",
    icon: "🚨",
  },
};

interface ResultCardProps {
  data: AnalyzeResponse;
  /** Gọi khi user submit FacebookFallbackForm để phân tích lại */
  onReanalyze?: (ctx: FacebookContext) => void;
  isReanalyzing?: boolean;
}

export function ResultCard({ data, onReanalyze, isReanalyzing = false }: ResultCardProps) {
  const { result } = data;
  const config = RISK_CONFIG[result.risk_level];

  /** Hiện fallback form khi: Facebook + scrape thất bại + có callback */
  const showFallbackForm =
    onReanalyze &&
    result.shop_profile?.platform === "facebook" &&
    result.shop_profile?.scrape_failed === true;

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Score meter */}
      <Card className={`border-2 ${config.color}`}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              {config.icon} {config.label}
            </CardTitle>
            <span className="text-3xl font-bold">{result.score}</span>
          </div>
          <p className="text-xs text-muted-foreground">Điểm uy tín (100 = rất an toàn)</p>
        </CardHeader>
        <CardContent className="pb-4">
          {/* Thanh điểm */}
          <div className="h-3 w-full rounded-full bg-gray-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-700 ${config.meterColor}`}
              style={{ width: `${result.score}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Khuyến nghị */}
      <Card>
        <CardContent className="pt-4">
          <p className="font-semibold text-sm mb-1">Khuyến nghị</p>
          <p className="text-sm">{result.recommendation}</p>
        </CardContent>
      </Card>

      {/* Giải thích AI */}
      <Card>
        <CardContent className="pt-4">
          <p className="font-semibold text-sm mb-2">Phân tích chi tiết</p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {result.explanation}
          </p>
        </CardContent>
      </Card>

      {/* Red flags */}
      {result.red_flags.length > 0 && (
        <Card>
          <CardContent className="pt-4">
            <p className="font-semibold text-sm mb-3">
              Dấu hiệu nguy hiểm phát hiện ({result.red_flags.length})
            </p>
            <div className="flex flex-col gap-2">
              {result.red_flags.map((flag, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2"
                >
                  <span className="mt-0.5 shrink-0">⚠️</span>
                  <span>{flag}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Thông tin shop (nếu scrape thành công) */}
      {result.shop_profile && !result.shop_profile.scrape_failed && (
        <Card>
          <CardContent className="pt-4">
            <p className="font-semibold text-sm mb-3">Thông tin shop</p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {result.shop_profile.shop_name && (
                <div>
                  <span className="text-muted-foreground">Tên shop:</span>{" "}
                  <span className="font-medium">{result.shop_profile.shop_name}</span>
                </div>
              )}
              {result.shop_profile.created_days_ago !== undefined && (
                <div>
                  <span className="text-muted-foreground">Tuổi shop:</span>{" "}
                  <span className="font-medium">
                    {result.shop_profile.created_days_ago} ngày
                  </span>
                </div>
              )}
              {result.shop_profile.rating !== undefined && (
                <div>
                  <span className="text-muted-foreground">Rating:</span>{" "}
                  <span className="font-medium">
                    {result.shop_profile.rating}/5 ({result.shop_profile.rating_count || 0} đánh giá)
                  </span>
                </div>
              )}
              {result.shop_profile.response_rate !== undefined && (
                <div>
                  <span className="text-muted-foreground">Phản hồi:</span>{" "}
                  <span className="font-medium">{result.shop_profile.response_rate}%</span>
                </div>
              )}
              {result.shop_profile.total_sold !== undefined && (
                <div>
                  <span className="text-muted-foreground">Đã bán:</span>{" "}
                  <span className="font-medium">{result.shop_profile.total_sold?.toLocaleString()}</span>
                </div>
              )}
              {result.shop_profile.is_verified !== undefined && (
                <div>
                  <span className="text-muted-foreground">Xác thực:</span>{" "}
                  <span className="font-medium">
                    {result.shop_profile.is_verified ? "✅ Có" : "❌ Không"}
                  </span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Facebook fallback: hiện khi scrape thất bại */}
      {showFallbackForm && (
        <FacebookFallbackForm
          onSubmit={onReanalyze!}
          isLoading={isReanalyzing}
        />
      )}
    </div>
  );
}
