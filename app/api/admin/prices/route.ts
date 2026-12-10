import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, tokenMatches } from "@/lib/auth";
import { callAppsScript } from "@/lib/appsScript";
import { clearCatalogCache } from "@/lib/catalog";

type SaveResult = { status: "success" | "error"; saved?: number; message?: string };

// บันทึกราคาเสื้อแยกตามแบบ (admin เท่านั้น)
export async function POST(req: Request) {
  const jar = await cookies();
  if (!tokenMatches(jar.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ ok: false, message: "unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      prices?: { modelId: string; price: number }[];
    };
    const list = Array.isArray(body.prices) ? body.prices : [];

    // ทำความสะอาด: เอาเฉพาะราคาที่เป็นตัวเลขไม่ติดลบ
    const clean = list
      .map((p) => ({ modelId: String(p.modelId || "").trim(), price: Number(p.price) }))
      .filter((p) => p.modelId && Number.isFinite(p.price) && p.price >= 0);

    const result = await callAppsScript<SaveResult>({
      action: "savePrices",
      prices: clean,
    });

    if (result.status !== "success") {
      return NextResponse.json(
        { ok: false, message: result.message || "บันทึกราคาไม่สำเร็จ" },
        { status: 502 }
      );
    }

    clearCatalogCache(); // ให้หน้าลูกค้าเห็นราคาใหม่ทันที
    return NextResponse.json({ ok: true, saved: result.saved ?? clean.length });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "error" },
      { status: 500 }
    );
  }
}
