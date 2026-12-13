"use client";

import { useMemo, useState } from "react";
import { SHIRT, PAYMENT } from "@/lib/config";
import type { OrderRow } from "@/lib/types";
import { formatBaht } from "@/lib/order";
import { exportOrdersToExcel } from "@/lib/excel";
import { formatDateTime, localDateStr } from "@/lib/datetime";
import StatCard from "@/components/admin/StatCard";

// แท็บสรุปยอด — กรองช่วงวันที่, การ์ดสรุป, ตารางแบบ×ไซส์ และตารางรายออเดอร์
// (ปุ่ม "ใบสรุป" ส่งออเดอร์ขึ้นไปให้หน้าแม่เปิดโมดอลผ่าน onOpenReceipt)
export default function SummaryTab({
  rows,
  loading,
  loadError,
  onOpenReceipt,
}: {
  rows: OrderRow[];
  loading: boolean;
  loadError: string;
  onOpenReceipt: (order: OrderRow) => void;
}) {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // กรองตามช่วงวันที่ (เทียบตามเวลาท้องถิ่น)
  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      const d = localDateStr(r.timestamp);
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    });
  }, [rows, dateFrom, dateTo]);

  function handleExport() {
    const label =
      dateFrom || dateTo
        ? `${dateFrom || "เริ่มต้น"}_ถึง_${dateTo || "ล่าสุด"}`
        : "ทั้งหมด";
    exportOrdersToExcel(filteredRows, label);
  }

  // รวมยอด: จำนวนเสื้อ/ยอดเงิน/ช่องทางจ่าย + ตารางแบบ×ไซส์
  const summary = useMemo(() => {
    const byModel = new Map<string, number>();
    const bySize = new Map<string, number>();
    const matrix = new Map<string, number>(); // key = `${modelId}|${size}`
    let totalShirts = 0;
    let totalRevenue = 0;
    let transferCount = 0;
    let cashCount = 0;

    for (const r of filteredRows) {
      totalRevenue += r.totalAmount;
      if (r.paymentMethod === PAYMENT.TRANSFER) transferCount++;
      else if (r.paymentMethod === PAYMENT.CASH) cashCount++;
      for (const p of r.pieces) {
        totalShirts++;
        byModel.set(p.modelId, (byModel.get(p.modelId) || 0) + 1);
        bySize.set(p.size, (bySize.get(p.size) || 0) + 1);
        const key = `${p.modelId}|${p.size}`;
        matrix.set(key, (matrix.get(key) || 0) + 1);
      }
    }
    return {
      totalOrders: filteredRows.length,
      totalShirts,
      totalRevenue,
      transferCount,
      cashCount,
      byModel,
      bySize,
      matrix,
    };
  }, [filteredRows]);

  return (
    <>
      {loadError && (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {loadError}
        </p>
      )}
      {loading && <p className="mb-4 text-sm text-gray-500">กำลังโหลด...</p>}

      {/* ตัวกรองวันที่ + ปุ่มดาวน์โหลด Excel */}
      <div className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white p-4">
        <div>
          <label className="mb-1 block text-xs text-gray-500">จากวันที่</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-brand focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-gray-500">ถึงวันที่</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-brand focus:outline-none"
          />
        </div>
        {(dateFrom || dateTo) && (
          <button
            onClick={() => {
              setDateFrom("");
              setDateTo("");
            }}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50"
          >
            ล้างตัวกรอง
          </button>
        )}
        <div className="ml-auto flex items-center gap-3">
          <span className="text-sm text-gray-500">
            แสดง {filteredRows.length} จาก {rows.length} ออเดอร์
          </span>
          <button
            onClick={handleExport}
            disabled={filteredRows.length === 0}
            className="rounded-md bg-green-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-green-700 disabled:bg-gray-300"
          >
            ⬇ ดาวน์โหลด Excel
          </button>
        </div>
      </div>

      {/* การ์ดสรุปยอดรวม */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="จำนวนออเดอร์" value={`${summary.totalOrders}`} />
        <StatCard label="จำนวนเสื้อรวม" value={`${summary.totalShirts} ตัว`} />
        <StatCard
          label="ยอดเงินรวม"
          value={`${formatBaht(summary.totalRevenue)} ฿`}
          highlight
        />
        <StatCard
          label="โอน / เงินสด"
          value={`${summary.transferCount} / ${summary.cashCount}`}
        />
      </div>

      {/* ตารางสรุป แบบ × ไซส์ */}
      <section className="mb-6 overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="bg-orange-50 text-left">
              <th className="px-3 py-2 font-semibold">แบบเสื้อ \ ไซส์</th>
              {SHIRT.sizes.map((s) => (
                <th key={s} className="px-2 py-2 text-center font-semibold">
                  {s}
                </th>
              ))}
              <th className="px-3 py-2 text-center font-semibold">รวม</th>
            </tr>
          </thead>
          <tbody>
            {SHIRT.models.map((m) => (
              <tr key={m.id} className="border-t border-gray-100">
                <td className="px-3 py-2">{m.name}</td>
                {SHIRT.sizes.map((s) => {
                  const n = summary.matrix.get(`${m.id}|${s}`) || 0;
                  return (
                    <td
                      key={s}
                      className={`px-2 py-2 text-center ${
                        n ? "font-semibold text-brand-accent" : "text-gray-300"
                      }`}
                    >
                      {n || "-"}
                    </td>
                  );
                })}
                <td className="px-3 py-2 text-center font-bold">
                  {summary.byModel.get(m.id) || 0}
                </td>
              </tr>
            ))}
            {/* แถวรวมตามไซส์ */}
            <tr className="border-t-2 border-orange-200 bg-orange-50/50">
              <td className="px-3 py-2 font-semibold">รวมตามไซส์</td>
              {SHIRT.sizes.map((s) => (
                <td key={s} className="px-2 py-2 text-center font-semibold">
                  {summary.bySize.get(s) || 0}
                </td>
              ))}
              <td className="px-3 py-2 text-center font-bold text-brand-accent">
                {summary.totalShirts}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* ตารางรายออเดอร์ */}
      <section className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="bg-gray-50 text-left">
              <th className="px-3 py-2 font-semibold">วันเวลา</th>
              <th className="px-3 py-2 font-semibold">ออเดอร์</th>
              <th className="px-3 py-2 font-semibold">ชื่อ</th>
              <th className="px-3 py-2 font-semibold">เบอร์</th>
              <th className="px-3 py-2 font-semibold">รายการ</th>
              <th className="px-3 py-2 text-center font-semibold">ตัว</th>
              <th className="px-3 py-2 text-right font-semibold">ยอด</th>
              <th className="px-3 py-2 font-semibold">ชำระ</th>
              <th className="px-3 py-2 font-semibold">สลิป</th>
              <th className="px-3 py-2 font-semibold">ใบสรุป</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 && (
              <tr>
                <td colSpan={10} className="px-3 py-6 text-center text-gray-400">
                  {rows.length === 0
                    ? "ยังไม่มีออเดอร์"
                    : "ไม่มีออเดอร์ในช่วงวันที่ที่เลือก"}
                </td>
              </tr>
            )}
            {filteredRows.map((r, i) => (
              <tr key={`${r.orderId}-${i}`} className="border-t border-gray-100 align-top">
                <td className="whitespace-nowrap px-3 py-2 text-gray-500">
                  {formatDateTime(r.timestamp)}
                </td>
                <td className="whitespace-nowrap px-3 py-2">{r.orderId}</td>
                <td className="px-3 py-2">{r.customerName}</td>
                <td className="whitespace-nowrap px-3 py-2">{r.phone}</td>
                <td className="px-3 py-2 text-gray-600">{r.itemsText}</td>
                <td className="px-3 py-2 text-center">{r.totalQty}</td>
                <td className="px-3 py-2 text-right">{formatBaht(r.totalAmount)}</td>
                <td className="whitespace-nowrap px-3 py-2">
                  <span
                    className={
                      r.paymentMethod === PAYMENT.TRANSFER
                        ? "text-brand-accent"
                        : "text-gray-600"
                    }
                  >
                    {r.paymentMethod}
                  </span>
                </td>
                <td className="px-3 py-2">
                  {r.slipUrl && r.slipUrl !== "-" ? (
                    <a
                      href={r.slipUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 underline"
                    >
                      ดูสลิป
                    </a>
                  ) : (
                    <span className="text-gray-300">-</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    onClick={() => onOpenReceipt(r)}
                    className="whitespace-nowrap rounded-md border border-brand/40 px-2 py-1 text-xs font-medium text-brand-accent hover:bg-orange-50"
                  >
                    🧾 ใบสรุป
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
