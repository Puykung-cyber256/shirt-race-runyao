// การ์ดตัวเลขสรุป (จำนวนออเดอร์ / เสื้อรวม / ยอดเงิน ฯลฯ)
export default function StatCard({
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
