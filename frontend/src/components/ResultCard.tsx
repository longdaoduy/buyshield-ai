"use client";

/**
 * ResultCard — hiển thị kết quả phân tích từ AI
 * Design: Trust Navy + Swiss Minimal, SVG gauge, stagger animation
 */

import { useEffect, useRef, useState } from "react";
import { FacebookFallbackForm } from "@/components/FacebookFallbackForm";
import type { AnalyzeResponse, RiskLevel, FacebookContext } from "@/lib/api";

// ── Risk config ─────────────────────────────────────────────────────────────

const RISK: Record<RiskLevel, {
  label: string;
  labelColor: string;
  borderColor: string;
  bgColor: string;
  arcColor: string;
  iconPath: string; // SVG path data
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

// ── SVG Gauge ───────────────────────────────────────────────────────────────

/**
 * Semi-circle gauge.
 * r=52, circumference of semi-arc = π*r ≈ 163.4
 * strokeDasharray = "163.4 163.4"
 * strokeDashoffset = 163.4 * (1 - score/100)
 */
const CIRC = Math.PI * 52; // ≈ 163.4

function ScoreGauge({ score, arcColor, label }: { score: number; arcColor: string; label: string }) {
  const [animated, setAnimated] = useState(false);
  const offset = animated ? CIRC * (1 - score / 100) : CIRC;

  useEffect(() => {
    // Trigger after first paint
    const raf = requestAnimationFrame(() => setAnimated(true));
    return () => cancelAnimationFrame(raf);
  }, [score]);

  return (
    <div className="flex flex-col items-center gap-1" role="img" aria-label={`Điểm uy tín: ${score}/100 — ${label}`}>
      <svg viewBox="0 0 120 70" className="w-36" aria-hidden="true">
        {/* Track */}
        <path
          d="M10,60 A52,52 0 0,1 110,60"
          fill="none"
          stroke="rgb(var(--border))"
          strokeWidth="10"
          strokeLinecap="round"
        />
        {/* Arc */}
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
        {/* Score number */}
        <text
          x="60"
          y="58"
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize="22"
          fontWeight="700"
          fontFamily="Lexend, sans-serif"
          fill="rgb(var(--foreground))"
        >
          {score}
        </text>
      </svg>
      <p className="text-[11px] text-[rgb(var(--muted-foreground))]">
        điểm uy tín · 100 = rất an toàn
      </p>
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
    <div className={`rounded-2xl border border-[rgb(var(--border))] bg-white p-5 shadow-sm ${className}`}>
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center text-[rgb(var(--muted-foreground))]">
          {icon}
        </span>
        <p className="text-sm font-semibold font-['Lexend'] text-[rgb(var(--foreground))]">{title}</p>
      </div>
      {children}
    </div>
  );
}

// ── Icons (Lucide-compatible inline SVG) ─────────────────────────────────────

const IconCheck = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
    <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const IconAlert = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
    <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" strokeLinejoin="round" />
    <path d="M12 9v4m0 4h.01" strokeLinecap="round" />
  </svg>
);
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

  const showFallbackForm =
    onReanalyze &&
    result.shop_profile?.platform === "facebook" &&
    result.shop_profile?.scrape_failed === true;

  return (
    <div className="space-y-4 stagger">

      {/* ── Score hero card ──────────────────────────────── */}
      <div className={`rounded-2xl border-2 ${risk.borderColor} ${risk.bgColor} p-5 shadow-sm`}>
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Gauge */}
          <ScoreGauge
            score={result.score}
            arcColor={risk.arcColor}
            label={risk.label}
          />

          {/* Label + verdict */}
          <div className="flex-1 text-center sm:text-left">
            {/* Risk badge */}
            <div className={`mb-2 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${risk.borderColor} ${risk.labelColor}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5" aria-hidden="true">
                <path d={risk.iconPath} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {risk.label}
            </div>
            <p className="text-sm leading-relaxed text-[rgb(var(--foreground))] font-medium">
              {result.recommendation}
            </p>
          </div>
        </div>
      </div>

      {/* ── AI Explanation ───────────────────────────────── */}
      <Section title="Phân tích chi tiết" icon={<IconInfo />}>
        <p className="text-sm leading-relaxed text-[rgb(var(--muted-foreground))]">
          {result.explanation}
        </p>
      </Section>

      {/* ── Red flags ────────────────────────────────────── */}
      {result.red_flags.length > 0 && (
        <Section
          title={`Dấu hiệu nguy hiểm (${result.red_flags.length})`}
          icon={<IconAlert />}
        >
          <ul className="space-y-2" role="list">
            {result.red_flags.map((flag, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-800"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" fillOpacity="0.2" />
                  <path d="M12 8v4m0 4h.01" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" fill="none" />
                </svg>
                {flag}
              </li>
            ))}
          </ul>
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
                  <dt className="text-[11px] uppercase tracking-wide text-[rgb(var(--muted-foreground))]">{label}</dt>
                  <dd className="mt-0.5 font-medium text-[rgb(var(--foreground))]">{value}</dd>
                </div>
              ))}
          </dl>
        </Section>
      )}

      {/* ── Facebook fallback ────────────────────────────── */}
      {showFallbackForm && (
        <FacebookFallbackForm
          onSubmit={onReanalyze!}
          isLoading={isReanalyzing}
        />
      )}
    </div>
  );
}
