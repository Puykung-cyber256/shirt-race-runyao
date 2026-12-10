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

