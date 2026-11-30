/**
 * API client — gọi backend FastAPI
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export type RiskLevel = "safe" | "warning" | "danger";

export type InputType =
  | "link_shopee"
  | "link_tiktok"
  | "link_facebook"
  | "chat_text"
  | "unknown";

export interface ShopProfile {
  platform: string;
  shop_name?: string;
  shop_url?: string;
  created_days_ago?: number;
  rating?: number;
  rating_count?: number;
  response_rate?: number;
  response_time_minutes?: number;
  total_sold?: number;
  follower_count?: number;
  is_verified?: boolean;
  item_count?: number;
  scrape_failed: boolean;
}

export interface AnalysisResult {
  score: number;
  risk_level: RiskLevel;
  red_flags: string[];
  explanation: string;
  recommendation: string;
  shop_profile?: ShopProfile;
}

export interface AnalyzeResponse {
  input_type: InputType;
  result: AnalysisResult;
  analysis_id?: string;
}

export interface HistoryItem {
  id: string;
  input_type: InputType;
  score: number;
  risk_level: RiskLevel;
  recommendation: string;
  created_at: string;
}

/** Phân tích link hoặc đoạn chat */
export async function analyze(input: string): Promise<AnalyzeResponse> {
  const res = await fetch(`${API_URL}/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ input }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Phân tích thất bại, vui lòng thử lại");
  }

  return res.json();
}

/** Kiểm tra kết nối backend */
export async function ping(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/ping`, { cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}

/** Lấy lịch sử phân tích */
export async function getHistory(limit = 10): Promise<HistoryItem[]> {
  const res = await fetch(`${API_URL}/history?limit=${limit}`, {
    cache: "no-store",
  });
  if (!res.ok) return [];
  return res.json();
}

/** Detect loại input ở client-side (để hiển thị badge real-time) */
export function detectInputType(text: string): InputType {
  const t = text.trim();
  if (/shopee\.vn/i.test(t)) return "link_shopee";
  if (/tiktok\.com/i.test(t)) return "link_tiktok";
  if (/facebook\.com|fb\.com/i.test(t)) return "link_facebook";
  if (t.startsWith("http://") || t.startsWith("https://")) return "unknown";
  return "chat_text";
}

/** Label tiếng Việt cho input type */
export const INPUT_TYPE_LABELS: Record<InputType, string> = {
  link_shopee: "Link Shopee",
  link_tiktok: "Link TikTok Shop",
  link_facebook: "Link Facebook",
  chat_text: "Đoạn chat",
  unknown: "Link không xác định",
};
