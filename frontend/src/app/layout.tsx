import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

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
    <html lang="vi" className={inter.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
