"use client";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { cx, rupiah } from "@/lib/core/format";
import { whenIn } from "@/lib/core/time";
import type { SellItem } from "@/lib/server/queries";
import { Img, Stepper } from "@/components/ui";

export type Cart = Record<string, number>;
/** Rak pilihan produk yang sama untuk kasir dan formulir pesanan. */
export function ProductPick({ items, cart, setCart, stockOnly }: { items: SellItem[]; cart: Cart; setCart: (c: Cart) => void; stockOnly?: boolean }) {
  const [find, setFind] = useState("");
  const [cat, setCat] = useState("Semua");
  const cats = useMemo(() => ["Semua", ...new Set(items.map((i) => i.category))], [items]);
  const shown = items.filter((i) => (cat === "Semua" || i.category === cat) && i.name.toLowerCase().includes(find.trim().toLowerCase()));
  return (
    <div>
      <label className="relative block"><Search size={19} className="absolute top-1/2 left-4 -translate-y-1/2 text-mute" /><input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Cari roti" aria-label="Cari roti" className="isian !pl-11" /></label>
      <div className="gulir-x mt-2.5 flex gap-1.5">{cats.map((c) => <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={cx("min-h-10 shrink-0 rounded-[10px] px-3.5 font-medium", cat === c ? "bg-bleu text-white" : "bg-bleu-50 text-ink hover:bg-bleu-100")}>{c}</button>)}</div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {shown.map((i) => {
          const n = cart[i.key] ?? 0, max = stockOnly || i.lotId ? i.stock : 1000;
          return (
            <li key={i.key} className={cx("flex flex-col rounded-2xl border p-2.5 transition-colors", n ? "border-bleu bg-bleu-50" : "border-line bg-white", !max && "opacity-50")}>
              <div className="flex flex-1 items-center gap-3">
                <Img src={i.image} size={64} className="size-15 shrink-0 rounded-xl bg-bleu-50 object-contain" />
                <div className="min-w-0 flex-1 leading-snug">
                  <p className="font-semibold">{i.name}</p>
                  <p className="angka">{i.lotId ? <><b className="font-semibold text-framboise-600">{rupiah(i.price)}</b> <s className="text-mute">{rupiah(i.was)}</s></> : rupiah(i.price)}</p>
                  <p className="text-[0.98rem] text-mute" suppressHydrationWarning>{i.lotId ? `${i.stock} buah, sampai ${whenIn(i.until!)}` : i.stock ? `${i.stock} di etalase` : stockOnly ? "Etalase kosong" : "Dibuat sesuai pesanan"}</p>
                </div>
              </div>
              <div className="mt-2 flex justify-end">{n ? <Stepper small label={i.name} value={n} max={max} onChange={(v) => { const c = { ...cart }; if (v) c[i.key] = v; else delete c[i.key]; setCart(c); }} /> : <button type="button" disabled={!max} onClick={() => setCart({ ...cart, [i.key]: 1 })} className="min-h-10 rounded-[10px] bg-bleu-50 px-4 font-semibold text-bleu-600 hover:bg-bleu-100">Tambah</button>}</div>
            </li>
          );
        })}
      </ul>
      {!shown.length && <p className="mt-6 text-center text-mute">Tidak ada roti yang cocok.</p>}
    </div>
  );
}
export const cartLines = (items: SellItem[], cart: Cart) => items.filter((i) => cart[i.key]).map((i) => ({ ...i, qty: cart[i.key] }));
export const cartTotal = (items: SellItem[], cart: Cart) => cartLines(items, cart).reduce((a, i) => a + i.price * i.qty, 0);
