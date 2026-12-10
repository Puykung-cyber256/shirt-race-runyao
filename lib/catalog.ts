// รวมแบบเสื้อ (จาก config) + ราคาที่ตั้งไว้ใน Google Sheet (ชีต "Prices")
// ฝั่ง server เท่านั้น — มี cache ในหน่วยความจำกัน Apps Script ช้า/โดน quota

import { SHIRT, type ShirtModel } from "./config";
import { callAppsScript } from "./appsScript";

type PricesResult = {
  status: "success" | "error";
  prices?: Record<string, number>;
  message?: string;
};

const TTL_MS = 60_000; // 60 วินาที
let cache: { at: number; prices: Record<string, number> } | null = null;

// ดึงแผนที่ราคา { modelId: price } จาก Apps Script (ผ่าน cache)
async function getPrices(): Promise<Record<string, number>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.prices;
  try {
    const res = await callAppsScript<PricesResult>({ action: "listPrices" });
    const prices = res.status === "success" && res.prices ? res.prices : {};
    cache = { at: Date.now(), prices };
    return prices;
  } catch {
    // Apps Script ล่ม/ยังไม่ได้ deploy → ใช้ค่าตั้งต้นทั้งหมด (ไม่ให้เว็บลูกค้าพัง)
    return cache?.prices ?? {};
  }
}

// ล้าง cache (เรียกหลังบันทึกราคา เพื่อให้เห็นผลทันที)
export function clearCatalogCache(): void {
  cache = null;
}

// แบบเสื้อพร้อมราคาต่อแบบ (เติม price จาก Sheet, ไม่มีก็ใช้ pricePerShirt)
export async function getModelsWithPrice(): Promise<ShirtModel[]> {
  const prices = await getPrices();
  return SHIRT.models.map((m) => ({
    ...m,
    price: prices[m.id] ?? SHIRT.pricePerShirt,
  }));
}
