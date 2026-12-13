// รวมแบบเสื้อ (จาก config: id/รูป) + ราคา (ชีต "Prices")
//   + ค่าทับ ชื่อ/เปิด-ปิด/ลำดับ (ชีต "Models")
// ฝั่ง server เท่านั้น — มี cache ในหน่วยความจำกัน Apps Script ช้า/โดน quota

import { SHIRT, type ShirtModel } from "./config";
import { callAppsScript } from "./appsScript";

type PricesResult = {
  status: "success" | "error";
  prices?: Record<string, number>;
  message?: string;
};

type ModelOverride = { name?: string; active?: boolean; sortOrder?: number };
type ModelsResult = {
  status: "success" | "error";
  models?: Record<string, ModelOverride>;
  message?: string;
};

// แบบเสื้อฉบับแอดมิน (มีสถานะเปิด-ปิด + ลำดับ ติดมาด้วย)
export type AdminModel = ShirtModel & { active: boolean; sortOrder: number };

const TTL_MS = 60_000; // 60 วินาที
let priceCache: { at: number; prices: Record<string, number> } | null = null;
let modelCache: { at: number; overrides: Record<string, ModelOverride> } | null =
  null;

// ดึงแผนที่ราคา { modelId: price } จาก Apps Script (ผ่าน cache)
async function getPrices(): Promise<Record<string, number>> {
  if (priceCache && Date.now() - priceCache.at < TTL_MS) return priceCache.prices;
  try {
    const res = await callAppsScript<PricesResult>({ action: "listPrices" });
    const prices = res.status === "success" && res.prices ? res.prices : {};
    priceCache = { at: Date.now(), prices };
    return prices;
  } catch {
    // Apps Script ล่ม/ยังไม่ได้ deploy → ใช้ค่าตั้งต้นทั้งหมด (ไม่ให้เว็บลูกค้าพัง)
    return priceCache?.prices ?? {};
  }
}

// ดึงค่าทับแบบเสื้อ { modelId: {name, active, sortOrder} }
async function getOverrides(): Promise<Record<string, ModelOverride>> {
  if (modelCache && Date.now() - modelCache.at < TTL_MS) return modelCache.overrides;
  try {
    const res = await callAppsScript<ModelsResult>({ action: "listModels" });
    const overrides = res.status === "success" && res.models ? res.models : {};
    modelCache = { at: Date.now(), overrides };
    return overrides;
  } catch {
    // ยังไม่ได้ deploy / ล่ม → ใช้ค่าจาก config ทั้งหมด
    return modelCache?.overrides ?? {};
  }
}

// ล้าง cache (เรียกหลังบันทึก เพื่อให้เห็นผลทันที)
export function clearCatalogCache(): void {
  priceCache = null;
  modelCache = null;
}

// รวม config + ราคา + ค่าทับ (ยังไม่กรอง/จัดเรียง)
async function buildModels(): Promise<AdminModel[]> {
  const [prices, overrides] = await Promise.all([getPrices(), getOverrides()]);
  return SHIRT.models.map((m, idx) => {
    const ov = overrides[m.id] ?? {};
    return {
      ...m,
      name: ov.name && ov.name.trim() ? ov.name.trim() : m.name,
      price: prices[m.id] ?? SHIRT.pricePerShirt,
      active: ov.active !== false,
      sortOrder: typeof ov.sortOrder === "number" ? ov.sortOrder : idx,
    };
  });
}

function sortModels(list: AdminModel[]): AdminModel[] {
  return [...list].sort((a, b) => a.sortOrder - b.sortOrder);
}

// สาธารณะ (หน้าลูกค้า/คำนวณราคา): เฉพาะแบบที่ "เปิด" และเรียงตามลำดับ
export async function getModelsWithPrice(): Promise<ShirtModel[]> {
  const all = await buildModels();
  return sortModels(all.filter((m) => m.active));
}

// แอดมิน: ทุกแบบ (รวมที่ปิดอยู่) เรียงตามลำดับ
export async function getAllModels(): Promise<AdminModel[]> {
  return sortModels(await buildModels());
}
