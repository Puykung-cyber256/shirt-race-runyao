import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, expectedToken } from "@/lib/auth";

export async function POST(req: Request) {
  const { password } = (await req.json()) as { password?: string };
  const pw = process.env.ADMIN_PASSWORD;

  if (!pw) {
    return NextResponse.json(
      { ok: false, message: "ยังไม่ได้ตั้งค่า ADMIN_PASSWORD" },
      { status: 500 }
    );
  }
  if (!password || password !== pw) {
    return NextResponse.json(
      { ok: false, message: "รหัสผ่านไม่ถูกต้อง" },
      { status: 401 }
    );
  }

  const token = expectedToken()!;
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8, // 8 ชั่วโมง
  });

  return NextResponse.json({ ok: true });
}
