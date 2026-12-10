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

type SaveResult = "shared" | "downloaded" | "manual";

// พยายามบันทึก/แชร์รูปอัตโนมัติ — คืนค่าวิธีที่สำเร็จ
// หมายเหตุ: ไม่ว่าได้ผลแบบไหน หน้า success จะโชว์ปุ่มดาวน์โหลด + รูปให้เซฟเองไว้เสมอ
export async function saveImage(
  objectUrl: string,
  blob: Blob,
  filename: string
): Promise<SaveResult> {
  const name = filename.endsWith(".png") ? filename : `${filename}.png`;
  const file = new File([blob], name, { type: "image/png" });
  const nav = navigator as Navigator & {
    canShare?: (data?: { files?: File[] }) => boolean;
    share?: (data?: { files?: File[]; title?: string }) => Promise<void>;
  };

  // 1) Web Share API — ดีสุดบนมือถือ (ลองแม้ canShare จะไม่มี เพราะบาง WebView มี share แต่ไม่มี canShare)
  if (nav.share) {
    try {
      if (!nav.canShare || nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], title: name });
        return "shared";
      }
    } catch {
      // ผู้ใช้ยกเลิก หรือไม่สำเร็จ → ไปวิธีถัดไป
    }
  }

  // 2) ดาวน์โหลดผ่าน blob URL — ได้ผลบน Android รวมถึง in-app browser ของ LINE
  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return "downloaded";
  } catch {
    // ไปวิธีถัดไป
  }

  // 3) ให้ผู้ใช้แตะปุ่มดาวน์โหลด/กดค้างที่รูปเอง
  return "manual";
}
