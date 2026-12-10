# ตั้งค่า Google Apps Script (หลังบ้าน Sheet + Drive)

ทำครั้งเดียว ใช้บัญชี Google ที่ต้องการให้ข้อมูล/รูปไปเก็บ

## 1) สร้าง Google Sheet
1. ไปที่ https://sheets.google.com สร้างสเปรดชีตใหม่ 1 ไฟล์ (เว้นว่างไว้ได้)
2. คัดลอก **Sheet ID** จาก URL:
   `https://docs.google.com/spreadsheets/d/`**`<SHEET_ID>`**`/edit`
   > หัวตารางจะถูกสร้างอัตโนมัติเมื่อมีออเดอร์แรกเข้ามา
   > และชีต **`Prices`** (เก็บราคาเสื้อแยกตามแบบ) จะถูกสร้างอัตโนมัติเมื่อแอดมินบันทึกราคาครั้งแรก

## 2) สร้างโฟลเดอร์ Drive สำหรับเก็บสลิป
1. ไปที่ https://drive.google.com สร้างโฟลเดอร์ใหม่ (เช่น "สลิปเสื้อ RUNยาว")
2. เปิดโฟลเดอร์ แล้วคัดลอก **Folder ID** จาก URL:
   `https://drive.google.com/drive/folders/`**`<FOLDER_ID>`**

## 3) สร้างสคริปต์
1. ไปที่ https://script.google.com → **New project**
2. ลบโค้ดเดิมในไฟล์ `Code.gs` แล้ววางเนื้อหาจาก [`Code.gs`](./Code.gs) ในโฟลเดอร์นี้
3. กดบันทึก (ไอคอนแผ่นดิสก์)

## 4) ตั้งค่า Script Properties
1. ไอคอนเฟือง **Project Settings** (ซ้ายมือ)
2. เลื่อนลงไปหัวข้อ **Script Properties** → **Add script property** ทีละตัว:

| Property   | Value                                                    |
| ---------- | -------------------------------------------------------- |
| `SHEET_ID` | Sheet ID จากข้อ 1                                         |
| `FOLDER_ID`| Folder ID จากข้อ 2                                        |
| `SECRET`   | สตริงลับยาว ๆ (สุ่มเอง) — ต้องตรงกับ `APPS_SCRIPT_SECRET` |

> วิธีสุ่ม SECRET: ใช้ตัวอักษร/ตัวเลขยาว ~32 ตัว เช่นจาก https://www.random.org/strings/

## 5) Deploy เป็น Web App
1. ปุ่ม **Deploy** (ขวาบน) → **New deployment**
2. ไอคอนเฟือง → เลือกชนิด **Web app**
3. ตั้งค่า:
   - **Execute as:** `Me` (อีเมลคุณ)
   - **Who has access:** `Anyone`
4. กด **Deploy** → อนุญาตสิทธิ์ (กด Advanced → Go to project ถ้ามีเตือน)
5. คัดลอก **Web app URL** (ลงท้ายด้วย `/exec`) → เอาไปใส่ `APPS_SCRIPT_URL` ฝั่ง Next.js

## 6) ทดสอบ
เปิด Web app URL ในเบราว์เซอร์ ควรเห็น:
```json
{ "status": "ok", "message": "Runyao order backend is running" }
```

## อัปเดตโค้ดภายหลัง
ถ้าแก้ `Code.gs` แล้ว ต้อง **Deploy → Manage deployments → แก้ไข (ดินสอ) → Version: New version → Deploy**
เพื่อให้ URL เดิมใช้โค้ดใหม่ (URL ไม่เปลี่ยน)

> **ฟีเจอร์ตั้งราคาจากหน้า Admin:** ต้องวาง `Code.gs` เวอร์ชันใหม่ (ที่มี action `listPrices`/`savePrices`)
> แล้ว Deploy เวอร์ชันใหม่ตามขั้นตอนข้างบน ระบบจะสร้างชีต `Prices` ให้เองเมื่อกดบันทึกราคาครั้งแรก

## เชื่อมกับ Next.js
ใส่ค่าในไฟล์ `.env.local` (และใน Vercel → Project Settings → Environment Variables):
```
APPS_SCRIPT_URL=<Web app URL จากข้อ 5>
APPS_SCRIPT_SECRET=<ค่าเดียวกับ SECRET>
ADMIN_PASSWORD=<รหัสผ่านหน้า /admin>
```
