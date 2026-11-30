import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BuyShield AI — Kiểm tra uy tín shop, chống lừa đảo cọc hàng",
  description:
    "Dán link sản phẩm hoặc đoạn chat với người bán. AI phân tích độ uy tín và cảnh báo dấu hiệu lừa đảo trước khi bạn chuyển tiền.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <head>
        <meta name="theme-color" content="#0F172A" />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
