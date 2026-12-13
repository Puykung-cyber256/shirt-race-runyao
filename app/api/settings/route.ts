import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, tokenMatches } from "@/lib/auth";
import { callAppsScript } from "@/lib/appsScript";
import {
  getStoredSettings,
  computeEffective,
  clearSettingsCache,
} from "@/lib/settings";

// GET (public) — สถานะที่ใช้จริง (top-level) + ค่าดิบสำหรับแอดมินแก้ไข (settings)
export async function GET() {
  try {
    const stored = await getStoredSettings();
    const eff = computeEffective(stored);
    return NextResponse.json({
      ok: true,
      ordersOpen: eff.ordersOpen,
      closedMessage: eff.closedMessage,
      settings: {
        mode: stored.mode,
        ordersOpen: stored.manualOpen,
        closedMessage: stored.closedMessage,
        openAt: stored.openAt,
        closeAt: stored.closeAt,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "error" },
      { status: 500 }
    );
  }
}

type SaveResult = { status: "success" | "error"; message?: string };

function msOrEmpty(v: unknown): number | "" {
  if (v === "" || v === null || v === undefined) return "";
  const n = Number(v);
  return Number.isFinite(n) ? n : "";
}

// POST (admin เท่านั้น) — บันทึกโหมด/สวิตช์/ข้อความ/เวลาเปิด-ปิด
export async function POST(req: Request) {
  const jar = await cookies();
  if (!tokenMatches(jar.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ ok: false, message: "unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      ordersOpen?: boolean;
      closedMessage?: string;
      mode?: string;
      openAt?: number | string | null;
      closeAt?: number | string | null;
    };
    const ordersOpen = body.ordersOpen !== false;
    const closedMessage = String(body.closedMessage ?? "").slice(0, 500);
    const mode = body.mode === "schedule" ? "schedule" : "manual";
    const openAt = msOrEmpty(body.openAt);
    const closeAt = msOrEmpty(body.closeAt);

    const result = await callAppsScript<SaveResult>({
      action: "saveSettings",
      ordersOpen,
      closedMessage,
      mode,
      openAt,
      closeAt,
    });

    if (result.status !== "success") {
      return NextResponse.json(
        { ok: false, message: result.message || "บันทึกการตั้งค่าไม่สำเร็จ" },
        { status: 502 }
      );
    }

    clearSettingsCache();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "error" },
      { status: 500 }
    );
  }
}
