"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { CompletedOrder } from "@/lib/types";
import ReceiptCard from "@/components/ReceiptCard";
import { downloadNodeAsPng } from "@/lib/receipt";

export default function SuccessPage() {
  const [order, setOrder] = useState<CompletedOrder | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("lastOrder");
      if (raw) setOrder(JSON.parse(raw) as CompletedOrder);
    } catch {
      /* ignore */
    }
    setLoaded(true);
  }, []);

  async function handleDownload() {
    if (!receiptRef.current || !order) return;
    setSaving(true);
    try {
      await downloadNodeAsPng(
        receiptRef.current,
        `ออเดอร์_${order.orderId}_${order.customerName}`
      );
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
    </main>
  );
}
