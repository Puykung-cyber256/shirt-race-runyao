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

// พยายามบันทึก/แชร์รูป — คืนค่าวิธีที่สำเร็จ ("manual" = ให้ผู้ใช้กดค้างที่รูปเอง)
export async function saveImage(
  dataUrl: string,
  blob: Blob,
  filename: string
): Promise<SaveResult> {
  const name = filename.endsWith(".png") ? filename : `${filename}.png`;
  const file = new File([blob], name, { type: "image/png" });
  const nav = navigator as Navigator & {
    canShare?: (data?: { files?: File[] }) => boolean;
    share?: (data?: { files?: File[]; title?: string }) => Promise<void>;
  };

  // 1) Web Share API — ดีสุดบนมือถือ/ใน LINE (เปิดเมนูแชร์ → บันทึกรูปภาพ)
  if (nav.canShare && nav.share && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: name });
      return "shared";
    } catch {
      // ผู้ใช้ยกเลิก หรือไม่สำเร็จ → ไปวิธีถัดไป
    }
  }

  // 2) ดาวน์โหลดปกติ — ใช้ได้บนเบราว์เซอร์จริง แต่มัก "เงียบ" ใน in-app browser
  if (!isInAppBrowser()) {
    try {
      const link = document.createElement("a");
      link.download = name;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      link.remove();
      return "downloaded";
    } catch {
      // ไปวิธีถัดไป
    }
  }

  // 3) ให้ผู้ใช้กดค้างที่รูปเพื่อบันทึกเอง (ทำงานได้เสมอแม้ใน LINE)
  return "manual";
}
