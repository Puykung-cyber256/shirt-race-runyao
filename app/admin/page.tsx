"use client";

import { useEffect, useState } from "react";
import { SHIRT } from "@/lib/config";
import type { OrderRow } from "@/lib/types";
import TabButton from "@/components/admin/TabButton";
import SummaryTab from "@/components/admin/SummaryTab";
import PricesTab from "@/components/admin/PricesTab";
import SettingsTab from "@/components/admin/SettingsTab";
import ReceiptModal from "@/components/admin/ReceiptModal";

// หน้าแอดมิน = เปลือกนอก: ตรวจ login + แท็บ + ดึงรายการออเดอร์
// เนื้อหาแต่ละแท็บแยกเป็นคอมโพเนนต์ใน components/admin/
export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState<"summary" | "prices" | "settings">("summary");
  const [receiptOrder, setReceiptOrder] = useState<OrderRow | null>(null); // ออเดอร์ที่กำลังเปิดใบสรุปซ้ำ

  async function loadOrders() {
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/admin/orders", { cache: "no-store" });
      if (res.status === 401) {
        setAuthed(false);
        return;
      }
      const data = await res.json();
      if (!data.ok) throw new Error(data.message || "โหลดข้อมูลไม่สำเร็จ");
      setRows(data.rows as OrderRow[]);
      setAuthed(true);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // ลองโหลดเลย — ถ้า cookie ยังอยู่ก็เข้าได้โดยไม่ต้อง login ใหม่
    (async () => {
      await loadOrders();
      setChecking(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    if (!data.ok) {
      setLoginError(data.message || "เข้าสู่ระบบไม่สำเร็จ");
      return;
    }
    setPassword("");
    setAuthed(true); // เข้าสู่ระบบสำเร็จ → โชว์แดชบอร์ด แม้การโหลดรายการจะล้มเหลว
    await loadOrders();
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthed(false);
    setRows([]);
  }

  if (checking) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center text-gray-500">
        กำลังตรวจสอบ...
      </main>
    );
  }

  // ===== หน้า login =====
  if (!authed) {
    return (
      <main className="mx-auto max-w-sm px-4 py-16">
        <div className="rounded-2xl bg-white p-6 shadow-md">
          <h1 className="mb-4 text-center text-lg font-bold text-brand-accent">
            เข้าสู่ระบบ Admin
          </h1>
          <form onSubmit={handleLogin} className="space-y-3">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="รหัสผ่าน"
              className="w-full rounded-md border border-gray-300 px-3 py-2.5 focus:border-brand focus:outline-none"
            />
            {loginError && (
              <p className="text-sm text-red-600">{loginError}</p>
            )}
            <button
              type="submit"
              className="w-full rounded-lg bg-brand py-3 font-bold text-white hover:bg-brand-dark"
            >
              เข้าสู่ระบบ
            </button>
          </form>
        </div>
      </main>
    );
  }

  // ===== dashboard =====
  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-5 flex items-center justify-between">
        <h1 className="text-xl font-bold text-brand-accent">
          สรุปยอดสั่งเสื้อ — {SHIRT.brandName}
        </h1>
        <div className="flex gap-2">
          <button
            onClick={loadOrders}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50"
          >
            รีเฟรช
          </button>
          <button
            onClick={handleLogout}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50"
          >
            ออกจากระบบ
          </button>
        </div>
      </div>

      {/* แท็บสลับ สรุปยอด / แบบเสื้อ & ราคา / เปิด-ปิดรับออเดอร์ */}
      <div className="mb-5 flex gap-2 border-b border-gray-200">
        <TabButton
          active={tab === "summary"}
          onClick={() => setTab("summary")}
          label="สรุปยอด"
        />
        <TabButton
          active={tab === "prices"}
          onClick={() => setTab("prices")}
          label="แบบเสื้อ & ราคา"
        />
        <TabButton
          active={tab === "settings"}
          onClick={() => setTab("settings")}
          label="เปิด/ปิดรับออเดอร์"
        />
      </div>

      {tab === "prices" ? (
        <PricesTab />
      ) : tab === "settings" ? (
        <SettingsTab />
      ) : (
        <SummaryTab
          rows={rows}
          loading={loading}
          loadError={loadError}
          onOpenReceipt={setReceiptOrder}
        />
      )}

      {receiptOrder && (
        <ReceiptModal
          order={receiptOrder}
          onClose={() => setReceiptOrder(null)}
        />
      )}
    </main>
  );
}
