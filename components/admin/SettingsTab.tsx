"use client";

import { useEffect, useState } from "react";
import { msToLocalInput, localInputToMs, fmtThaiMs } from "@/lib/datetime";

// แท็บเปิด/ปิดรับออเดอร์ — โหมดเปิด-ปิดเอง หรือ ตั้งเวลาอัตโนมัติ
// (สถานะจริงคำนวณฝั่ง server; ที่นี่แค่แก้ค่า + แสดงพรีวิว)
export default function SettingsTab() {
  const [mode, setMode] = useState<"manual" | "schedule">("manual");
  const [manualOpen, setManualOpen] = useState(true);
  const [closedMessage, setClosedMessage] = useState("");
  const [openInput, setOpenInput] = useState("");
  const [closeInput, setCloseInput] = useState("");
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
      const s = data.settings || {};
      setMode(s.mode === "schedule" ? "schedule" : "manual");
      setManualOpen(s.ordersOpen !== false);
      setClosedMessage(typeof s.closedMessage === "string" ? s.closedMessage : "");
      setOpenInput(msToLocalInput(s.openAt));
      setCloseInput(msToLocalInput(s.closeAt));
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
      const openAt = localInputToMs(openInput);
      const closeAt = localInputToMs(closeInput);
      if (mode === "schedule" && openAt !== "" && closeAt !== "" && closeAt <= openAt) {
        throw new Error("เวลาปิดต้องหลังเวลาเปิด");
      }
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ordersOpen: manualOpen,
          closedMessage,
          mode,
          openAt,
          closeAt,
        }),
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

  // สถานะตอนนี้ (พรีวิวให้แอดมินเห็น)
  const preview = (() => {
    const now = Date.now();
    if (mode !== "schedule") {
      return manualOpen
        ? { open: true, text: "เปิดรับอยู่" }
        : { open: false, text: "ปิดรับอยู่" };
    }
    const o = localInputToMs(openInput);
    const c = localInputToMs(closeInput);
    if (o !== "" && now < o) return { open: false, text: `ยังไม่เปิด · จะเปิด ${fmtThaiMs(o)}` };
    if (c !== "" && now > c) return { open: false, text: `ปิดรับแล้ว (ครบกำหนด ${fmtThaiMs(c)})` };
    return {
      open: true,
      text: c !== "" ? `เปิดรับอยู่ · จะปิด ${fmtThaiMs(c)}` : "เปิดรับอยู่",
    };
  })();

  if (loading) {
    return <p className="text-sm text-gray-500">กำลังโหลดการตั้งค่า...</p>;
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
      <h2 className="mb-1 text-base font-bold text-brand-accent">เปิด/ปิดรับออเดอร์</h2>
      <p className="mb-4 text-sm text-gray-500">
        เมื่อปิด ลูกค้าจะยังเห็นหน้าสั่งเสื้ออยู่ แต่กรอกข้อมูลและกดสั่งไม่ได้
        พร้อมแสดงข้อความด้านล่าง
      </p>

      {/* เลือกโหมด */}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:gap-5">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="radio"
            name="omode"
            checked={mode === "manual"}
            onChange={() => setMode("manual")}
            className="h-4 w-4 accent-[var(--color-brand)]"
          />
          เปิด/ปิดเอง
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="radio"
            name="omode"
            checked={mode === "schedule"}
            onChange={() => setMode("schedule")}
            className="h-4 w-4 accent-[var(--color-brand)]"
          />
          ตั้งเวลาอัตโนมัติ
        </label>
      </div>

      {mode === "manual" ? (
        <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-orange-50/40 px-4 py-3">
          <div>
            <p className="font-semibold">สถานะรับออเดอร์</p>
            <p className={`text-sm font-medium ${manualOpen ? "text-green-600" : "text-red-600"}`}>
              {manualOpen ? "🟢 เปิดรับอยู่" : "🔴 ปิดรับอยู่"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setManualOpen((v) => !v)}
            role="switch"
            aria-checked={manualOpen}
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${
              manualOpen ? "bg-green-500" : "bg-gray-300"
            }`}
          >
            <span
              className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                manualOpen ? "left-[22px]" : "left-0.5"
              }`}
            />
          </button>
        </div>
      ) : (
        <div className="rounded-lg border border-gray-200 bg-orange-50/40 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-gray-500">เปิดรับตั้งแต่</label>
              <input
                type="datetime-local"
                value={openInput}
                onChange={(e) => setOpenInput(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">ปิดรับเมื่อ</label>
              <input
                type="datetime-local"
                value={closeInput}
                onChange={(e) => setCloseInput(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-brand focus:outline-none"
              />
            </div>
          </div>
          <p className="mt-2 text-xs text-gray-400">เว้นว่างได้ — เว้น "เปิดรับตั้งแต่" = เปิดทันที, เว้น "ปิดรับเมื่อ" = ไม่ปิดอัตโนมัติ</p>
          <div
            className={`mt-3 flex items-center gap-2 rounded-md px-3 py-2 text-sm ${
              preview.open ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"
            }`}
          >
            <span>{preview.open ? "🟢" : "🟡"}</span>
            <span>สถานะตอนนี้: {preview.text}</span>
          </div>
        </div>
      )}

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
      <p className="mt-1 text-right text-xs text-gray-400">{closedMessage.length}/500</p>

      {err && (
        <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">{err}</p>
      )}
      {msg && (
        <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{msg}</p>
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
