import { toPng } from "html-to-image";

// แปลง DOM element เป็นรูป PNG → คืนทั้ง dataUrl และ blob
export async function nodeToPng(
  node: HTMLElement
): Promise<{ dataUrl: string; blob: Blob }> {
  const dataUrl = await toPng(node, {
    pixelRatio: 2,
    backgroundColor: "#ffffff",
    cacheBust: true,
  });
  const blob = await (await fetch(dataUrl)).blob();
  return { dataUrl, blob };
}

// เปิดผ่าน in-app browser (LINE / Facebook / IG ฯลฯ) ที่มักบล็อกการดาวน์โหลดไหม
export function isInAppBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /\bLine\b|FBAN|FBAV|FB_IAB|Instagram|Messenger|MicroMessenger|; wv\)/i.test(
    ua
  );
}

// ตรวจระบบปฏิบัติการมือถือ — ใช้เลือกคำแนะนำ "เปิดในเบราว์เซอร์"
// เพราะตำแหน่งปุ่มของ LINE in-app browser บน Android/iOS อยู่คนละที่
export function getMobileOS(): "ios" | "android" | "other" {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "other";
}

// เปิดผ่าน in-app browser ของ LINE โดยเฉพาะไหม — เฉพาะ LINE เท่านั้นที่รองรับ
// พารามิเตอร์ ?openExternalBrowser=1 เพื่อเด้งออกเบราว์เซอร์ภายนอก
export function isLineBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /\bLine\b/i.test(navigator.userAgent || "");
}

