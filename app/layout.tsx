import type { Metadata } from "next";
import { Sarabun } from "next/font/google";
import "./globals.css";
import { SHIRT } from "@/lib/config";
import OpenExternalBar from "@/components/OpenExternalBar";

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
      <head>
        {/*
          เปิดผ่านแอป LINE → เด้งออกเบราว์เซอร์ภายนอกอัตโนมัติ (fast path)
          ด้วยพารามิเตอร์ ?openExternalBrowser=1 ที่ LINE รองรับ
          รันก่อน hydrate เพื่อไม่ให้ฟอร์มแวบขึ้นมาก่อน และกัน loop ด้วยเงื่อนไข !== "1"
          ถ้า LINE ไม่ยอมเด้งอัตโนมัติ จะมีแถบ <OpenExternalBar/> ให้แตะเองเป็นทางสำรอง
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var ua=navigator.userAgent||"";if(/\\bLine\\b/i.test(ua)){var u=new URL(window.location.href);if(u.searchParams.get("openExternalBrowser")!=="1"){u.searchParams.set("openExternalBrowser","1");window.location.replace(u.toString());}}}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        <OpenExternalBar />
        {children}
      </body>
    </html>
  );
}
