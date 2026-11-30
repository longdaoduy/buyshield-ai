import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Lịch sử kiểm tra — BuyShield AI",
  description: "Xem lại 20 phân tích gần nhất của bạn.",
};

export default function HistoryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
