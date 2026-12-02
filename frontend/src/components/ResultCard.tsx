"use client";

/**
 * ResultCard — hiển thị kết quả phân tích từ AI
 * Design: Trust Navy + Swiss Minimal, SVG gauge, stagger animation
 */

import { useEffect, useState } from "react";
import { FacebookFallbackForm } from "@/components/FacebookFallbackForm";
import type { AnalyzeResponse, RiskLevel, FacebookContext, Severity } from "@/lib/api";

// ── Risk config ─────────────────────────────────────────────────────────────

const RISK: Record<RiskLevel, {
  label: string;
  labelColor: string;
  borderColor: string;
  bgColor: string;
  arcColor: string;
  iconPath: string;
}> = {
  safe: {
    label: "An toàn",
    labelColor: "text-green-700",
    borderColor: "border-green-200",
    bgColor: "bg-green-50",
    arcColor: "#16A34A",
    iconPath: "M9 12l2 2 4-4m-5 9A9 9 0 1112 3a9 9 0 010 18z",
  },
  warning: {
    label: "Cẩn thận",
    labelColor: "text-yellow-700",
    borderColor: "border-yellow-200",
    bgColor: "bg-yellow-50",
    arcColor: "#CA8A04",
    iconPath: "M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z",
  },
  danger: {
    label: "Nguy hiểm",
    labelColor: "text-red-700",
    borderColor: "border-red-200",
    bgColor: "bg-red-50",
    arcColor: "#DC2626",
    iconPath: "M12 9v4m0 4h.01M12 3C6.48 3 2 7.48 2 12s4.48 9 10 9 10-4.48 10-9S17.52 3 12 3z",
  },
};

const SEVERITY_CONFIG: Record<Severity, { label: string; className: string }> = {
  THAP: { label: "Thấp", className: "bg-yellow-50 text-yellow-700 border-yellow-200" },
  TRUNG_BINH: { label: "Trung bình", className: "bg-orange-50 text-orange-700 border-orange-200" },
  CAO: { label: "Cao", className: "bg-red-50 text-red-700 border-red-200" },
};

// ── SVG Gauge ───────────────────────────────────────────────────────────────

const CIRC = Math.PI * 52;

function ScoreGauge({ score, arcColor, label }: { score: number; arcColor: string; label: string }) {
  const [animated, setAnimated] = useState(false);
  const offset = animated ? CIRC * (1 - score / 100) : CIRC;

  useEffect(() => {
    const raf = requestAnimationFrame(() => setAnimated(true));
    return () => cancelAnimationFrame(raf);
  }, [score]);

  return (
    <div className="flex flex-col items-center gap-1" role="img" aria-label={`Điểm uy tín: ${score}/100 — ${label}`}>
      <svg viewBox="0 0 120 70" className="w-36" aria-hidden="true">
        <path d="M10,60 A52,52 0 0,1 110,60" fill="none" stroke="hsl(var(--border))" strokeWidth="10" strokeLinecap="round" />
        <path
          d="M10,60 A52,52 0 0,1 110,60"
          fill="none"
          stroke={arcColor}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${CIRC} ${CIRC}`}
          strokeDashoffset={offset}
          className="gauge-arc"
        />
        <text x="60" y="58" textAnchor="middle" dominantBaseline="middle" fontSize="22" fontWeight="700" fontFamily="Lexend, sans-serif" fill="hsl(var(--foreground))">
          {score}
        </text>
      </svg>
      <p className="text-[11px] text-[hsl(var(--muted-foreground))]">điểm uy tín · 100 = rất an toàn</p>
    </div>
  );
}

// ── Section wrapper ──────────────────────────────────────────────────────────

function Section({ title, icon, children, className = "" }: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl border border-[hsl(var(--border))] bg-white p-5 shadow-sm ${className}`}>
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center text-[hsl(var(--muted-foreground))]">{icon}</span>
        <p className="text-sm font-semibold font-['Lexend'] text-[hsl(var(--foreground))]">{title}</p>
      </div>
      {children}
    </div>
  );
}

// ── Icons ────────────────────────────────────────────────────────────────────

const IconInfo = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
    <circle cx="12" cy="12" r="9" /><path d="M12 16v-4m0-4h.01" strokeLinecap="round" />
  </svg>
);
const IconShop = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
    <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" strokeLinejoin="round" />
    <path d="M9 22V12h6v10" strokeLinejoin="round" />
  </svg>
);
const IconShield = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" strokeLinejoin="round" />
  </svg>
);
const IconBrain = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
    <path d="M9.5 2a4.5 4.5 0 000 9M14.5 2a4.5 4.5 0 010 9M5 11a4 4 0 004 4M19 11a4 4 0 01-4 4M9 15v5M15 15v5M9 20h6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const IconCheck = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
    <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const IconX = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
    <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// ── Props ────────────────────────────────────────────────────────────────────

interface ResultCardProps {
  data: AnalyzeResponse;
  onReanalyze?: (ctx: FacebookContext) => void;
  isReanalyzing?: boolean;
}

// ── Component ────────────────────────────────────────────────────────────────

export function ResultCard({ data, onReanalyze, isReanalyzing = false }: ResultCardProps) {
  const { result } = data;
  const risk = RISK[result.risk_level];
  const d = result.detailed;

  const showFallbackForm =
    onReanalyze &&
    result.shop_profile?.platform === "facebook" &&
    result.shop_profile?.scrape_failed === true;

  return (
    <div className="space-y-4 stagger">

      {/* ── Score hero card ──────────────────────────────── */}
      <div className={`rounded-2xl border-2 ${risk.borderColor} ${risk.bgColor} p-5 shadow-sm`}>
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:justify-between">
          <ScoreGauge score={result.score} arcColor={risk.arcColor} label={risk.label} />
          <div className="flex-1 text-center sm:text-left">
            <div className={`mb-2 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${risk.borderColor} ${risk.labelColor}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5" aria-hidden="true">
                <path d={risk.iconPath} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {risk.label}
            </div>
            <p className="text-sm leading-relaxed text-[hsl(var(--foreground))] font-medium">
              {result.recommendation}
            </p>
          </div>
        </div>
      </div>

      {/* ── Phân tích chi tiết (khung cấu trúc) ─────────── */}
      {d ? (
        <>
          {/* Tổng quan */}
          <Section title="Tổng quan phân tích" icon={<IconInfo />}>
            {/* Loại hình nghi ngờ */}
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-[hsl(var(--muted-foreground))] uppercase tracking-wide">Loại hình:</span>
              <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${risk.borderColor} ${risk.labelColor}`}>
                {d.loai_hinh_nghi_ngo}
              </span>
            </div>
            {/* Tóm tắt */}
            <p className="text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">{d.tom_tat}</p>
          </Section>

          {/* Dấu hiệu nguy hiểm có bằng chứng */}
          {d.dau_hieu.length > 0 && (
            <Section title={`Dấu hiệu nguy hiểm (${d.dau_hieu.length})`} icon={<IconShield />}>
              <div className="space-y-3">
                {d.dau_hieu.map((item, i) => {
                  const sev = SEVERITY_CONFIG[item.muc_do_nghiem_trong];
                  return (
                    <div key={i} className="rounded-xl border border-[hsl(var(--border))] p-3.5">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[hsl(var(--foreground))]">{item.tieu_chi}</p>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${sev.className}`}>
                          {sev.label}
                        </span>
                      </div>
                      {/* Bằng chứng */}
                      <p className="mb-1.5 rounded-lg bg-[hsl(var(--muted))] px-3 py-2 font-mono text-xs text-[hsl(var(--foreground))] leading-relaxed">
                        {item.bang_chung}
                      </p>
                      {/* Giải thích */}
                      <p className="text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">{item.giai_thich}</p>
                    </div>
                  );
                })}
              </div>
            </Section>
          )}

          {/* Chiến thuật tâm lý */}
          {d.tam_ly_thao_tung.length > 0 && (
            <Section title="Chiến thuật tâm lý bị dùng" icon={<IconBrain />}>
              <ul className="space-y-1.5">
                {d.tam_ly_thao_tung.map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-[hsl(var(--muted-foreground))]">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-400" />
                    {item}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {/* Hành động khuyến nghị */}
          <Section title="Hành động khuyến nghị" icon={<IconShield />}>
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Nên làm */}
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-green-700">Nên làm</p>
                <ul className="space-y-1.5">
                  {d.nen_lam.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-[hsl(var(--foreground))]">
                      <span className="mt-0.5 text-green-600"><IconCheck /></span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              {/* Tuyệt đối tránh */}
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-red-700">Tuyệt đối tránh</p>
                <ul className="space-y-1.5">
                  {d.tuyet_doi_tranh.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-[hsl(var(--foreground))]">
                      <span className="mt-0.5 text-red-500"><IconX /></span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Section>
        </>
      ) : (
        /* Fallback khi không có detailed (e.g. API lỗi) */
        <Section title="Phân tích chi tiết" icon={<IconInfo />}>
          <p className="text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">{result.explanation}</p>
          {result.red_flags.length > 0 && (
            <ul className="mt-3 space-y-2" role="list">
              {result.red_flags.map((flag, i) => (
                <li key={i} className="flex items-start gap-2.5 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-800">
                  <svg viewBox="0 0 24 24" fill="currentColor" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" fillOpacity="0.2" />
                    <path d="M12 8v4m0 4h.01" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" fill="none" />
                  </svg>
                  {flag}
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {/* ── Shop profile ─────────────────────────────────── */}
      {result.shop_profile && !result.shop_profile.scrape_failed && (
        <Section title="Thông tin shop" icon={<IconShop />}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
            {[
              { label: "Tên shop", value: result.shop_profile.shop_name },
              { label: "Tuổi shop", value: result.shop_profile.created_days_ago !== undefined ? `${result.shop_profile.created_days_ago} ngày` : undefined },
              { label: "Rating", value: result.shop_profile.rating !== undefined ? `${result.shop_profile.rating}/5 (${result.shop_profile.rating_count ?? 0} đánh giá)` : undefined },
              { label: "Phản hồi", value: result.shop_profile.response_rate !== undefined ? `${result.shop_profile.response_rate}%` : undefined },
              { label: "Đã bán", value: result.shop_profile.total_sold !== undefined ? result.shop_profile.total_sold.toLocaleString("vi-VN") : undefined },
              { label: "Xác thực", value: result.shop_profile.is_verified !== undefined ? (result.shop_profile.is_verified ? "Đã xác thực" : "Chưa xác thực") : undefined },
            ]
              .filter((d) => d.value !== undefined)
              .map(({ label, value }) => (
                <div key={label}>
                  <dt className="text-[11px] uppercase tracking-wide text-[hsl(var(--muted-foreground))]">{label}</dt>
                  <dd className="mt-0.5 font-medium text-[hsl(var(--foreground))]">{value}</dd>
                </div>
              ))}
          </dl>
        </Section>
      )}

      {/* ── Facebook fallback ────────────────────────────── */}
      {showFallbackForm && (
        <FacebookFallbackForm onSubmit={onReanalyze!} isLoading={isReanalyzing} />
      )}
    </div>
  );
}
