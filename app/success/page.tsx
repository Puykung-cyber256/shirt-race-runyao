"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { CompletedOrder } from "@/lib/types";
import ReceiptCard from "@/components/ReceiptCard";
import { nodeToPng, saveImage, isInAppBrowser } from "@/lib/receipt";

export default function SuccessPage() {
  const [order, setOrder] = useState<CompletedOrder | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState("");
  const [inApp, setInApp] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("lastOrder");
      if (raw) setOrder(JSON.parse(raw) as CompletedOrder);
    } catch {
      /* ignore */
    }
    setInApp(isInAppBrowser());
    setLoaded(true);
  }, []);

  async function handleDownload() {
    if (!receiptRef.current || !order) return;
    setSaving(true);
    setSaveMsg("");
    try {
      const { dataUrl, blob } = await nodeToPng(receiptRef.current);
      const result = await saveImage(
        dataUrl,
        blob,
        `ออเดอร์_${order.orderId}_${order.customerName}`
      );
      // โชว์รูปจริงไว้เสมอ เผื่อดาวน์โหลด/แชร์ไม่สำเร็จ ผู้ใช้กดค้างเซฟเองได้
      setPngUrl(dataUrl);
      if (result === "shared")
        setSaveMsg("เปิดเมนูแชร์แล้ว — เลือก “บันทึกรูปภาพ” เพื่อเก็บไว้");
      else if (result === "downloaded") setSaveMsg("บันทึกรูปลงเครื่องแล้ว ✓");
      else setSaveMsg("กดค้างที่รูปด้านล่าง แล้วเลือก “บันทึกรูปภาพ”");
    } catch {
      setSaveMsg("สร้างรูปไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) return null;

  if (!order) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10 text-center">
        <p className="text-gray-600">ไม่พบข้อมูลออเดอร์</p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-lg bg-brand px-5 py-2.5 font-semibold text-white"
        >
          กลับไปหน้าสั่งเสื้อ
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <div className="mb-5 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl text-green-600">
          ✓
        </div>
        <h1 className="text-xl font-bold text-gray-800">สั่งซื้อสำเร็จ!</h1>
        <p className="text-sm text-gray-500">
          บันทึกออเดอร์เรียบร้อยแล้ว ขอบคุณค่ะ
        </p>
      </div>

      {/* ใบสรุป (ใช้เป็นภาพที่ดาวน์โหลด) */}
      <div className="flex justify-center">
        <ReceiptCard ref={receiptRef} order={order} />
      </div>

      <div className="mx-auto mt-6 flex max-w-[360px] flex-col gap-2">
        {inApp && !pngUrl && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-center text-xs text-amber-700">
            กำลังเปิดผ่านแอป LINE — กดปุ่มด้านล่าง ถ้าบันทึกไม่ได้ให้
            <span className="font-semibold"> กดค้างที่รูป</span> เพื่อเซฟ
            หรือแตะ ⋯ มุมขวาบนเพื่อ “เปิดในเบราว์เซอร์”
          </p>
        )}
        <button
          onClick={handleDownload}
          disabled={saving}
          className="w-full rounded-lg bg-brand py-3 font-bold text-white transition hover:bg-brand-dark disabled:bg-gray-400"
        >
          {saving ? "กำลังสร้างรูป..." : "📥 บันทึกใบสรุปเป็นรูป (PNG)"}
        </button>
        <Link
          href="/"
          className="w-full rounded-lg border border-gray-300 bg-white py-3 text-center font-semibold text-gray-700 transition hover:bg-gray-50"
        >
          สั่งเพิ่มอีกออเดอร์
        </Link>
      </div>

      {/* รูปสำหรับกดค้างบันทึกเอง (fallback สากล โดยเฉพาะใน LINE) */}
      {pngUrl && (
        <div className="mx-auto mt-5 max-w-[360px]">
          {saveMsg && (
            <p className="mb-2 rounded-lg bg-green-50 px-3 py-2 text-center text-sm text-green-700">
              {saveMsg}
            </p>
          )}
          <div className="rounded-xl border border-dashed border-brand/50 bg-orange-50/40 p-3 text-center">
            <p className="mb-2 text-xs font-medium text-brand-accent">
              👇 กดค้างที่รูป แล้วเลือก “บันทึกรูปภาพ”
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pngUrl}
              alt="ใบสรุปการสั่งซื้อ"
              className="mx-auto w-full rounded-lg border border-gray-200"
            />
          </div>
        </div>
      )}
    </main>
  );
}
