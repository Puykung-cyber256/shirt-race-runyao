import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, tokenMatches } from "@/lib/auth";
import { callAppsScript } from "@/lib/appsScript";
import { getAllModels, clearCatalogCache } from "@/lib/catalog";

// GET (admin) — แบบเสื้อทั้งหมด (รวมที่ปิดอยู่) สำหรับแก้ไข
export async function GET() {
  const jar = await cookies();
  if (!tokenMatches(jar.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ ok: false, message: "unauthorized" }, { status: 401 });
  }
  try {
    const models = await getAllModels();
    return NextResponse.json({ ok: true, models });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "error" },
      { status: 500 }
    );
  }
}

type SaveResult = { status: "success" | "error"; saved?: number; message?: string };

// POST (admin) — บันทึก ชื่อ/เปิด-ปิด/ลำดับ
export async function POST(req: Request) {
  const jar = await cookies();
  if (!tokenMatches(jar.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ ok: false, message: "unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      models?: { modelId: string; name: string; active: boolean; sortOrder: number }[];
    };
    const list = Array.isArray(body.models) ? body.models : [];

    const clean = list
      .map((m, i) => ({
        modelId: String(m.modelId || "").trim(),
        name: String(m.name ?? "").trim().slice(0, 120),
        active: m.active !== false,
        sortOrder: Number.isFinite(Number(m.sortOrder)) ? Number(m.sortOrder) : i,
      }))
      .filter((m) => m.modelId);

    const result = await callAppsScript<SaveResult>({
      action: "saveModels",
      models: clean,
    });

    if (result.status !== "success") {
      return NextResponse.json(
        { ok: false, message: result.message || "บันทึกแบบเสื้อไม่สำเร็จ" },
        { status: 502 }
      );
    }

    clearCatalogCache(); // ให้หน้าลูกค้าเห็นผลทันที
    return NextResponse.json({ ok: true, saved: result.saved ?? clean.length });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "error" },
      { status: 500 }
    );
  }
}
