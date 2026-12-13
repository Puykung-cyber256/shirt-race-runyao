// ชนิดข้อมูลที่ใช้ร่วมกันทั้งแอป

// เสื้อ 1 ตัว (ระบุแบบ + ไซส์)
export type OrderPiece = {
  modelId: string;
  modelName: string;
  size: string;
  price?: number; // ราคาต่อตัว ณ ตอนสั่ง (คำนวณฝั่ง server เพื่อให้ใบสรุปแยกยอดได้)
};

// payload ที่ส่งจากฟอร์ม → /api/order → Apps Script
export type OrderPayload = {
  customerName: string;
  phone: string;
  pieces: OrderPiece[];
  paymentMethod: string; // PAYMENT.TRANSFER | PAYMENT.CASH
  slipBase64?: string; // dataURL (เฉพาะเมื่อโอนเงิน)
};

// ผลลัพธ์หลังบันทึกออเดอร์สำเร็จ
export type OrderResult = {
  status: "success" | "error";
  orderId?: string;
  slipUrl?: string;
  totalQty?: number;
  totalAmount?: number;
  timestamp?: string;
  message?: string;
  closed?: boolean; // true เมื่อถูกปฏิเสธเพราะปิดรับออเดอร์
  soldOut?: boolean; // true เมื่อถูกปฏิเสธเพราะจำนวนคงเหลือไม่พอ
};

// ออเดอร์ที่บันทึกสำเร็จแล้ว (เก็บชั่วคราวใน sessionStorage เพื่อโชว์หน้า success)
export type CompletedOrder = {
  orderId: string;
  customerName: string;
  phone: string;
  pieces: OrderPiece[];
  totalQty: number;
  totalAmount: number;
  paymentMethod: string;
  timestamp: string; // ISO string
};

// 1 แถวออเดอร์ที่อ่านกลับมาแสดงในหน้า Admin
export type OrderRow = {
  timestamp: string;
  orderId: string;
  customerName: string;
  phone: string;
  itemsText: string;
  pieces: OrderPiece[];
  totalQty: number;
  paymentMethod: string;
  totalAmount: number;
  slipUrl: string;
  status: string;
};
