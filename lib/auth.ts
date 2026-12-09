import crypto from "crypto";

export const ADMIN_COOKIE = "admin_session";

// token ที่คาดหวังใน cookie = hash ของรหัสผ่าน admin
// (ไม่เก็บรหัสผ่านตรง ๆ ใน cookie)
export function expectedToken(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return null;
  return crypto.createHash("sha256").update(`runyao-admin:${pw}`).digest("hex");
}

// เทียบ token แบบ constant-time
export function tokenMatches(token: string | undefined): boolean {
  const expected = expectedToken();
  if (!expected || !token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
