"use client";

import { useEffect, useMemo, useState } from "react";
import { SHIRT, PAYMENT } from "@/lib/config";
import type { OrderRow } from "@/lib/types";
import { formatBaht } from "@/lib/order";
import { exportOrdersToExcel } from "@/lib/excel";

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [tab, setTab] = useState<"summary" | "prices" | "settings">("summary");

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

  // กรองตามช่วงวันที่ (เทียบตามเวลาท้องถิ่น)
  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      const d = localDateStr(r.timestamp);
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    });
  }, [rows, dateFrom, dateTo]);

  function handleExport() {
    const label =
      dateFrom || dateTo
        ? `${dateFrom || "เริ่มต้น"}_ถึง_${dateTo || "ล่าสุด"}`
        : "ทั้งหมด";
    exportOrdersToExcel(filteredRows, label);
  }

  // ===== aggregations =====
  const summary = useMemo(() => {
    const byModel = new Map<string, number>();
    const bySize = new Map<string, number>();
    const matrix = new Map<string, number>(); // key = `${modelId}|${size}`
    let totalShirts = 0;
    let totalRevenue = 0;
    let transferCount = 0;
    let cashCount = 0;

    for (const r of filteredRows) {
      totalRevenue += r.totalAmount;
      if (r.paymentMethod === PAYMENT.TRANSFER) transferCount++;
      else if (r.paymentMethod === PAYMENT.CASH) cashCount++;
      for (const p of r.pieces) {
        totalShirts++;
        byModel.set(p.modelId, (byModel.get(p.modelId) || 0) + 1);
        bySize.set(p.size, (bySize.get(p.size) || 0) + 1);
        const key = `${p.modelId}|${p.size}`;
        matrix.set(key, (matrix.get(key) || 0) + 1);
      }
    }
    return {
      totalOrders: filteredRows.length,
      totalShirts,
      totalRevenue,
      transferCount,
      cashCount,
      byModel,
      bySize,
      matrix,
    };
  }, [filteredRows]);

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

      {/* แท็บสลับ สรุปยอด / ตั้งราคา */}
      <div className="mb-5 flex gap-2 border-b border-gray-200">
        <TabButton
          active={tab === "summary"}
          onClick={() => setTab("summary")}
          label="สรุปยอด"
        />
        <TabButton
          active={tab === "prices"}
          onClick={() => setTab("prices")}
          label="ตั้งราคาเสื้อ"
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
        <>
      {loadError && (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {loadError}
        </p>
      )}
      {loading && <p className="mb-4 text-sm text-gray-500">กำลังโหลด...</p>}

      {/* ตัวกรองวันที่ + ปุ่มดาวน์โหลด Excel */}
      <div className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white p-4">
        <div>
          <label className="mb-1 block text-xs text-gray-500">จากวันที่</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-brand focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-gray-500">ถึงวันที่</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-brand focus:outline-none"
          />
        </div>
        {(dateFrom || dateTo) && (
          <button
            onClick={() => {
              setDateFrom("");
              setDateTo("");
            }}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50"
          >
            ล้างตัวกรอง
          </button>
        )}
        <div className="ml-auto flex items-center gap-3">
          <span className="text-sm text-gray-500">
            แสดง {filteredRows.length} จาก {rows.length} ออเดอร์
          </span>
          <button
            onClick={handleExport}
            disabled={filteredRows.length === 0}
            className="rounded-md bg-green-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-green-700 disabled:bg-gray-300"
          >
            ⬇ ดาวน์โหลด Excel
          </button>
        </div>
      </div>

      {/* การ์ดสรุปยอดรวม */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="จำนวนออเดอร์" value={`${summary.totalOrders}`} />
        <StatCard label="จำนวนเสื้อรวม" value={`${summary.totalShirts} ตัว`} />
        <StatCard
          label="ยอดเงินรวม"
          value={`${formatBaht(summary.totalRevenue)} ฿`}
          highlight
        />
        <StatCard
          label="โอน / เงินสด"
          value={`${summary.transferCount} / ${summary.cashCount}`}
        />
      </div>

      {/* ตารางสรุป แบบ × ไซส์ */}
      <section className="mb-6 overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="bg-orange-50 text-left">
              <th className="px-3 py-2 font-semibold">แบบเสื้อ \ ไซส์</th>
              {SHIRT.sizes.map((s) => (
                <th key={s} className="px-2 py-2 text-center font-semibold">
                  {s}
                </th>
              ))}
              <th className="px-3 py-2 text-center font-semibold">รวม</th>
            </tr>
          </thead>
          <tbody>
            {SHIRT.models.map((m) => (
              <tr key={m.id} className="border-t border-gray-100">
                <td className="px-3 py-2">{m.name}</td>
                {SHIRT.sizes.map((s) => {
                  const n = summary.matrix.get(`${m.id}|${s}`) || 0;
                  return (
                    <td
                      key={s}
                      className={`px-2 py-2 text-center ${
                        n ? "font-semibold text-brand-accent" : "text-gray-300"
                      }`}
                    >
                      {n || "-"}
                    </td>
                  );
                })}
                <td className="px-3 py-2 text-center font-bold">
                  {summary.byModel.get(m.id) || 0}
                </td>
              </tr>
            ))}
            {/* แถวรวมตามไซส์ */}
            <tr className="border-t-2 border-orange-200 bg-orange-50/50">
              <td className="px-3 py-2 font-semibold">รวมตามไซส์</td>
              {SHIRT.sizes.map((s) => (
                <td key={s} className="px-2 py-2 text-center font-semibold">
                  {summary.bySize.get(s) || 0}
                </td>
              ))}
              <td className="px-3 py-2 text-center font-bold text-brand-accent">
                {summary.totalShirts}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* ตารางรายออเดอร์ */}
      <section className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="bg-gray-50 text-left">
              <th className="px-3 py-2 font-semibold">วันเวลา</th>
              <th className="px-3 py-2 font-semibold">ออเดอร์</th>
              <th className="px-3 py-2 font-semibold">ชื่อ</th>
              <th className="px-3 py-2 font-semibold">เบอร์</th>
              <th className="px-3 py-2 font-semibold">รายการ</th>
              <th className="px-3 py-2 text-center font-semibold">ตัว</th>
              <th className="px-3 py-2 text-right font-semibold">ยอด</th>
              <th className="px-3 py-2 font-semibold">ชำระ</th>
              <th className="px-3 py-2 font-semibold">สลิป</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-6 text-center text-gray-400">
                  {rows.length === 0
                    ? "ยังไม่มีออเดอร์"
                    : "ไม่มีออเดอร์ในช่วงวันที่ที่เลือก"}
                </td>
              </tr>
            )}
            {filteredRows.map((r, i) => (
              <tr key={`${r.orderId}-${i}`} className="border-t border-gray-100 align-top">
                <td className="whitespace-nowrap px-3 py-2 text-gray-500">
                  {formatDateTime(r.timestamp)}
                </td>
                <td className="whitespace-nowrap px-3 py-2">{r.orderId}</td>
                <td className="px-3 py-2">{r.customerName}</td>
                <td className="whitespace-nowrap px-3 py-2">{r.phone}</td>
                <td className="px-3 py-2 text-gray-600">{r.itemsText}</td>
                <td className="px-3 py-2 text-center">{r.totalQty}</td>
                <td className="px-3 py-2 text-right">{formatBaht(r.totalAmount)}</td>
                <td className="whitespace-nowrap px-3 py-2">
                  <span
                    className={
                      r.paymentMethod === PAYMENT.TRANSFER
                        ? "text-brand-accent"
                        : "text-gray-600"
                    }
                  >
                    {r.paymentMethod}
                  </span>
                </td>
                <td className="px-3 py-2">
                  {r.slipUrl && r.slipUrl !== "-" ? (
                    <a
                      href={r.slipUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 underline"
                    >
                      ดูสลิป
                    </a>
                  ) : (
                    <span className="text-gray-300">-</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
        </>
      )}
    </main>
  );
}

function TabButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold transition ${
        active
          ? "border-brand text-brand-accent"
          : "border-transparent text-gray-500 hover:text-gray-700"
      }`}
    >
      {label}
    </button>
  );
}

function StatCard({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-4 ${
        highlight ? "border-brand bg-orange-50" : "border-gray-200 bg-white"
      }`}
    >
      <p className="text-xs text-gray-500">{label}</p>
      <p
        className={`mt-1 text-xl font-bold ${
          highlight ? "text-brand-accent" : "text-gray-800"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

// ===== แท็บตั้งราคาเสื้อ =====
function PricesTab() {
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    setLoading(true);
    setErr("");
    try {
      const res = await fetch("/api/catalog", { cache: "no-store" });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message || "โหลดราคาไม่สำเร็จ");
      const next: Record<string, string> = {};
      for (const m of data.models as { id: string; price?: number }[]) {
        next[m.id] = String(m.price ?? SHIRT.pricePerShirt);
      }
      setInputs(next);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSave() {
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const prices = SHIRT.models.map((m) => ({
        modelId: m.id,
        price: Number(inputs[m.id]),
      }));
      const bad = prices.find((p) => !Number.isFinite(p.price) || p.price < 0);
      if (bad) throw new Error("กรุณากรอกราคาเป็นตัวเลขไม่ติดลบให้ครบทุกแบบ");

      const res = await fetch("/api/admin/prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prices }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message || "บันทึกราคาไม่สำเร็จ");
      setMsg("บันทึกราคาเรียบร้อยแล้ว ✓");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-gray-500">กำลังโหลดราคา...</p>;
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
      <h2 className="mb-1 text-base font-bold text-brand-accent">ตั้งราคาเสื้อ</h2>
      <p className="mb-4 text-sm text-gray-500">
        กำหนดราคาต่อตัว (บาท) แยกตามแต่ละแบบ แล้วกดบันทึก
      </p>

      <div className="divide-y divide-gray-100">
        {SHIRT.models.map((m) => (
          <div key={m.id} className="flex items-center gap-3 py-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={m.front}
              alt={m.name}
              className="h-14 w-12 shrink-0 rounded border border-gray-200 bg-white object-contain"
            />
            <span className="flex-1 text-sm font-medium">{m.name}</span>
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={inputs[m.id] ?? ""}
                onChange={(e) =>
                  setInputs((prev) => ({ ...prev, [m.id]: e.target.value }))
                }
                className="w-28 rounded-md border border-gray-300 px-3 py-2 text-right text-sm focus:border-brand focus:outline-none"
              />
              <span className="text-sm text-gray-500">฿</span>
            </div>
          </div>
        ))}
      </div>

      {err && (
        <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">{err}</p>
      )}
      {msg && (
        <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
          {msg}
        </p>
      )}

      <div className="mt-4 flex items-center gap-2">
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-lg bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-dark disabled:bg-gray-300"
        >
          {saving ? "กำลังบันทึก..." : "บันทึกราคา"}
        </button>
        <button
          onClick={load}
          disabled={saving}
          className="rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-600 hover:bg-gray-50"
        >
          โหลดค่าล่าสุด
        </button>
      </div>
    </div>
  );
}

// ===== แท็บเปิด/ปิดรับออเดอร์ =====
function SettingsTab() {
  const [ordersOpen, setOrdersOpen] = useState(true);
  const [closedMessage, setClosedMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    setLoading(true);
    setErr("");
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message || "โหลดการตั้งค่าไม่สำเร็จ");
      setOrdersOpen(data.ordersOpen !== false);
      setClosedMessage(
        typeof data.closedMessage === "string" ? data.closedMessage : ""
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSave() {
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ordersOpen, closedMessage }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message || "บันทึกไม่สำเร็จ");
      setMsg("บันทึกการตั้งค่าเรียบร้อยแล้ว ✓");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-gray-500">กำลังโหลดการตั้งค่า...</p>;
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
      <h2 className="mb-1 text-base font-bold text-brand-accent">
        เปิด/ปิดรับออเดอร์
      </h2>
      <p className="mb-4 text-sm text-gray-500">
        เมื่อปิด ลูกค้าจะยังเห็นหน้าสั่งเสื้ออยู่ แต่กรอกข้อมูลและกดสั่งไม่ได้
        พร้อมแสดงข้อความด้านล่าง
      </p>

      {/* สวิตช์เปิด/ปิด */}
      <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-orange-50/40 px-4 py-3">
        <div>
          <p className="font-semibold">สถานะรับออเดอร์</p>
          <p
            className={`text-sm font-medium ${
              ordersOpen ? "text-green-600" : "text-red-600"
            }`}
          >
            {ordersOpen ? "🟢 เปิดรับอยู่" : "🔴 ปิดรับอยู่"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOrdersOpen((v) => !v)}
          role="switch"
          aria-checked={ordersOpen}
          className={`relative h-7 w-12 shrink-0 rounded-full transition ${
            ordersOpen ? "bg-green-500" : "bg-gray-300"
          }`}
        >
          <span
            className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
              ordersOpen ? "left-[22px]" : "left-0.5"
            }`}
          />
        </button>
      </div>

      {/* ข้อความแจ้งเหตุผล */}
      <label className="mb-1 mt-4 block text-sm font-semibold">
        ข้อความเมื่อปิดรับ (แสดงให้ลูกค้าเห็น)
      </label>
      <textarea
        value={closedMessage}
        onChange={(e) => setClosedMessage(e.target.value)}
        rows={3}
        maxLength={500}
        placeholder="เช่น ปิดปรับปรุงชั่วคราว ยังไม่เปิดรับยอดสั่งเสื้อ"
        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-brand focus:outline-none"
      />
      <p className="mt-1 text-right text-xs text-gray-400">
        {closedMessage.length}/500
      </p>

      {err && (
        <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {err}
        </p>
      )}
      {msg && (
        <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
          {msg}
        </p>
      )}

      <div className="mt-4 flex items-center gap-2">
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-lg bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-dark disabled:bg-gray-300"
        >
          {saving ? "กำลังบันทึก..." : "บันทึกการตั้งค่า"}
        </button>
        <button
          onClick={load}
          disabled={saving}
          className="rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-600 hover:bg-gray-50"
        >
          โหลดค่าล่าสุด
        </button>
      </div>
    </div>
  );
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" });
}

// คืนค่า YYYY-MM-DD ตามเวลาท้องถิ่น (ใช้เทียบกับ input type=date)
function localDateStr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
