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
  description?: string;
  scrape_failed: boolean;
}

export type Severity = "THAP" | "TRUNG_BINH" | "CAO";

export interface RedFlagDetail {
  tieu_chi: string;
  muc_do_nghiem_trong: Severity;
  bang_chung: string;
  giai_thich: string;
}

export interface DetailedAnalysis {
  loai_du_lieu: string;
  loai_hinh_nghi_ngo: string;
  tom_tat: string;
  dau_hieu: RedFlagDetail[];
  tam_ly_thao_tung: string[];
  nen_lam: string[];
  tuyet_doi_tranh: string[];
}

export interface AnalysisResult {
  score: number;
  risk_level: RiskLevel;
  red_flags: string[];
  explanation: string;
  recommendation: string;
  shop_profile?: ShopProfile;
  detailed?: DetailedAnalysis;
}

export interface AnalyzeResponse {
  input_type: InputType;
  result: AnalysisResult;
  analysis_id?: string;
}

/**
 * Thông tin bổ sung user tự nhập khi Facebook scrape thất bại.
 * Mapping sang đúng field names của backend AnalyzeRequest.
 */
export interface FacebookContext {
  shop_name: string;        // hiển thị trong extra_context
  follower_count?: number;  // hiển thị trong extra_context
  shop_age_days?: number;   // → request.shop_age_days
  shop_rating?: number;     // → request.shop_rating
  shop_reviews?: number;    // → request.shop_reviews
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

/**
 * Phân tích lại link Facebook kèm context bổ sung từ user.
 * Gửi đúng các field backend mong đợi trong AnalyzeRequest.
 */
export async function analyzeWithContext(
  originalInput: string,
  ctx: FacebookContext
): Promise<AnalyzeResponse> {
  // extra_context: thông tin dạng text cho AI đọc
  const extraLines = [
    `Tên shop: ${ctx.shop_name}`,
    ctx.follower_count !== undefined
      ? `Lượt theo dõi: ${ctx.follower_count.toLocaleString("vi-VN")}`
      : null,
  ]
    .filter(Boolean)
    .join(", ");

  const body = {
    input: originalInput,
    shop_age_days: ctx.shop_age_days,
    shop_rating: ctx.shop_rating,
    shop_reviews: ctx.shop_reviews,
    extra_context: extraLines || undefined,
  };

  const res = await fetch(`${API_URL}/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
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

/** Phân tích nhiều ảnh screenshot chat */
export async function analyzeImage(files: File | File[]): Promise<AnalyzeResponse> {
  const formData = new FormData();
  const fileList = Array.isArray(files) ? files : [files];
  fileList.forEach((f) => formData.append("files", f));

  const res = await fetch(`${API_URL}/analyze-image`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Không thể phân tích ảnh, vui lòng thử lại");
  }

  return res.json();
}

/** Detect loại input ở client-side (để hiển thị badge real-time) */
export function detectInputType(text: string): InputType {
  const t = text.trim();
  if (/shopee\.vn/i.test(t)) return "link_shopee";
  if (/tiktok\.com|shop\.tiktok\.com/i.test(t)) return "link_tiktok";
  if (/facebook\.com|fb\.com|m\.facebook\.com/i.test(t)) return "link_facebook";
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
