import { NextResponse } from "next/server";
import { getModelsWithPrice } from "@/lib/catalog";

// รายการแบบเสื้อพร้อมราคา (public — ใช้ในหน้าสั่งซื้อ)
export async function GET() {
  try {
    const models = await getModelsWithPrice();
    return NextResponse.json({ ok: true, models });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "error" },
      { status: 500 }
    );
  }
}
