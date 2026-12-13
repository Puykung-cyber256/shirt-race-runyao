// ตั้งค่าร้าน (สถานะเปิด/ปิดรับออเดอร์ + ข้อความแจ้งเหตุผล) จากชีต "Settings"
// ฝั่ง server เท่านั้น — มี cache สั้น ๆ กัน Apps Script ช้า/โดน quota

import { callAppsScript } from "./appsScript";

export type OrderSettings = {
  ordersOpen: boolean;
  closedMessage: string;
};

type SettingsResult = {
  status: "success" | "error";
  ordersOpen?: boolean;
  closedMessage?: string;
  message?: string;
};

// ค่าตั้งต้น: เปิดรับออเดอร์เสมอ (เผื่อ backend ยังไม่พร้อม จะได้ไม่บล็อกการขาย)
const DEFAULTS: OrderSettings = { ordersOpen: true, closedMessage: "" };

// cache สั้น (15 วิ) — ปิดรับแล้วมีผลเร็ว แต่ยังไม่ยิง Apps Script ทุกครั้ง
const TTL_MS = 15_000;
let cache: { at: number; value: OrderSettings } | null = null;

export async function getOrderSettings(): Promise<OrderSettings> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  try {
    const res = await callAppsScript<SettingsResult>({ action: "getSettings" });
    const value: OrderSettings =
      res.status === "success"
        ? {
            ordersOpen: res.ordersOpen !== false, // undefined → ถือว่าเปิด
            closedMessage: res.closedMessage ?? "",
          }
        : DEFAULTS;
    cache = { at: Date.now(), value };
    return value;
  } catch {
    // Apps Script ล่ม/ยังไม่ได้ deploy → ใช้ค่าล่าสุดหรือค่าตั้งต้น (เปิดรับไว้)
    return cache?.value ?? DEFAULTS;
  }
}

// ล้าง cache (เรียกหลังบันทึกการตั้งค่า เพื่อให้มีผลทันที)
export function clearSettingsCache(): void {
  cache = null;
}
