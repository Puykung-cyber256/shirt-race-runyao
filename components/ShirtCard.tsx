"use client";

import { useState } from "react";
import type { ShirtModel } from "@/lib/config";
import { SHIRT } from "@/lib/config";
import { formatBaht } from "@/lib/order";

type Props = {
  model: ShirtModel;
  index: number;
  price: number;
  enabled: boolean;
  qty: number | "";
  sizes: string[];
  // คงเหลือต่อไซส์ (เฉพาะไซส์ที่จำกัด) — ไม่มี key = ไม่จำกัด
  remaining?: Record<string, number>;
  onToggle: (enabled: boolean) => void;
  onQtyChange: (qty: number | "") => void;
  onSizeChange: (pieceIndex: number, size: string) => void;
};

export default function ShirtCard({
  model,
  index,
  price,
  enabled,
  qty,
  sizes,
  remaining,
  onToggle,
  onQtyChange,
  onSizeChange,
}: Props) {
  const [view, setView] = useState<"front" | "back">("front");
  const count = typeof qty === "number" ? qty : 0;

  return (
    <div
      className={`rounded-xl border p-4 transition ${
        enabled
          ? "border-brand bg-orange-50/60 shadow-sm"
          : "border-gray-200 bg-gray-50"
      }`}
    >
      {/* หัวการ์ด: checkbox + ชื่อแบบ */}
      <label className="flex cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          className="h-5 w-5 accent-[var(--color-brand)]"
          checked={enabled}
          onChange={(e) => onToggle(e.target.checked)}
        />
        <span className="font-semibold">
          {index + 1}. {model.name}
        </span>
        <span className="ml-auto whitespace-nowrap rounded-full bg-brand/10 px-2.5 py-0.5 text-sm font-semibold text-brand-accent">
          {formatBaht(price)} ฿
        </span>
      </label>

      {/* รูปเสื้อ หน้า/หลัง */}
      <div className="mt-3 flex items-start gap-3">
        <div className="w-28 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={view === "front" ? model.front : model.back}
            alt={model.name}
            className="h-32 w-28 rounded-lg border border-gray-200 bg-white object-contain"
          />
          <div className="mt-1 flex gap-1 text-xs">
            <button
              type="button"
              onClick={() => setView("front")}
              className={`flex-1 rounded px-1 py-0.5 ${
                view === "front"
                  ? "bg-brand text-white"
                  : "bg-white text-gray-600 border border-gray-200"
              }`}
            >
              หน้า
            </button>
            <button
              type="button"
              onClick={() => setView("back")}
              className={`flex-1 rounded px-1 py-0.5 ${
                view === "back"
                  ? "bg-brand text-white"
                  : "bg-white text-gray-600 border border-gray-200"
              }`}
            >
              หลัง
            </button>
          </div>
        </div>

        {/* ส่วนจำนวน + ไซส์ (แสดงเมื่อเลือกแบบนี้) */}
        {enabled && (
          <div className="flex-1">
            {/* ชิปคงเหลือต่อไซส์ (เฉพาะไซส์ที่จำกัด) */}
            {remaining && Object.keys(remaining).length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {SHIRT.sizes
                  .filter((s) => s in remaining)
                  .map((s) => {
                    const n = remaining[s];
                    const sold = n <= 0;
                    return (
                      <span
                        key={s}
                        className={`rounded-md border px-2 py-0.5 text-xs ${
                          sold
                            ? "border-gray-200 text-gray-400 line-through"
                            : "border-brand/40 text-brand-accent"
                        }`}
                      >
                        {s} {sold ? "หมด" : `เหลือ ${n}`}
                      </span>
                    );
                  })}
              </div>
            )}
            <label className="block text-sm font-medium">
              จำนวนที่สั่ง (ตัว)
              <input
                type="number"
                min={1}
                max={SHIRT.maxQtyPerModel}
                value={qty}
                placeholder="ระบุจำนวน"
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "") return onQtyChange("");
                  let n = parseInt(v, 10);
                  if (Number.isNaN(n)) return;
                  if (n < 0) n = 0;
                  if (n > SHIRT.maxQtyPerModel) n = SHIRT.maxQtyPerModel;
                  onQtyChange(n);
                }}
                className="mt-1 w-28 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-brand focus:outline-none"
              />
            </label>

            {count > 0 && (
              <div className="mt-2 space-y-1.5">
                {Array.from({ length: count }).map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-md border border-gray-100 bg-white px-3 py-1.5"
                  >
                    <span className="text-sm text-gray-600">ตัวที่ {i + 1}</span>
                    <select
                      required
                      value={sizes[i] ?? ""}
                      onChange={(e) => onSizeChange(i, e.target.value)}
                      className="w-32 rounded border border-gray-300 px-2 py-1 text-sm focus:border-brand focus:outline-none"
                    >
                      <option value="">— เลือกไซส์ —</option>
                      {SHIRT.sizes.map((s) => {
                        const rem = remaining ? remaining[s] : undefined;
                        const limited = rem !== undefined;
                        const sold = limited && rem <= 0;
                        return (
                          <option key={s} value={s} disabled={sold}>
                            {s}
                            {limited
                              ? sold
                                ? " · หมด"
                                : ` · เหลือ ${rem}`
                              : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
