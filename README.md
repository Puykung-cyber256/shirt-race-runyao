# เว็บสั่งเสื้อ RUNยาว

เว็บแอปรับออเดอร์เสื้อ (Next.js + Vercel) บันทึกลง Google Sheet และอัปสลิปขึ้น Google Drive
ผ่าน Google Apps Script

## ฟีเจอร์

- เลือกแบบเสื้อ 3 แบบ (เลือกได้หลายแบบ) → ใส่จำนวน → เลือกไซส์ทีละตัว (SS–5XL)
- คำนวณยอดรวมอัตโนมัติ (ราคาแยกตามแต่ละแบบ)
- ชำระเงิน: โอน (แนบสลิป) / เงินสด
- ลูกค้าโหลดใบสรุปออเดอร์เป็นรูป PNG ไว้เป็นหลักฐาน
- หน้า Admin (`/admin`) ล็อกด้วยรหัสผ่าน — สรุปยอดตามแบบ/ไซส์/เงิน + รายออเดอร์ + ลิงก์สลิป
- หน้า Admin แท็บ **ตั้งราคาเสื้อ** — แก้ราคาแยกตามแบบได้เอง (เก็บในชีต `Prices` ของ Google Sheet)

## เริ่มใช้งาน (dev)

```bash
npm install
cp .env.example .env.local   # แล้วแก้ค่าให้ถูก
npm run dev
```

เปิด http://localhost:3000 (หน้า Admin: http://localhost:3000/admin)

## ค่าที่ต้องตั้ง (Environment Variables)

| ตัวแปร                | ความหมาย                                   |
| --------------------- | ------------------------------------------ |
| `APPS_SCRIPT_URL`     | URL ของ Apps Script Web App (ลงท้าย /exec) |
| `APPS_SCRIPT_SECRET`  | secret ร่วมกับ Apps Script (`SECRET`)      |
| `ADMIN_PASSWORD`      | รหัสผ่านเข้าหน้า `/admin`                   |

ตั้งค่าหลังบ้าน Google: ดู [`apps-script/README.md`](./apps-script/README.md)

## สิ่งที่ต้องแก้ก่อนใช้งานจริง

ในไฟล์ [`lib/config.ts`](./lib/config.ts):

- `pricePerShirt` — ราคาต่อตัว **ค่าตั้งต้น** (ใช้เมื่อยังไม่ได้ตั้งราคาแยกตามแบบในหน้า Admin)
- `payment` — เลขบัญชี/ชื่อบัญชี/พร้อมเพย์จริง

> ราคาแยกตามแบบตั้งได้จากหน้า `/admin` → แท็บ "ตั้งราคาเสื้อ" (ต้อง Deploy `apps-script/Code.gs` เวอร์ชันใหม่ก่อน)

## Deploy (Vercel)

1. push ขึ้น GitHub → import ที่ https://vercel.com
2. ใส่ Environment Variables 3 ตัวข้างบน
3. Settings → Domains → เพิ่ม subdomain แล้วตั้ง DNS ตามที่ Vercel บอก

## โครงสร้าง

```
app/            หน้าเว็บ + API routes
  page.tsx        หน้าสั่งเสื้อ
  success/        หน้าสั่งสำเร็จ + ปุ่มโหลดใบสรุป PNG
  admin/          หน้า Admin
  api/            order, admin/login, admin/logout, admin/orders
components/      ShirtCard, SlipUpload, ReceiptCard
lib/             config, types, order, receipt, auth, appsScript
apps-script/     Code.gs + คู่มือตั้งค่า Google
public/          logo.jpg + รูปเสื้อ
```
