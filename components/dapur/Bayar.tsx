"use client";
import { cx, rupiah } from "@/lib/core/format";
import { cashChips, change } from "@/lib/core/pricing";
import { Button, NumberInput } from "@/components/ui";

export const CARA = [{ v: "tunai", l: "Tunai" }, { v: "QRIS", l: "QRIS" }, { v: "transfer", l: "Transfer" }] as const;
export type Cara = (typeof CARA)[number]["v"];

/**
 * Isian uang yang sama untuk kasir dan pesanan. Statusnya berubah sambil mengetik: kurang, pas,
 * atau ada kembalian. `partial` berarti uang muka diperbolehkan.
 */
export function Bayar({ bill, amount, onAmount, method, onMethod, partial }: { bill: number; amount: number; onAmount: (n: number) => void; method: Cara; onMethod: (m: Cara) => void; partial?: boolean }) {
  const c = change(bill, amount), cash = method === "tunai";
  const box = c.state === "lebih" ? "bg-pistache-50 text-pistache-700" : c.state === "pas" ? "bg-pistache-50 text-pistache-700" : c.state === "kurang" ? "bg-rose-50 text-framboise-600" : "bg-milk text-mute";
  return (
    <div className="grid gap-3">
      <div role="group" aria-label="Cara bayar" className="grid grid-cols-3 gap-1.5 rounded-xl bg-bleu-50 p-1">
        {CARA.map((x) => <button key={x.v} type="button" aria-pressed={method === x.v} onClick={() => { onMethod(x.v); if (x.v !== "tunai") onAmount(bill); }} className={cx("min-h-11 rounded-[9px] px-2 font-semibold", method === x.v ? "bg-white text-bleu shadow-sm" : "text-mute")}>{x.l}</button>)}
      </div>
      <label className="block"><span className="mb-1.5 block font-semibold">{cash ? "Uang yang diterima" : "Jumlah yang masuk"}</span><NumberInput prefix="Rp" value={amount} max={cash ? 1_000_000_000 : bill} onChange={onAmount} /></label>
      <div className="flex flex-wrap gap-1.5">
        {(cash ? cashChips(bill) : [bill]).map((n) => <Button key={n} size="sm" look={amount === n ? "lembut" : "garis"} onClick={() => onAmount(n)}>{n === bill ? "Uang pas" : rupiah(n)}</Button>)}
        {partial && bill > 1 && <Button size="sm" look="garis" onClick={() => onAmount(Math.round(bill / 2))}>Setengah dulu</Button>}
      </div>
      <p role="status" aria-live="polite" className={cx("rounded-2xl px-4 py-3 leading-snug", box)}>
        {c.state === "kosong" && <>Tagihan <b className="angka font-semibold text-ink">{rupiah(bill)}</b>. Isi uang yang diterima.</>}
        {c.state === "kurang" && <><b className="block text-lg font-semibold">Kurang <span className="angka">{rupiah(c.left)}</span></b>{partial ? "Boleh disimpan sebagai uang muka. Sisanya ditagih nanti." : "Belum bisa disimpan sampai uangnya cukup."}</>}
        {c.state === "pas" && <b className="text-lg font-semibold">Uangnya pas</b>}
        {c.state === "lebih" && <><span className="block">Kembalian</span><b className="judul angka text-3xl">{rupiah(c.back)}</b></>}
      </p>
    </div>
  );
}
