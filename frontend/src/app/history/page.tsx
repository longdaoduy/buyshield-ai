"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getHistory, type HistoryItem, type RiskLevel, type InputType, INPUT_TYPE_LABELS } from "@/lib/api";

// ─── risk config ────────────────────────────────────────────────────────────

const RISK_CONFIG: Record<
  RiskLevel,
  { label: string; dot: string; badge: string; bar: string }
> = {
  safe: {
    label: "An toàn",
    dot: "bg-green-500",
    badge: "bg-green-50 text-green-700 border-green-200",
    bar: "bg-green-500",
  },
  warning: {
    label: "Cẩn thận",
    dot: "bg-yellow-500",
    badge: "bg-yellow-50 text-yellow-700 border-yellow-200",
    bar: "bg-yellow-500",
  },
  danger: {
    label: "Nguy hiểm",
    dot: "bg-red-500",
    badge: "bg-red-50 text-red-700 border-red-200",
    bar: "bg-red-500",
  },
};

const INPUT_TYPE_ICON: Record<InputType, string> = {
  link_shopee: "🛍️",
  link_tiktok: "🎵",
  link_facebook: "📘",
  chat_text: "💬",
  unknown: "🔗",
};

// ─── helpers ────────────────────────────────────────────────────────────────

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ─── skeleton ────────────────────────────────────────────────────────────────

function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-border bg-card px-5 py-4 animate-pulse">
      <div className="h-9 w-9 rounded-full bg-muted shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-3.5 w-2/5 rounded bg-muted" />
        <div className="h-3 w-3/5 rounded bg-muted" />
      </div>
      <div className="h-6 w-20 rounded-full bg-muted shrink-0" />
      <div className="h-3 w-24 rounded bg-muted shrink-0 hidden sm:block" />
    </div>
  );
}

// ─── empty state ─────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-4 py-20 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-3xl">
        🕵️
      </div>
      <div>
        <p className="font-semibold text-foreground">Chưa có lịch sử phân tích</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Dán link sản phẩm hoặc đoạn chat để bắt đầu kiểm tra.
        </p>
      </div>
      <Link
        href="/"
        className="mt-2 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        Kiểm tra ngay
      </Link>
    </div>
  );
}

// ─── history row ─────────────────────────────────────────────────────────────

function HistoryRow({ item, index }: { item: HistoryItem; index: number }) {
  const risk = RISK_CONFIG[item.risk_level];
  const icon = INPUT_TYPE_ICON[item.input_type];
  const typeLabel = INPUT_TYPE_LABELS[item.input_type];

  return (
    <div
      className="group flex items-center gap-4 rounded-xl border border-border bg-card px-5 py-4 transition-shadow hover:shadow-md animate-in fade-in slide-in-from-bottom-4 duration-300"
      style={{ animationDelay: `${index * 60}ms`, animationFillMode: "both" }}
      aria-label={`Phân tích ${typeLabel} — điểm ${item.score}, ${risk.label}`}
    >
      {/* platform icon + risk dot */}
      <div className="relative shrink-0">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-xl select-none">
          {icon}
        </div>
        <span
          className={`absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-card ${risk.dot}`}
          aria-hidden="true"
        />
      </div>

      {/* main content */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">
          {item.recommendation}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{typeLabel}</p>
      </div>

      {/* score + risk badge */}
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${risk.badge}`}
        >
          {risk.label}
        </span>
        {/* mini score bar */}
        <div className="flex items-center gap-1.5">
          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full transition-all duration-700 ${risk.bar}`}
              style={{ width: `${item.score}%` }}
            />
          </div>
          <span className="w-6 text-right text-xs tabular-nums text-muted-foreground">
            {item.score}
          </span>
        </div>
      </div>

      {/* timestamp — hidden on mobile */}
      <time
        dateTime={item.created_at}
        className="hidden shrink-0 text-xs text-muted-foreground sm:block"
        title={formatDate(item.created_at)}
      >
        {formatDate(item.created_at)}
      </time>
    </div>
  );
}

// ─── stats bar ───────────────────────────────────────────────────────────────

function StatsBar({ items }: { items: HistoryItem[] }) {
  const safe = items.filter((i) => i.risk_level === "safe").length;
  const warning = items.filter((i) => i.risk_level === "warning").length;
  const danger = items.filter((i) => i.risk_level === "danger").length;
  const avg =
    items.length > 0
      ? Math.round(items.reduce((s, i) => s + i.score, 0) / items.length)
      : 0;

  const stats = [
    { label: "Tổng phân tích", value: items.length, color: "text-foreground" },
    { label: "An toàn", value: safe, color: "text-green-600" },
    { label: "Cẩn thận", value: warning, color: "text-yellow-600" },
    { label: "Nguy hiểm", value: danger, color: "text-red-600" },
    { label: "Điểm TB", value: avg, color: "text-blue-600" },
  ];

  return (
    <div className="grid grid-cols-5 divide-x divide-border rounded-xl border border-border bg-card">
      {stats.map((s) => (
        <div key={s.label} className="flex flex-col items-center gap-0.5 py-3 px-2">
          <span className={`text-xl font-bold tabular-nums ${s.color}`}>
            {s.value}
          </span>
          <span className="text-center text-[10px] text-muted-foreground leading-tight hidden sm:block">
            {s.label}
          </span>
          <span className="text-[10px] text-muted-foreground sm:hidden">
            {s.label.split(" ")[0]}
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── page ─────────────────────────────────────────────────────────────────────

export default function HistoryPage() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getHistory(20)
      .then(setItems)
      .catch(() => setError("Không thể tải lịch sử. Kiểm tra kết nối backend."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="mx-auto max-w-2xl px-4 py-10">

        {/* header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <div className="mb-1 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700 border border-blue-100">
              🕐 Lịch sử phân tích
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Lịch sử kiểm tra
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              20 phân tích gần nhất
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span aria-hidden="true">←</span>
            Kiểm tra mới
          </Link>
        </div>

        {/* stats */}
        {!loading && !error && items.length > 0 && (
          <div className="mb-6 animate-in fade-in duration-500">
            <StatsBar items={items} />
          </div>
        )}

        {/* loading skeletons */}
        {loading && (
          <div className="space-y-3" aria-busy="true" aria-label="Đang tải lịch sử...">
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonRow key={i} />
            ))}
          </div>
        )}

        {/* error */}
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 animate-in fade-in duration-300"
          >
            ❌ {error}
          </div>
        )}

        {/* empty */}
        {!loading && !error && items.length === 0 && <EmptyState />}

        {/* list */}
        {!loading && !error && items.length > 0 && (
          <div className="space-y-3">
            {items.map((item, i) => (
              <HistoryRow key={item.id} item={item} index={i} />
            ))}
          </div>
        )}

        {/* footer note */}
        {!loading && !error && items.length > 0 && (
          <p className="mt-8 text-center text-xs text-muted-foreground">
            Dữ liệu được lưu trên Supabase · Hiển thị {items.length} phân tích
          </p>
        )}
      </div>
    </main>
  );
}
