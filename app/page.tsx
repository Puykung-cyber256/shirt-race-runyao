"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SHIRT, PAYMENT } from "@/lib/config";
import type { OrderPiece, CompletedOrder, OrderResult } from "@/lib/types";
import { formatBaht, groupPieces } from "@/lib/order";
import ShirtCard from "@/components/ShirtCard";
import SlipUpload from "@/components/SlipUpload";

type ModelState = { enabled: boolean; qty: number | ""; sizes: string[] };
type CatalogModel = {
  id: string;
  name: string;
  front: string;
  back: string;
  price: number;
};

function initModels(): Record<string, ModelState> {
  const obj: Record<string, ModelState> = {};
  for (const m of SHIRT.models) obj[m.id] = { enabled: false, qty: "", sizes: [] };
  return obj;
}

function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function OrderPage() {
  const router = useRouter();
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [models, setModels] = useState<Record<string, ModelState>>(initModels);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [slipPreview, setSlipPreview] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  // รายการแบบเสื้อ (ดึงจาก /api/catalog: ชื่อ/รูป/ราคา/ลำดับ ที่แอดมินตั้ง)
  // ตั้งต้นจาก config ไปก่อน กัน API ช้า แล้วค่อยแทนที่
  const [catalog, setCatalog] = useState<CatalogModel[]>(() =>
    SHIRT.models.map((m) => ({
      id: m.id,
      name: m.name,
      front: m.front,
      back: m.back,
      price: SHIRT.pricePerShirt,
    }))
  );
  // สถานะเปิด/ปิดรับออเดอร์ (ดึงจาก /api/settings) — ตั้งต้นถือว่าเปิด
  const [ordersOpen, setOrdersOpen] = useState(true);
  const [closedMessage, setClosedMessage] = useState("");
  // คงเหลือต่อสี-ไซส์ "modelId|size" -> คงเหลือ (เฉพาะไซส์ที่จำกัด)
  const [availability, setAvailability] = useState<Record<string, number>>({});

  async function loadAvailability() {
    try {
      const res = await fetch("/api/availability", { cache: "no-store" });
      const data = await res.json();
      if (data.ok && data.remaining) setAvailability(data.remaining);
    } catch {
      /* ไม่มีข้อมูลคงเหลือ = ถือว่าไม่จำกัด */
    }
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/catalog", { cache: "no-store" });
        const data = await res.json();
        if (!active || !data.ok || !Array.isArray(data.models)) return;
        const list = (data.models as CatalogModel[])
          .filter((m) => m && m.id)
          .map((m) => ({
            id: m.id,
            name: m.name,
            front: m.front,
            back: m.back,
            price: typeof m.price === "number" ? m.price : SHIRT.pricePerShirt,
          }));
        if (list.length === 0) return;
        setCatalog(list);
        // ให้ state ของแต่ละแบบครบตามรายการใหม่ (คงค่าที่เลือกไว้)
        setModels((prev) => {
          const next = { ...prev };
          for (const m of list)
            if (!next[m.id]) next[m.id] = { enabled: false, qty: "", sizes: [] };
          return next;
        });
      } catch {
        /* ใช้รายการตั้งต้นจาก config */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/settings", { cache: "no-store" });
        const data = await res.json();
        if (!active || !data.ok) return;
        setOrdersOpen(data.ordersOpen !== false);
        setClosedMessage(
          typeof data.closedMessage === "string" ? data.closedMessage : ""
        );
      } catch {
        /* โหลดไม่ได้ → ถือว่าเปิดรับ */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    loadAvailability();
  }, []);

  // คงเหลือเฉพาะของแบบนี้ (size -> คงเหลือ) ส่งให้ ShirtCard
  const remainOf = (modelId: string) => {
    const r: Record<string, number> = {};
    for (const s of SHIRT.sizes) {
      const k = `${modelId}|${s}`;
      if (k in availability) r[s] = availability[k];
    }
    return r;
  };

  // ===== live totals =====
  const { pieces, totalQty, totalAmount } = useMemo(() => {
    const pcs: OrderPiece[] = [];
    for (const m of catalog) {
      const st = models[m.id];
      if (!st || !st.enabled) continue;
      const q = typeof st.qty === "number" ? st.qty : 0;
      for (let i = 0; i < q; i++) {
        pcs.push({ modelId: m.id, modelName: m.name, size: st.sizes[i] ?? "", price: m.price });
      }
    }
    return {
      pieces: pcs,
      totalQty: pcs.length,
      totalAmount: pcs.reduce((s, p) => s + (p.price ?? SHIRT.pricePerShirt), 0),
    };
  }, [models, catalog]);

  const groups = useMemo(() => groupPieces(pieces), [pieces]);

  // ===== model handlers =====
  function updateModel(id: string, patch: Partial<ModelState>) {
    setModels((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }
  function handleToggle(id: string, enabled: boolean) {
    if (enabled) updateModel(id, { enabled: true });
    else updateModel(id, { enabled: false, qty: "", sizes: [] });
  }
  function handleQty(id: string, qty: number | "") {
    const n = typeof qty === "number" ? qty : 0;
    setModels((prev) => {
      const old = prev[id].sizes;
      const sizes = Array.from({ length: n }, (_, i) => old[i] ?? "");
      return { ...prev, [id]: { ...prev[id], qty, sizes } };
    });
  }
  function handleSize(id: string, index: number, size: string) {
    setModels((prev) => {
      const sizes = [...prev[id].sizes];
      sizes[index] = size;
      return { ...prev, [id]: { ...prev[id], sizes } };
    });
  }

  async function handleSlip(file: File | null) {
    setSlipFile(file);
    if (file) setSlipPreview(await readFileAsDataURL(file));
    else setSlipPreview("");
  }

  // ===== submit =====
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!ordersOpen)
      return setError(closedMessage.trim() || "ขณะนี้ปิดรับออเดอร์ชั่วคราว");
    if (!customerName.trim()) return setError("กรุณากรอกชื่อ-นามสกุล");
    if (!/^[0-9]{9,10}$/.test(phone.trim()))
      return setError("กรุณากรอกเบอร์โทรให้ถูกต้อง (ตัวเลข 9-10 หลัก)");
    if (pieces.length === 0)
      return setError("กรุณาเลือกแบบเสื้อและระบุจำนวนอย่างน้อย 1 ตัว");
    if (pieces.some((p) => !p.size))
      return setError("กรุณาเลือกไซส์ให้ครบทุกตัว");
    if (!paymentMethod) return setError("กรุณาเลือกวิธีชำระเงิน");

    let slipBase64 = "";
    if (paymentMethod === PAYMENT.TRANSFER) {
      if (!slipFile) return setError("กรุณาแนบรูปสลิปโอนเงิน");
      slipBase64 = slipPreview || (await readFileAsDataURL(slipFile));
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          phone: phone.trim(),
          pieces,
          paymentMethod,
          slipBase64,
        }),
      });
      const data: OrderResult = await res.json();
      if (data.closed) {
        // แอดมินปิดรับระหว่างที่ลูกค้าเปิดหน้าค้างไว้ → ล็อกฟอร์ม + โชว์ข้อความ
        setOrdersOpen(false);
        setClosedMessage(data.message || "");
      }
      if (data.soldOut) {
        // บางไซส์ถูกสั่งเต็มระหว่างทาง → รีเฟรชคงเหลือให้ตรงความจริง
        await loadAvailability();
      }
      if (!res.ok || data.status !== "success") {
        throw new Error(data.message || "บันทึกออเดอร์ไม่สำเร็จ");
      }

      const completed: CompletedOrder = {
        orderId: data.orderId || "-",
        customerName: customerName.trim(),
        phone: phone.trim(),
        pieces,
        totalQty,
        totalAmount,
        paymentMethod,
        timestamp: data.timestamp || new Date().toISOString(),
      };
      sessionStorage.setItem("lastOrder", JSON.stringify(completed));
      router.push("/success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด กรุณาลองใหม่");
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-6">
      <div className="rounded-2xl bg-white p-5 shadow-md sm:p-6">
        {/* หัวเว็บ */}
        <div className="mb-4 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={SHIRT.logo}
            alt={SHIRT.brandName}
            className="mx-auto mb-2 h-20 w-20 rounded-full object-cover"
          />
          <h1 className="text-xl font-bold text-brand-accent">
            ฟอร์มสั่ง{SHIRT.brandName}
          </h1>
          <p className="text-sm text-gray-500">ราคาตามแต่ละแบบเสื้อด้านล่าง</p>
        </div>

        {/* ปิดรับออเดอร์ชั่วคราว — ล็อกฟอร์มด้านล่าง + โชว์เหตุผล */}
        {!ordersOpen && (
          <div className="mb-4 rounded-xl border border-red-300 bg-red-50 p-4 text-center text-red-700">
            <p className="mb-1 font-bold">🚫 ปิดรับออเดอร์ชั่วคราว</p>
            {closedMessage.trim() ? (
              <p className="whitespace-pre-line text-sm leading-relaxed">
                {closedMessage}
              </p>
            ) : (
              <p className="text-sm leading-relaxed">
                ขณะนี้ยังไม่เปิดรับสั่งเสื้อ กรุณากลับมาใหม่ภายหลัง
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <fieldset
            disabled={!ordersOpen}
            className="space-y-4 disabled:opacity-60"
          >
          {/* ชื่อ + เบอร์ */}
          <div>
            <label className="mb-1 block text-sm font-semibold">
              ชื่อ - นามสกุล ผู้สั่ง
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="กรอกชื่อ-นามสกุล"
              className="w-full rounded-md border border-gray-300 px-3 py-2.5 focus:border-brand focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold">เบอร์โทรติดต่อ</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="เช่น 0812345678"
              maxLength={10}
              className="w-full rounded-md border border-gray-300 px-3 py-2.5 focus:border-brand focus:outline-none"
            />
          </div>

          {/* แบบเสื้อ */}
          <div>
            <p className="mb-2 text-sm font-semibold">
              เลือกแบบเสื้อที่ต้องการ (เลือกได้มากกว่า 1 แบบ)
            </p>
            <div className="space-y-3">
              {catalog.map((m, i) => {
                const st = models[m.id];
                if (!st) return null;
                return (
                  <ShirtCard
                    key={m.id}
                    model={m}
                    index={i}
                    price={m.price}
                    enabled={st.enabled}
                    qty={st.qty}
                    sizes={st.sizes}
                    remaining={remainOf(m.id)}
                    onToggle={(en) => handleToggle(m.id, en)}
                    onQtyChange={(q) => handleQty(m.id, q)}
                    onSizeChange={(idx, s) => handleSize(m.id, idx, s)}
                  />
                );
              })}
            </div>
          </div>

          {/* สรุปยอด */}
          {totalQty > 0 && (
            <div className="rounded-xl border border-orange-100 bg-orange-50 p-4">
              <p className="mb-2 font-semibold text-brand-accent">สรุปรายการ</p>
              <ul className="space-y-1 text-sm text-gray-700">
                {groups.map((g) => (
                  <li key={g.modelId} className="flex justify-between gap-3">
                    <span>
                      {g.modelName}{" "}
                      <span className="text-gray-400">
                        ({g.detail || "ยังไม่เลือกไซส์"})
                      </span>
                      <span className="text-gray-400">
                        {" "}
                        · {g.qty}×{formatBaht(g.unitPrice)}
                      </span>
                    </span>
                    <span className="whitespace-nowrap font-medium">
                      {formatBaht(g.subtotal)} ฿
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center justify-between border-t border-orange-200 pt-2">
                <span className="font-semibold">รวม {totalQty} ตัว</span>
                <span className="text-lg font-bold text-brand-accent">
                  {formatBaht(totalAmount)} บาท
                </span>
              </div>
            </div>
          )}

          {/* วิธีชำระเงิน */}
          <div className="rounded-xl border border-gray-200 bg-orange-50/30 p-4">
            <label className="text-sm font-semibold">วิธีชำระเงิน</label>
            <div className="mt-2 flex gap-6">
              {[PAYMENT.TRANSFER, PAYMENT.CASH].map((method) => (
                <label
                  key={method}
                  className="flex cursor-pointer items-center gap-2 text-sm"
                >
                  <input
                    type="radio"
                    name="payment"
                    value={method}
                    checked={paymentMethod === method}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="h-4 w-4 accent-[var(--color-brand)]"
                  />
                  <span>
                    {method === PAYMENT.TRANSFER ? "โอนเงิน (แนบสลิป)" : "จ่ายเงินสด"}
                  </span>
                </label>
              ))}
            </div>

            {paymentMethod === PAYMENT.TRANSFER && (
              <SlipUpload
                fileName={slipFile?.name ?? ""}
                previewUrl={slipPreview}
                onFileChange={handleSlip}
              />
            )}
          </div>

          {error && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-brand py-3.5 text-base font-bold text-white transition hover:bg-brand-dark disabled:bg-gray-400"
          >
            {!ordersOpen
              ? "ปิดรับออเดอร์ชั่วคราว"
              : submitting
              ? "กำลังบันทึกข้อมูล..."
              : "ยืนยันการสั่งซื้อ"}
          </button>
          </fieldset>
        </form>
      </div>

      <p className="mt-4 text-center text-xs text-gray-400">{SHIRT.brandName}</p>
    </main>
  );
}
