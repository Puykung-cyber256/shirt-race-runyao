import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, tokenMatches } from "@/lib/auth";
import { callAppsScript } from "@/lib/appsScript";
import { getOrderSettings, clearSettingsCache } from "@/lib/settings";

// GET (public) — สถานะเปิด/ปิดรับออเดอร์ + ข้อความ (ใช้ในหน้าสั่งซื้อ)
export async function GET() {
  try {
    const s = await getOrderSettings();
    return NextResponse.json({ ok: true, ...s });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "error" },
      { status: 500 }
    );
  }
}

type SaveResult = { status: "success" | "error"; message?: string };

// POST (admin เท่านั้น) — บันทึกสถานะเปิด/ปิด + ข้อความแจ้งเหตุผล
export async function POST(req: Request) {
  const jar = await cookies();
  if (!tokenMatches(jar.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ ok: false, message: "unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      ordersOpen?: boolean;
      closedMessage?: string;
    };
    const ordersOpen = body.ordersOpen !== false; // ค่าอื่น/undefined → เปิด
    const closedMessage = String(body.closedMessage ?? "").slice(0, 500);

    const result = await callAppsScript<SaveResult>({
      action: "saveSettings",
      ordersOpen,
      closedMessage,
    });

    if (result.status !== "success") {
      return NextResponse.json(
        { ok: false, message: result.message || "บันทึกการตั้งค่าไม่สำเร็จ" },
        { status: 502 }
      );
    }

    clearSettingsCache(); // ให้หน้าลูกค้า/เซิร์ฟเวอร์เห็นสถานะใหม่ทันที
    return NextResponse.json({ ok: true, ordersOpen, closedMessage });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "error" },
      { status: 500 }
    );
  }
}
