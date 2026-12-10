"use client";

import { forwardRef } from "react";
import { SHIRT } from "@/lib/config";
import type { CompletedOrder } from "@/lib/types";
import { formatBaht, groupPieces } from "@/lib/order";

function formatThaiDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("th-TH", {
    dateStyle: "long",
    timeStyle: "short",
  });
}

type Props = { order: CompletedOrder };

// การ์ดใบสรุป — ตัวนี้จะถูก render เป็นรูป PNG ด้วย
const ReceiptCard = forwardRef<HTMLDivElement, Props>(function ReceiptCard(
  { order },
  ref
) {
  const groups = groupPieces(order.pieces);
  return (
    <div
      ref={ref}
      className="w-[360px] overflow-hidden rounded-xl border border-gray-200 bg-white"
    >
      {/* หัวใบสรุป */}
      <div className="bg-brand px-5 py-4 text-center text-white">
        <p className="text-sm opacity-90">ใบสรุปการสั่งซื้อ</p>
        <h2 className="text-lg font-bold">{SHIRT.brandName}</h2>
      </div>

      <div className="px-5 py-4 text-sm text-gray-700">
        <div className="mb-3 flex justify-between">
          <span className="text-gray-500">เลขที่ออเดอร์</span>
          <span className="font-semibold">{order.orderId}</span>
        </div>
        <div className="mb-1 flex justify-between">
          <span className="text-gray-500">วันเวลา</span>
          <span>{formatThaiDateTime(order.timestamp)}</span>
        </div>
        <div className="mb-1 flex justify-between">
          <span className="text-gray-500">ชื่อผู้สั่ง</span>
          <span className="font-medium">{order.customerName}</span>
        </div>
        <div className="mb-3 flex justify-between">
          <span className="text-gray-500">เบอร์โทร</span>
          <span>{order.phone}</span>
        </div>

        {/* รายการเสื้อ */}
        <div className="rounded-lg border border-gray-100 bg-gray-50 p-3">
          {groups.map((g) => (
            <div key={g.modelId} className="mb-2 last:mb-0">
              <p className="font-semibold">{g.modelName}</p>
              <div className="flex justify-between text-gray-600">
                <span>
                  {g.detail}
                  <span className="text-gray-400">
                    {" "}
                    · {g.qty}×{formatBaht(g.unitPrice)}
                  </span>
                </span>
                <span className="whitespace-nowrap">{formatBaht(g.subtotal)} ฿</span>
              </div>
            </div>
          ))}
        </div>

        {/* ยอดรวม */}
        <div className="mt-3 flex items-center justify-between border-t border-dashed border-gray-300 pt-3">
          <p className="font-semibold">รวม {order.totalQty} ตัว</p>
          <span className="text-xl font-bold text-brand-accent">
            {formatBaht(order.totalAmount)} บาท
          </span>
        </div>

        <div className="mt-3 flex justify-between rounded-lg bg-orange-50 px-3 py-2">
          <span className="text-gray-500">วิธีชำระเงิน</span>
          <span className="font-semibold text-brand-accent">
            {order.paymentMethod}
          </span>
        </div>

        <p className="mt-4 text-center text-xs text-gray-400">
          กรุณาเก็บใบสรุปนี้ไว้เป็นหลักฐานการสั่งซื้อ
        </p>
      </div>
    </div>
  );
});

export default ReceiptCard;
