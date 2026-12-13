// จำนวนคงเหลือต่อสี-ไซส์ (key = "modelId|size")
// ฝั่ง server เท่านั้น — availability มี cache สั้น (เปลี่ยนตามยอดสั่ง)

import { callAppsScript } from "./appsScript";

type StockResult = {
  status: "success" | "error";
  stock?: Record<string, number>;
  message?: string;
};
type AvailResult = {
  status: "success" | "error";
  remaining?: Record<string, number>;
  message?: string;
};

const TTL_MS = 20_000;
let availCache: { at: number; value: Record<string, number> } | null = null;

// คงเหลือจริงต่อไซส์ที่จำกัด (ลิมิต − ยอดสั่งแล้ว) — ใช้หน้าลูกค้า
export async function getAvailability(): Promise<Record<string, number>> {
  if (availCache && Date.now() - availCache.at < TTL_MS) return availCache.value;
  try {
    const res = await callAppsScript<AvailResult>({ action: "getAvailability" });
    const value =
      res.status === "success" && res.remaining ? res.remaining : {};
    availCache = { at: Date.now(), value };
    return value;
  } catch {
    return availCache?.value ?? {};
  }
}

// ลิมิตที่ตั้งไว้ (ไม่หักยอดสั่ง) — ใช้หน้าแอดมินตอนแก้ไข
export async function getStockLimits(): Promise<Record<string, number>> {
  const res = await callAppsScript<StockResult>({ action: "listStock" });
  return res.status === "success" && res.stock ? res.stock : {};
}

export function clearStockCache(): void {
  availCache = null;
}
