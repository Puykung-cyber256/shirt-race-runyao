import { NextResponse } from "next/server";
import { SHIRT } from "@/lib/config";
import { piecesToText } from "@/lib/order";
import { callAppsScript } from "@/lib/appsScript";
import { getModelsWithPrice } from "@/lib/catalog";
import { getOrderSettings } from "@/lib/settings";
import type { OrderPayload, OrderPiece } from "@/lib/types";

type AppsScriptCreateResult = {
  status: "success" | "error";
  orderId?: string;
  timestamp?: string;
  slipUrl?: string;
  message?: string;
};

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as OrderPayload;
    const { customerName, phone, pieces, paymentMethod, slipBase64 } = body;

    // กันรับออเดอร์เมื่อแอดมินปิดรับ (เช็คฝั่ง server เสมอ ไม่เชื่อ client)
    const settings = await getOrderSettings();
    if (!settings.ordersOpen) {
      return NextResponse.json(
        {
          status: "error",
          closed: true,
          message:
            settings.closedMessage?.trim() || "ขณะนี้ปิดรับออเดอร์ชั่วคราว",
        },
        { status: 403 }
      );
    }

    // ตรวจความถูกต้องฝั่ง server
    if (!customerName?.trim() || !phone?.trim()) {
      return NextResponse.json(
        { status: "error", message: "ข้อมูลผู้สั่งไม่ครบ" },
        { status: 400 }
      );
    }
    if (!Array.isArray(pieces) || pieces.length === 0) {
      return NextResponse.json(
        { status: "error", message: "ไม่มีรายการเสื้อ" },
        { status: 400 }
      );
    }
    // ดึงแบบเสื้อพร้อมราคาปัจจุบันจาก Sheet (ไม่เชื่อราคาจาก client)
    const models = await getModelsWithPrice();
    const modelById = new Map(models.map((m) => [m.id, m]));
    const validSizes = new Set(SHIRT.sizes);
    const clean: OrderPiece[] = [];
    for (const p of pieces) {
      const model = modelById.get(p.modelId);
      if (!model || !validSizes.has(p.size)) {
        return NextResponse.json(
          { status: "error", message: "ข้อมูลแบบเสื้อหรือไซส์ไม่ถูกต้อง" },
          { status: 400 }
        );
      }
      const price = model.price ?? SHIRT.pricePerShirt;
      clean.push({ modelId: p.modelId, modelName: model.name, size: p.size, price });
    }

    // คำนวณยอดฝั่ง server ตามราคาต่อแบบ (ไม่เชื่อค่าจาก client)
    const totalQty = clean.length;
    const totalAmount = clean.reduce(
      (sum, p) => sum + (p.price ?? SHIRT.pricePerShirt),
      0
    );

    const result = await callAppsScript<AppsScriptCreateResult>({
      action: "create",
      customerName: customerName.trim(),
      phone: phone.trim(),
      itemsText: piecesToText(clean),
      itemsJson: JSON.stringify(clean),
      totalQty,
      totalAmount,
      paymentMethod,
      slipBase64: paymentMethod === "โอนเงิน" ? slipBase64 || "" : "",
    });

    if (result.status !== "success") {
      return NextResponse.json(
        { status: "error", message: result.message || "บันทึกไม่สำเร็จ" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      status: "success",
      orderId: result.orderId,
      slipUrl: result.slipUrl,
      timestamp: result.timestamp,
      totalQty,
      totalAmount,
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "error",
        message: err instanceof Error ? err.message : "เกิดข้อผิดพลาด",
      },
      { status: 500 }
    );
  }
}
