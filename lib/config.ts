// ===================================================================
//  ⭐ ไฟล์ตั้งค่าส่วนกลาง — แก้ค่าต่าง ๆ ที่นี่ที่เดียว
//  (ราคา / แบบเสื้อ / ไซส์ / ข้อมูลบัญชีโอนเงิน / โลโก้)
// ===================================================================

export type ShirtModel = {
  id: string;
  name: string;
  front: string; // path รูปด้านหน้า (ใน /public)
  back: string; // path รูปด้านหลัง
  price?: number; // ราคาต่อตัว (บาท) — ถ้าไม่ระบุใช้ pricePerShirt เป็นค่าตั้งต้น
};

export const SHIRT = {
  // ราคาต่อตัว (บาท) — ค่าตั้งต้น ใช้เมื่อยังไม่ได้ตั้งราคาแยกตามแบบในหน้า Admin
  pricePerShirt: 200,

  // ชื่อร้าน/งาน (แสดงหัวเว็บ + ใบสรุป)
  brandName: "เสื้อวิ่ง RUNยาว",

  // แบบเสื้อ (ติ๊กเลือกได้หลายแบบในออเดอร์เดียว)
  models: [
    {
      id: "shirt1",
      name: "เสื้อแขนสั้น สีขาว-น้ำเงิน",
      front: "/shirts/shirt1-front.jpg",
      back: "/shirts/shirt1-back.jpg",
    },
    {
      id: "shirt2",
      name: "เสื้อแขนสั้น สีแดง",
      front: "/shirts/shirt2-front.jpg",
      back: "/shirts/shirt2-back.jpg",
    },
    {
      id: "shirt3",
      name: "เสื้อกล้าม สีแดง",
      front: "/shirts/shirt3-front.jpg",
      back: "/shirts/shirt3-back.jpg",
    },
  ] as ShirtModel[],

  // ไซส์ให้เลือก (เรียงตามที่จะแสดงในดรอปดาวน์)
  sizes: ["SS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],

  // จำนวนสูงสุดต่อแบบ/ต่อออเดอร์
  maxQtyPerModel: 30,

  // ข้อมูลบัญชีสำหรับโอนเงิน (แสดงเมื่อเลือก "โอนเงิน")
  payment: {
    promptpay: "", // เบอร์/เลขพร้อมเพย์ (เว้นว่างไว้ได้ถ้าไม่ใช้)
    bankName: "ธ.ก.ส.",
    bankAccount: "020-2-255740-62",
    accountName: "ชมรมวิ่งแปลงยาว",
  },

  // โลโก้หัวเว็บ
  logo: "/logo.jpg",
};

// ค่าวิธีชำระเงิน (ใช้เป็นค่ามาตรฐานทั่วทั้งแอป)
export const PAYMENT = {
  TRANSFER: "โอนเงิน",
  CASH: "เงินสด",
} as const;
