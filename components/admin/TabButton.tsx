// ปุ่มแท็บหัวหน้าแอดมิน (สรุปยอด / แบบเสื้อ & ราคา / เปิด-ปิดรับออเดอร์)
export default function TabButton({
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
