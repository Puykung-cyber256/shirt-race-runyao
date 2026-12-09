import type { Metadata } from "next";
import { Sarabun } from "next/font/google";
import "./globals.css";
import { SHIRT } from "@/lib/config";

const sarabun = Sarabun({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sarabun",
  display: "swap",
});

export const metadata: Metadata = {
  title: SHIRT.brandName,
  description: `ฟอร์มสั่ง${SHIRT.brandName}`,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th" className={sarabun.variable}>
      <body>{children}</body>
    </html>
  );
}
