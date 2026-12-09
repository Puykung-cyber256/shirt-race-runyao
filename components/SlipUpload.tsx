"use client";

import { SHIRT } from "@/lib/config";

type Props = {
  fileName: string;
  previewUrl: string;
  onFileChange: (file: File | null) => void;
};

export default function SlipUpload({ fileName, previewUrl, onFileChange }: Props) {
  const p = SHIRT.payment;
  return (
    <div className="mt-3 border-t border-dashed border-orange-200 pt-3">
      <div className="mb-3 rounded-md border border-orange-100 bg-white p-3 text-sm">
        <strong>ช่องทางการโอนเงิน:</strong>
        <br />
        ธนาคาร {p.bankName}: {p.bankAccount}
        {p.accountName ? (
          <>
            <br />
            ชื่อบัญชี: {p.accountName}
          </>
        ) : null}
        {p.promptpay ? (
          <>
            <br />
            พร้อมเพย์: {p.promptpay}
          </>
        ) : null}
      </div>

      <label className="mb-1 block text-sm font-semibold">
        แนบรูปสลิปโอนเงิน <span className="text-red-500">*</span>
      </label>
      <input
        type="file"
        accept="image/*"
        onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
        className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-brand file:px-4 file:py-2 file:text-white hover:file:bg-brand-dark"
      />
      {previewUrl && (
        <div className="mt-2">
          <p className="text-xs text-gray-500">{fileName}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="ตัวอย่างสลิป"
            className="mt-1 max-h-48 rounded-md border border-gray-200"
          />
        </div>
      )}
    </div>
  );
}
