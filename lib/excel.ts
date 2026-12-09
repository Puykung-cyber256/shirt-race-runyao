import * as XLSX from "xlsx";
import { SHIRT, PAYMENT } from "./config";
import type { OrderRow } from "./types";

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" });
}

// สร้างไฟล์ Excel (.xlsx) 3 ชีต แล้วสั่งดาวน์โหลด
// - ชีต 1 "สรุปแบบ-ไซส์": แยกแบบเสื้อ × ไซส์ × จำนวน (สำหรับสั่งผลิต)
// - ชีต 2 "ตารางไซส์": ตารางแบบ × ไซส์
// - ชีต 3 "รายออเดอร์": ทุกออเดอร์
export function exportOrdersToExcel(rows: OrderRow[], rangeLabel: string) {
  const sizes = SHIRT.sizes;

  // ---- รวมยอด ----
  const matrix = new Map<string, number>(); // key = modelId|size
  const byModel = new Map<string, number>();
  const bySize = new Map<string, number>();
  let totalShirts = 0;
  let totalRevenue = 0;
  let transfer = 0;
  let cash = 0;

  for (const r of rows) {
    totalRevenue += r.totalAmount;
    if (r.paymentMethod === PAYMENT.TRANSFER) transfer++;
    else if (r.paymentMethod === PAYMENT.CASH) cash++;
    for (const p of r.pieces) {
      totalShirts++;
      matrix.set(`${p.modelId}|${p.size}`, (matrix.get(`${p.modelId}|${p.size}`) || 0) + 1);
      byModel.set(p.modelId, (byModel.get(p.modelId) || 0) + 1);
      bySize.set(p.size, (bySize.get(p.size) || 0) + 1);
    }
  }

  const wb = XLSX.utils.book_new();

  // ---- ชีต 1: แยกแบบ-ไซส์-จำนวน (เฉพาะที่มียอด) ----
  const flat: (string | number)[][] = [["แบบเสื้อ", "ไซส์", "จำนวน (ตัว)"]];
  for (const m of SHIRT.models) {
    for (const s of sizes) {
      const n = matrix.get(`${m.id}|${s}`) || 0;
      if (n > 0) flat.push([m.name, s, n]);
    }
  }
  flat.push([]);
  flat.push(["รวมทั้งหมด", "", totalShirts]);
  const ws1 = XLSX.utils.aoa_to_sheet(flat);
  ws1["!cols"] = [{ wch: 28 }, { wch: 10 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws1, "สรุปแบบ-ไซส์");

  // ---- ชีต 2: ตารางแบบ × ไซส์ ----
  const mat: (string | number)[][] = [["แบบเสื้อ \\ ไซส์", ...sizes, "รวม"]];
  for (const m of SHIRT.models) {
    mat.push([
      m.name,
      ...sizes.map((s) => matrix.get(`${m.id}|${s}`) || 0),
      byModel.get(m.id) || 0,
    ]);
  }
  mat.push(["รวมตามไซส์", ...sizes.map((s) => bySize.get(s) || 0), totalShirts]);
  const ws2 = XLSX.utils.aoa_to_sheet(mat);
  ws2["!cols"] = [{ wch: 24 }, ...sizes.map(() => ({ wch: 6 })), { wch: 8 }];
  XLSX.utils.book_append_sheet(wb, ws2, "ตารางไซส์");

  // ---- ชีต 3: รายออเดอร์ ----
  const od: (string | number)[][] = [
    ["วันเวลา", "เลขออเดอร์", "ชื่อ", "เบอร์", "รายการ", "จำนวน", "ยอด (บาท)", "ชำระเงิน", "ลิงก์สลิป"],
  ];
  for (const r of rows) {
    od.push([
      formatDateTime(r.timestamp),
      r.orderId,
      r.customerName,
      r.phone,
      r.itemsText,
      r.totalQty,
      r.totalAmount,
      r.paymentMethod,
      r.slipUrl && r.slipUrl !== "-" ? r.slipUrl : "",
    ]);
  }
  od.push([]);
  od.push(["", "", "", "", "รวม", totalShirts, totalRevenue, `โอน ${transfer} / เงินสด ${cash}`, ""]);
  const ws3 = XLSX.utils.aoa_to_sheet(od);
  ws3["!cols"] = [
    { wch: 16 },
    { wch: 16 },
    { wch: 20 },
    { wch: 12 },
    { wch: 36 },
    { wch: 8 },
    { wch: 12 },
    { wch: 16 },
    { wch: 42 },
  ];
  XLSX.utils.book_append_sheet(wb, ws3, "รายออเดอร์");

  XLSX.writeFile(wb, `ออเดอร์เสื้อ_${rangeLabel || "ทั้งหมด"}.xlsx`);
}
