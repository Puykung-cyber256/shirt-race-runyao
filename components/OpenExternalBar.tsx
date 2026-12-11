"use client";

import { useEffect, useState } from "react";
import { isLineBrowser } from "@/lib/receipt";

// แถบสำรองบนสุดของทุกหน้า — แสดงเฉพาะเมื่อยังอยู่ใน in-app browser ของ LINE
//
// สคริปต์ใน layout จะพยายามเด้งออกเบราว์เซอร์ให้อัตโนมัติก่อนหน้าแสดง (fast path)
// แต่ LINE บางรุ่น/บางเวอร์ชันไม่ยอมเด้งจากการ redirect ด้วยโค้ด แถบนี้จึงเป็น
// ทางสำรอง: ลิงก์ที่ "ผู้ใช้แตะเอง" ไปยัง URL เดิม + ?openExternalBrowser=1 ซึ่ง
// LINE มักยอมส่งต่อให้เบราว์เซอร์ภายนอกได้เสถียรกว่าการเด้งอัตโนมัติ
export default function OpenExternalBar() {
  const [href, setHref] = useState<string | null>(null);

  useEffect(() => {
    if (!isLineBrowser()) return;
    try {
      const u = new URL(window.location.href);
      u.searchParams.set("openExternalBrowser", "1");
      setHref(u.toString());
    } catch {
      /* ignore */
    }
  }, []);

  if (!href) return null;

  return (
    <div className="sticky top-0 z-50 flex items-center justify-between gap-3 bg-amber-500 px-4 py-2 text-sm text-white shadow-md">
      <span className="leading-snug">
        📱 กำลังเปิดในแอป LINE — เพื่อบันทึกรูปและใช้งานได้เต็มที่ ควรเปิดในเบราว์เซอร์
      </span>
      <a
        href={href}
        className="shrink-0 whitespace-nowrap rounded-md bg-white px-3 py-1.5 font-bold text-amber-700 shadow-sm active:scale-95"
      >
        🌐 เปิดในเบราว์เซอร์
      </a>
    </div>
  );
}
