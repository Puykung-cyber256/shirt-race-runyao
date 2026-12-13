import { NextResponse } from "next/server";
import { getAvailability } from "@/lib/stock";

// จำนวนคงเหลือต่อสี-ไซส์ (public — ใช้ในหน้าสั่งซื้อ)
// คืน { ok, remaining: { "modelId|size": คงเหลือ } } เฉพาะไซส์ที่จำกัด
export async function GET() {
  try {
    const remaining = await getAvailability();
    return NextResponse.json({ ok: true, remaining });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "error" },
      { status: 500 }
    );
  }
}
