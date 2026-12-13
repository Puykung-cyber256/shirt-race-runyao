// ตั้งค่าร้าน: เปิด/ปิดรับออเดอร์ (เอง/ตามเวลา) + ข้อความแจ้งเหตุผล
// ฝั่ง server เท่านั้น — มี cache สั้น ๆ กัน Apps Script ช้า/โดน quota

import { callAppsScript } from "./appsScript";

// ค่าที่เก็บจริงในชีต (ใช้ตอนแอดมินแก้ไข)
export type StoredSettings = {
  mode: "manual" | "schedule";
  manualOpen: boolean; // สวิตช์เปิด/ปิดเอง
  closedMessage: string;
  openAt: number | null; // epoch ms (โหมดตามเวลา)
  closeAt: number | null;
};

// สถานะที่ใช้จริงหน้าลูกค้า/เซิร์ฟเวอร์ หลังคำนวณเวลาแล้ว
export type EffectiveStatus = { ordersOpen: boolean; closedMessage: string };

type SettingsResult = {
  status: "success" | "error";
  ordersOpen?: boolean;
  closedMessage?: string;
  mode?: string;
  openAt?: number | string;
  closeAt?: number | string;
  message?: string;
};

const DEFAULTS: StoredSettings = {
  mode: "manual",
  manualOpen: true,
  closedMessage: "",
  openAt: null,
  closeAt: null,
};

const TTL_MS = 15_000;
let cache: { at: number; value: StoredSettings } | null = null;

function parseMs(v: unknown): number | null {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export async function getStoredSettings(): Promise<StoredSettings> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  try {
    const res = await callAppsScript<SettingsResult>({ action: "getSettings" });
    const value: StoredSettings =
      res.status === "success"
        ? {
            mode: res.mode === "schedule" ? "schedule" : "manual",
            manualOpen: res.ordersOpen !== false,
            closedMessage: res.closedMessage ?? "",
            openAt: parseMs(res.openAt),
            closeAt: parseMs(res.closeAt),
          }
        : DEFAULTS;
    cache = { at: Date.now(), value };
    return value;
  } catch {
    return cache?.value ?? DEFAULTS;
  }
}

function fmtThai(ms: number): string {
  return new Date(ms).toLocaleString("th-TH", {
    timeZone: "Asia/Bangkok",
    dateStyle: "long",
    timeStyle: "short",
  });
}

// คำนวณสถานะจริงจากค่าที่เก็บ + เวลาปัจจุบัน
export function computeEffective(
  s: StoredSettings,
  now: number = Date.now()
): EffectiveStatus {
  if (s.mode !== "schedule") {
    return { ordersOpen: s.manualOpen, closedMessage: s.closedMessage };
  }
  // โหมดตามเวลา
  if (s.openAt !== null && now < s.openAt) {
    const base = `จะเปิดรับ ${fmtThai(s.openAt)}`;
    return {
      ordersOpen: false,
      closedMessage: s.closedMessage?.trim()
        ? `${base}\n${s.closedMessage}`
        : base,
    };
  }
  if (s.closeAt !== null && now > s.closeAt) {
    return {
      ordersOpen: false,
      closedMessage: s.closedMessage?.trim() || "ปิดรับออเดอร์แล้ว",
    };
  }
  return { ordersOpen: true, closedMessage: "" };
}

export async function getEffectiveStatus(): Promise<EffectiveStatus> {
  return computeEffective(await getStoredSettings());
}

// ล้าง cache (เรียกหลังบันทึกการตั้งค่า เพื่อให้มีผลทันที)
export function clearSettingsCache(): void {
  cache = null;
}
