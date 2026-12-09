// เรียก Google Apps Script Web App (ฝั่ง server เท่านั้น — secret ไม่หลุดไป client)

export async function callAppsScript<T = unknown>(
  payload: Record<string, unknown>
): Promise<T> {
  const url = process.env.APPS_SCRIPT_URL;
  const secret = process.env.APPS_SCRIPT_SECRET;
  if (!url || !secret) {
    throw new Error(
      "ยังไม่ได้ตั้งค่า APPS_SCRIPT_URL / APPS_SCRIPT_SECRET ใน environment"
    );
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, secret }),
    redirect: "follow",
    cache: "no-store",
  });

  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      `Apps Script ตอบกลับไม่ใช่ JSON (HTTP ${res.status}): ${text.slice(0, 200)}`
    );
  }
}
