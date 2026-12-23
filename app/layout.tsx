import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "store-metrics — Clothing Store Analytics",
  description:
    "Order history (May–Oct 2025) and typed metric functions for merchant Q&A.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
