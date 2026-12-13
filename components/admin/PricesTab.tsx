"use client";

import { useEffect, useState } from "react";
import { SHIRT } from "@/lib/config";

// แบบเสื้อฉบับแก้ไขในหน้าแอดมิน (เรียงตามลำดับที่จะแสดง)
type EditModel = { id: string; name: string; front: string; active: boolean };

// แท็บ "แบบเสื้อ & ราคา" — แก้ชื่อ/ซ่อน-แสดง/จัดลำดับ + ตั้งราคาและจำนวนต่อไซส์
// บันทึกทีเดียวครอบ 3 อย่าง: แบบเสื้อ (Models) / ราคา (Prices) / จำนวน (Stock)
export default function PricesTab() {
  const [models, setModels] = useState<EditModel[]>([]);
  const [inputs, setInputs] = useState<Record<string, string>>({}); // ราคา: modelId -> price
  const [stock, setStock] = useState<Record<string, string>>({}); // "modelId|size" -> qty (ว่าง = ไม่จำกัด)
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    setLoading(true);
    setErr("");
    try {
      const [mRes, stockRes] = await Promise.all([
        fetch("/api/admin/models", { cache: "no-store" }),
        fetch("/api/admin/stock", { cache: "no-store" }),
      ]);
      const md = await mRes.json();
      if (!md.ok) throw new Error(md.message || "โหลดแบบเสื้อไม่สำเร็จ");
      const list = md.models as {
        id: string;
        name: string;
        front: string;
        price?: number;
        active?: boolean;
      }[];
      setModels(
        list.map((m) => ({
          id: m.id,
          name: m.name,
          front: m.front,
          active: m.active !== false,
        }))
      );
      const nextPrice: Record<string, string> = {};
      for (const m of list) nextPrice[m.id] = String(m.price ?? SHIRT.pricePerShirt);
      setInputs(nextPrice);

      const st = await stockRes.json();
      const nextStock: Record<string, string> = {};
      if (st.ok && st.stock) {
        for (const key of Object.keys(st.stock)) {
          nextStock[key] = String(st.stock[key]);
        }
      }
      setStock(nextStock);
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

  function moveModel(index: number, dir: -1 | 1) {
    setModels((prev) => {
      const next = [...prev];
      const j = index + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
  }
  function setModelField(id: string, patch: Partial<EditModel>) {
    setModels((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }

  async function handleSave() {
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      if (models.some((m) => !m.name.trim())) {
        throw new Error("กรุณาตั้งชื่อแบบเสื้อให้ครบทุกแบบ");
      }
      const prices = models.map((m) => ({
        modelId: m.id,
        price: Number(inputs[m.id]),
      }));
      const bad = prices.find((p) => !Number.isFinite(p.price) || p.price < 0);
      if (bad) throw new Error("กรุณากรอกราคาเป็นตัวเลขไม่ติดลบให้ครบทุกแบบ");

      // สต็อก: ว่าง = ไม่จำกัด (ส่ง ""), ตัวเลข = จำกัด
      const stockList: { modelId: string; size: string; qty: number | "" }[] = [];
      for (const m of models) {
        for (const s of SHIRT.sizes) {
          const raw = (stock[`${m.id}|${s}`] ?? "").trim();
          if (raw === "") continue;
          const n = Number(raw);
          if (!Number.isFinite(n) || n < 0) {
            throw new Error("จำนวนคงเหลือต้องเป็นตัวเลขไม่ติดลบ");
          }
          stockList.push({ modelId: m.id, size: s, qty: n });
        }
      }

      // ลำดับ = ตำแหน่งในอาเรย์
      const modelList = models.map((m, i) => ({
        modelId: m.id,
        name: m.name.trim(),
        active: m.active,
        sortOrder: i,
      }));

      const [mRes, pRes, sRes] = await Promise.all([
        fetch("/api/admin/models", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ models: modelList }),
        }),
        fetch("/api/admin/prices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prices }),
        }),
        fetch("/api/admin/stock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stock: stockList }),
        }),
      ]);
      const mData = await mRes.json();
      const pData = await pRes.json();
      const sData = await sRes.json();
      if (!mData.ok) throw new Error(mData.message || "บันทึกแบบเสื้อไม่สำเร็จ");
      if (!pData.ok) throw new Error(pData.message || "บันทึกราคาไม่สำเร็จ");
      if (!sData.ok) throw new Error(sData.message || "บันทึกจำนวนไม่สำเร็จ");
      setMsg("บันทึกเรียบร้อยแล้ว ✓");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-gray-500">กำลังโหลดข้อมูล...</p>;
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
      <h2 className="mb-1 text-base font-bold text-brand-accent">แบบเสื้อ · ราคา · จำนวน</h2>
      <p className="mb-3 text-sm text-gray-500">
        แก้ชื่อ / ซ่อน-แสดง / จัดลำดับ แบบเสื้อ พร้อมตั้งราคาและจำนวนต่อไซส์ แล้วกดบันทึก
      </p>
      <div className="mb-4 flex flex-wrap gap-2 text-xs text-gray-500">
        <span className="rounded bg-gray-100 px-2 py-1">ปิด “แสดง” = ซ่อนจากหน้าลูกค้า</span>
        <span className="rounded bg-gray-100 px-2 py-1">▲▼ = สลับลำดับ</span>
        <span className="rounded bg-gray-100 px-2 py-1">จำนวน: เว้นว่าง = ไม่จำกัด, 0 = ปิดไซส์นั้น</span>
      </div>

      <div className="space-y-4">
        {models.map((m, idx) => (
          <div
            key={m.id}
            className={`rounded-lg border p-3 ${
              m.active ? "border-gray-200" : "border-dashed border-gray-300 bg-gray-50"
            }`}
          >
            <div className="mb-3 flex items-center gap-3">
              {/* ปุ่มเลื่อนลำดับ */}
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => moveModel(idx, -1)}
                  disabled={idx === 0}
                  className="h-5 w-6 rounded border border-gray-300 text-xs text-gray-600 disabled:opacity-30"
                  aria-label="เลื่อนขึ้น"
                >
                  ▲
                </button>
                <button
                  type="button"
                  onClick={() => moveModel(idx, 1)}
                  disabled={idx === models.length - 1}
                  className="h-5 w-6 rounded border border-gray-300 text-xs text-gray-600 disabled:opacity-30"
                  aria-label="เลื่อนลง"
                >
                  ▼
                </button>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={m.front}
                alt={m.name}
                className="h-14 w-12 shrink-0 rounded border border-gray-200 bg-white object-contain"
              />
              <input
                type="text"
                value={m.name}
                onChange={(e) => setModelField(m.id, { name: e.target.value })}
                placeholder="ชื่อแบบเสื้อ"
                className="min-w-0 flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-brand focus:outline-none"
              />
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={inputs[m.id] ?? ""}
                  onChange={(e) =>
                    setInputs((prev) => ({ ...prev, [m.id]: e.target.value }))
                  }
                  className="w-20 rounded-md border border-gray-300 px-2 py-2 text-right text-sm focus:border-brand focus:outline-none"
                />
                <span className="text-sm text-gray-500">฿</span>
              </div>
            </div>

            {/* สวิตช์แสดง/ซ่อน */}
            <label className="mb-2 flex w-fit cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={m.active}
                onChange={(e) => setModelField(m.id, { active: e.target.checked })}
                className="h-4 w-4 accent-[var(--color-brand)]"
              />
              <span className={m.active ? "text-green-600" : "text-gray-400"}>
                {m.active ? "แสดงบนหน้าลูกค้า" : "ซ่อนอยู่ (ลูกค้าไม่เห็น)"}
              </span>
            </label>

            <p className="mb-1 text-xs text-gray-500">จำนวนคงเหลือต่อไซส์</p>
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-9">
              {SHIRT.sizes.map((s) => {
                const key = `${m.id}|${s}`;
                const val = stock[key] ?? "";
                const isZero = val.trim() === "0";
                return (
                  <div key={s} className="text-center">
                    <div className="mb-0.5 text-[11px] text-gray-500">{s}</div>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={val}
                      placeholder="∞"
                      onChange={(e) =>
                        setStock((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                      className={`h-9 w-full rounded border px-1 text-center text-sm focus:border-brand focus:outline-none ${
                        isZero ? "border-red-300 text-red-600" : "border-gray-300"
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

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
          {saving ? "กำลังบันทึก..." : "บันทึกทั้งหมด"}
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
