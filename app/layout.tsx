import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI 旅游团建图文生成工作台",
  description: "基于 OpenAI 兼容中转站的多模型旅游团建运营图文生成工具"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
