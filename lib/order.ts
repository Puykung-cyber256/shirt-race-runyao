import type { OrderPiece } from "./types";
import { SHIRT } from "./config";

// จัดลำดับไซส์ตาม config (ใช้เรียงผลสรุป)
const sizeOrder = (s: string) => {
  const i = SHIRT.sizes.indexOf(s);
  return i === -1 ? 999 : i;
};

export type ModelGroup = {
  modelId: string;
  modelName: string;
  qty: number;
  unitPrice: number; // ราคาต่อตัวของแบบนี้
  subtotal: number; // ยอดย่อย = qty × unitPrice
  // จำนวนแยกตามไซส์ เช่น [{size:"M",count:2},...]
  bySize: { size: string; count: number }[];
  // ข้อความ เช่น "M×2, L×1"
  detail: string;
};

// จัดกลุ่มชิ้นเสื้อตามแบบ + นับไซส์
export function groupPieces(pieces: OrderPiece[]): ModelGroup[] {
  const map = new Map<string, ModelGroup>();
  for (const p of pieces) {
    if (!map.has(p.modelId)) {
      map.set(p.modelId, {
        modelId: p.modelId,
        modelName: p.modelName,
        qty: 0,
        unitPrice: p.price ?? 0,
        subtotal: 0,
        bySize: [],
        detail: "",
      });
    }
    const g = map.get(p.modelId)!;
    g.qty += 1;
    if (typeof p.price === "number") g.unitPrice = p.price;
    const sz = g.bySize.find((x) => x.size === p.size);
    if (sz) sz.count += 1;
    else g.bySize.push({ size: p.size, count: 1 });
  }
  const groups = Array.from(map.values());
  for (const g of groups) {
    g.subtotal = g.qty * g.unitPrice;
    g.bySize.sort((a, b) => sizeOrder(a.size) - sizeOrder(b.size));
    g.detail = g.bySize.map((x) => `${x.size}×${x.count}`).join(", ");
  }
  // เรียงตามลำดับแบบใน config
  groups.sort(
    (a, b) =>
      SHIRT.models.findIndex((m) => m.id === a.modelId) -
      SHIRT.models.findIndex((m) => m.id === b.modelId)
  );
  return groups;
}

// ข้อความสรุปทั้งออเดอร์ (บรรทัดเดียว) เช่น
// "เสื้อแขนสั้น สีแดง: M×2, L×1 | เสื้อกล้าม สีแดง: XL×1"
export function piecesToText(pieces: OrderPiece[]): string {
  return groupPieces(pieces)
    .map((g) => `${g.modelName}: ${g.detail}`)
    .join(" | ");
}

export function formatBaht(n: number): string {
  return n.toLocaleString("th-TH");
}
