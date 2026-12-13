import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, tokenMatches } from "@/lib/auth";
import { callAppsScript } from "@/lib/appsScript";
import { getStockLimits, clearStockCache } from "@/lib/stock";

// GET (admin) — ลิมิตสต็อกที่ตั้งไว้ { "modelId|size": qty } สำหรับแก้ไข
export async function GET() {
  const jar = await cookies();
  if (!tokenMatches(jar.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ ok: false, message: "unauthorized" }, { status: 401 });
  }
  try {
    const stock = await getStockLimits();
    return NextResponse.json({ ok: true, stock });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "error" },
      { status: 500 }
    );
  }
}

type SaveResult = { status: "success" | "error"; saved?: number; message?: string };

// POST (admin) — บันทึกลิมิตสต็อก
export async function POST(req: Request) {
  const jar = await cookies();
  if (!tokenMatches(jar.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ ok: false, message: "unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      stock?: { modelId: string; size: string; qty: number | "" }[];
    };
    const list = Array.isArray(body.stock) ? body.stock : [];

    // เก็บเฉพาะที่จำกัด (qty เป็นตัวเลขไม่ติดลบ); เว้นว่าง = ไม่จำกัด = ไม่ส่ง
    const clean = list
      .map((s) => ({
        modelId: String(s.modelId || "").trim(),
        size: String(s.size || "").trim(),
        qty: s.qty === "" || s.qty === null || s.qty === undefined ? "" : Number(s.qty),
      }))
      .filter(
        (s) =>
          s.modelId &&
          s.size &&
          s.qty !== "" &&
          Number.isFinite(s.qty as number) &&
          (s.qty as number) >= 0
      );

    const result = await callAppsScript<SaveResult>({
      action: "saveStock",
      stock: clean,
    });

    if (result.status !== "success") {
      return NextResponse.json(
        { ok: false, message: result.message || "บันทึกจำนวนไม่สำเร็จ" },
        { status: 502 }
      );
    }

    clearStockCache(); // ให้หน้าลูกค้าเห็นคงเหลือใหม่
    return NextResponse.json({ ok: true, saved: result.saved ?? clean.length });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "error" },
      { status: 500 }
    );
  }
}
