import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, tokenMatches } from "@/lib/auth";
import { callAppsScript } from "@/lib/appsScript";
import type { OrderPiece, OrderRow } from "@/lib/types";

// รูปแบบแถวดิบที่ Apps Script ส่งกลับมา
type RawRow = {
  timestamp: string;
  orderId: string;
  customerName: string;
  phone: string;
  itemsText: string;
  itemsJson: string;
  totalQty: number | string;
  paymentMethod: string;
  totalAmount: number | string;
  slipUrl: string;
  status: string;
};

type ListResult = { status: "success" | "error"; rows?: RawRow[]; message?: string };

export async function GET() {
  const jar = await cookies();
  if (!tokenMatches(jar.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ ok: false, message: "unauthorized" }, { status: 401 });
  }

  try {
    const result = await callAppsScript<ListResult>({ action: "list" });
    if (result.status !== "success") {
      return NextResponse.json(
        { ok: false, message: result.message || "ดึงข้อมูลไม่สำเร็จ" },
        { status: 502 }
      );
    }

    const rows: OrderRow[] = (result.rows || []).map((r) => {
      let pieces: OrderPiece[] = [];
      try {
        pieces = JSON.parse(r.itemsJson || "[]");
      } catch {
        pieces = [];
      }
      return {
        timestamp: r.timestamp,
        orderId: r.orderId,
        customerName: r.customerName,
        phone: String(r.phone),
        itemsText: r.itemsText,
        pieces,
        totalQty: Number(r.totalQty) || 0,
        paymentMethod: r.paymentMethod,
        totalAmount: Number(r.totalAmount) || 0,
        slipUrl: r.slipUrl,
        status: r.status,
      };
    });

    return NextResponse.json({ ok: true, rows });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "error" },
      { status: 500 }
    );
  }
}
