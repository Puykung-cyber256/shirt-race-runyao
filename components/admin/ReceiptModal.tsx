"use client";

import { useRef, useState } from "react";
import type { OrderRow, CompletedOrder } from "@/lib/types";
import { nodeToPng } from "@/lib/receipt";
import ReceiptCard from "@/components/ReceiptCard";

// โมดอลเปิดใบสรุปซ้ำ — วาดจากข้อมูลออเดอร์ (ReceiptCard เดิม) + ดาวน์โหลดเป็น PNG
// ใช้ช่วยลูกค้าที่ลืมบันทึกใบสรุปตอนสั่ง
export default function ReceiptModal({
  order,
  onClose,
}: {
  order: OrderRow;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const completed: CompletedOrder = {
    orderId: order.orderId,
    customerName: order.customerName,
    phone: order.phone,
    pieces: order.pieces,
    totalQty: order.totalQty,
    totalAmount: order.totalAmount,
    paymentMethod: order.paymentMethod,
    timestamp: order.timestamp,
  };

  async function download() {
    if (!ref.current) return;
    setSaving(true);
    setMsg("");
    try {
      const { blob } = await nodeToPng(ref.current);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ออเดอร์_${order.orderId}_${order.customerName}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setMsg("ดาวน์โหลดแล้ว — ส่งรูปนี้ให้ลูกค้าได้เลย");
    } catch {
      setMsg("สร้างรูปไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="my-6 w-full max-w-[400px] rounded-xl bg-white p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold text-brand-accent">ใบสรุปออเดอร์</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded px-2 py-0.5 text-gray-400 hover:text-gray-600"
            aria-label="ปิด"
          >
            ✕
          </button>
        </div>

        <div className="flex justify-center">
          <ReceiptCard ref={ref} order={completed} />
        </div>

        {msg && (
          <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-center text-sm text-green-700">
            {msg}
          </p>
        )}

        <button
          type="button"
          onClick={download}
          disabled={saving}
          className="mt-4 w-full rounded-lg bg-brand py-2.5 font-bold text-white hover:bg-brand-dark disabled:bg-gray-300"
        >
          {saving ? "กำลังสร้างรูป..." : "📥 ดาวน์โหลดใบสรุป (PNG)"}
        </button>
        <p className="mt-2 text-center text-xs text-gray-400">
          เปิดใบสรุปซ้ำได้ทุกเมื่อ สำหรับลูกค้าที่ลืมบันทึกไว้
        </p>
      </div>
    </div>
  );
}
