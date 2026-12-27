import { rupiah } from "@/lib/core/format";

export const PARTS = [
  { key: "materials", label: "Bahan", c: "#c4762f" }, { key: "labor", label: "Kerja", c: "#2f4fb5" }, { key: "energy", label: "Oven", c: "#dd4f27" }, { key: "packaging", label: "Kemasan", c: "#7ba66b" },
] as const;
/** Harga jual dibelah seperti roti: tiap potong menunjukkan ke mana uangnya pergi. */
export function PriceBar({ parts, hpp, price }: { parts: Record<(typeof PARTS)[number]["key"], number>; hpp: number; price: number }) {
  const total = Math.max(hpp, price, 1), profit = price - hpp;
  return (
    <div>
      <div className="flex h-14 overflow-hidden rounded-2xl" role="img" aria-label={`Modal ${rupiah(hpp)}, harga jual ${rupiah(price)}`}>
        {PARTS.map((p) => parts[p.key] > 0 && <span key={p.key} className="border-r-2 border-white transition-[width] duration-300 last:border-0" style={{ width: `${(parts[p.key] / total) * 100}%`, background: p.c }} />)}
        {profit > 0 && <span className="transition-[width] duration-300" style={{ width: `${(profit / total) * 100}%`, background: "#ffd56b" }} />}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        {PARTS.map((p) => <li key={p.key} className="flex items-center gap-2"><span className="size-4 rounded-[5px]" style={{ background: p.c }} />{p.label} <b className="angka font-semibold">{rupiah(parts[p.key])}</b></li>)}
        <li className="flex items-center gap-2"><span className="size-4 rounded-[5px]" style={{ background: profit >= 0 ? "#ffd56b" : "#c22852" }} />{profit >= 0 ? "Untung" : "Rugi"} <b className="angka font-semibold">{rupiah(Math.abs(profit))}</b></li>
      </ul>
    </div>
  );
}
