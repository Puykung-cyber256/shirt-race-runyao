"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { CompletedOrder } from "@/lib/types";
import ReceiptCard from "@/components/ReceiptCard";
import { nodeToPng, isInAppBrowser, getMobileOS } from "@/lib/receipt";

type MobileOS = "ios" | "android" | "other";

// คำแนะนำ "เปิดในเบราว์เซอร์" — ตำแหน่งปุ่มเมนูของ LINE in-app browser ต่างกันตาม
// ระบบ (Android/iOS) + รุ่นเครื่อง + เวอร์ชัน LINE บางรุ่นปุ่มอยู่ "บน" บางรุ่นอยู่
// "ล่าง" จึงบอก "ทั้งบน-ล่าง" + ลิสต์ไอคอนที่เป็นไปได้ และย้ำให้มองหาที่ขอบจอ
function OpenInBrowserHint({ os }: { os: MobileOS }) {
  if (os === "ios") {
    return (
      <>
        แตะปุ่มเมนูของ LINE — ไอคอน{" "}
        <span className="font-semibold">⋯</span> หรือ{" "}
        <span className="font-semibold">↗ (แชร์)</span> ที่{" "}
        <span className="font-semibold">ขอบจอ</span> (ส่วนใหญ่อยู่{" "}
        <span className="font-semibold">ล่างขวา</span> บางรุ่น/บางเวอร์ชันอยู่{" "}
        <span className="font-semibold">บนขวา</span>) → เลือก{" "}
        <span className="font-semibold">“เปิดใน Safari”</span> หรือ{" "}
        <span className="font-semibold">“เปิดในเบราว์เซอร์”</span>
      </>
    );
  }
  if (os === "android") {
    return (
      <>
        แตะปุ่มเมนูของ LINE — ไอคอน{" "}
        <span className="font-semibold">⋮</span> หรือ{" "}
        <span className="font-semibold">⋯</span> ที่{" "}
        <span className="font-semibold">ขอบจอ</span> (ส่วนใหญ่อยู่{" "}
        <span className="font-semibold">บนขวา</span> บางรุ่นอยู่{" "}
        <span className="font-semibold">ล่างขวา</span>) → เลือก{" "}
        <span className="font-semibold">“เปิดในเบราว์เซอร์”</span> หรือ{" "}
        <span className="font-semibold">“เปิดด้วยแอปอื่น”</span>
      </>
    );
  }
  // ไม่ทราบระบบ — บอกให้มองหาทั้งบนและล่าง ครอบคลุมทั้ง iPhone/Android
  return (
    <>
      มองหาปุ่มเมนูของ LINE — ไอคอน{" "}
      <span className="font-semibold">⋮ / ⋯ / ↗</span> ที่{" "}
      <span className="font-semibold">ขอบจอ</span> (ลองดูทั้ง{" "}
      <span className="font-semibold">บนขวา</span> และ{" "}
      <span className="font-semibold">ล่างขวา</span>) → เลือก{" "}
      <span className="font-semibold">“เปิดในเบราว์เซอร์”</span> หรือ{" "}
      <span className="font-semibold">“เปิดใน Safari”</span>
      <br />
      <span className="opacity-80">
        (iPhone ปุ่มมักอยู่ด้านล่าง · Android มักอยู่ด้านบน)
      </span>
    </>
  );
}

export default function SuccessPage() {
  const [order, setOrder] = useState<CompletedOrder | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("ใบสรุปออเดอร์.png");
  const [saveMsg, setSaveMsg] = useState("");
  const [inApp, setInApp] = useState(false);
  const [os, setOs] = useState<MobileOS>("other");
  const receiptRef = useRef<HTMLDivElement>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("lastOrder");
      if (raw) setOrder(JSON.parse(raw) as CompletedOrder);
    } catch {
      /* ignore */
    }
    setInApp(isInAppBrowser());
    setOs(getMobileOS());
    setLoaded(true);
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  async function handleDownload() {
    if (!receiptRef.current || !order) return;
    setSaving(true);
    setSaveMsg("");
    try {
      const { blob } = await nodeToPng(receiptRef.current);
      const name = `ออเดอร์_${order.orderId}_${order.customerName}.png`;
      // สร้าง blob URL (ใช้ซ้ำทั้งดาวน์โหลด + แสดงรูป) — เซฟบน Android/LINE ได้ดีกว่า data URL
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const objectUrl = URL.createObjectURL(blob);
      urlRef.current = objectUrl;

      // ไม่เด้งเมนูแชร์ — โชว์รูป + ปุ่มดาวน์โหลดให้แตะเองด้านล่างเลย
      setFileName(name);
      setPngUrl(objectUrl);
      setSaveMsg("แตะปุ่มเขียวด้านล่างเพื่อดาวน์โหลด หรือกดค้างที่รูปเพื่อเซฟ");
    } catch {
      setSaveMsg("สร้างรูปไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) return null;

  if (!order) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10 text-center">
        <p className="text-gray-600">ไม่พบข้อมูลออเดอร์</p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-lg bg-brand px-5 py-2.5 font-semibold text-white"
        >
          กลับไปหน้าสั่งเสื้อ
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <div className="mb-5 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl text-green-600">
          ✓
        </div>
        <h1 className="text-xl font-bold text-gray-800">สั่งซื้อสำเร็จ!</h1>
        <p className="text-sm text-gray-500">
          บันทึกออเดอร์เรียบร้อยแล้ว ขอบคุณค่ะ
        </p>
      </div>

      {/* แจ้งเตือนเมื่อเปิดผ่านแอป LINE — ให้ไปเปิดในเบราว์เซอร์เพื่อบันทึกรูป */}
      {inApp && (
        <div className="mx-auto mb-5 max-w-[360px] rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-800">
          <p className="mb-1 flex items-center gap-2 font-bold">
            <span>📱</span> กำลังเปิดในแอป LINE
          </p>
          <p className="text-sm leading-relaxed">
            วิธีบันทึกใบสรุปที่ใช้ได้ทุกเครื่อง: กดปุ่ม{" "}
            <span className="font-semibold">“บันทึกใบสรุปเป็นรูป”</span> ด้านล่าง
            แล้ว <span className="font-semibold">กดค้างที่รูป → “บันทึกรูปภาพ”</span>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-amber-700">
            ถ้ายังเซฟไม่ได้ ให้เปิดในเบราว์เซอร์ก่อน:
            <br />
            <OpenInBrowserHint os={os} />
          </p>
        </div>
      )}

      {/* ใบสรุป (ใช้เป็นภาพที่ดาวน์โหลด) */}
      <div className="flex justify-center">
        <ReceiptCard ref={receiptRef} order={order} />
      </div>

      <div className="mx-auto mt-6 flex max-w-[360px] flex-col gap-2">
        <button
          onClick={handleDownload}
          disabled={saving}
          className="w-full rounded-lg bg-brand py-3 font-bold text-white transition hover:bg-brand-dark disabled:bg-gray-400"
        >
          {saving ? "กำลังสร้างรูป..." : "📥 บันทึกใบสรุปเป็นรูป (PNG)"}
        </button>
        <Link
          href="/"
          className="w-full rounded-lg border border-gray-300 bg-white py-3 text-center font-semibold text-gray-700 transition hover:bg-gray-50"
        >
          สั่งเพิ่มอีกออเดอร์
        </Link>
      </div>

      {/* ช่องทางเซฟสำรอง (สำคัญสำหรับ LINE/Android): ปุ่มดาวน์โหลด + รูปให้กดค้าง */}
      {pngUrl && (
        <div className="mx-auto mt-5 max-w-[360px]">
          {saveMsg && (
            <p className="mb-2 rounded-lg bg-green-50 px-3 py-2 text-center text-sm text-green-700">
              {saveMsg}
            </p>
          )}
          <div className="rounded-xl border border-dashed border-brand/50 bg-orange-50/40 p-3 text-center">
            {/* ปุ่มดาวน์โหลดที่ผู้ใช้แตะเอง — เวิร์กกับ Android/LINE */}
            <a
              href={pngUrl}
              download={fileName}
              className="mb-3 block w-full rounded-lg bg-green-600 py-2.5 font-bold text-white hover:bg-green-700"
            >
              ⬇ แตะเพื่อดาวน์โหลดรูป
            </a>
            <p className="mb-2 text-xs font-medium text-brand-accent">
              หรือ กดค้างที่รูป แล้วเลือก “บันทึกรูปภาพ”
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pngUrl}
              alt="ใบสรุปการสั่งซื้อ"
              className="mx-auto w-full rounded-lg border border-gray-200"
            />
            {inApp && (
              <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-left text-xs text-amber-700">
                ยังเซฟไม่ได้? <OpenInBrowserHint os={os} /> แล้วกดดาวน์โหลดอีกครั้ง
                จะเซฟได้แน่นอน
              </p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
