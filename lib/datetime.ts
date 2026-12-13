// ฟังก์ชันช่วยเรื่องวันเวลา (ใช้ร่วมกันในหน้าแอดมิน)

// วันเวลาแบบสั้น (ไทย) สำหรับตารางออเดอร์
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" });
}

// YYYY-MM-DD ตามเวลาท้องถิ่น (ใช้เทียบกับ <input type="date">)
export function localDateStr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// ===== แปลงเวลาไทย <-> epoch ms (สำหรับตั้งเวลาเปิด-ปิดรับออเดอร์) =====

// epoch ms → ค่าใส่ใน <input type="datetime-local"> (เวลาไทย ไม่ขึ้นกับ TZ ของเครื่อง)
export function msToLocalInput(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return "";
  const n = Number(ms);
  if (!Number.isFinite(n)) return "";
  return new Date(n + 7 * 3600 * 1000).toISOString().slice(0, 16);
}

// ค่าจาก datetime-local (ตีความเป็นเวลาไทย) → epoch ms
export function localInputToMs(v: string): number | "" {
  if (!v) return "";
  const ms = Date.parse(v + ":00+07:00");
  return Number.isFinite(ms) ? ms : "";
}

// epoch ms → ข้อความวันเวลาไทยแบบอ่านง่าย
export function fmtThaiMs(ms: number): string {
  return new Date(ms).toLocaleString("th-TH", {
    timeZone: "Asia/Bangkok",
    dateStyle: "medium",
    timeStyle: "short",
  });
}
