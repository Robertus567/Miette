"use client";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cx, num, qtyUnit, rupiah } from "@/lib/core/format";
import { suggestPrice, verdict } from "@/lib/core/pricing";
import type { Costed } from "@/lib/server/queries";
import { setPrice } from "@/lib/actions/kitchen";
import { PriceBar } from "@/components/PriceParts";
import { Badge, Button, Confirm, Empty, Img, useAct } from "@/components/ui";
import { useMe } from "./ctx";
import { Kop, Section } from "./Kop";

const MARK = { sehat: ["hijau", "Untungnya sehat"], tipis: ["kuning", "Untungnya tipis"], rugi: ["merah", "Dijual rugi"] } as const;

export function Harga({ list, target }: { list: Costed[]; target: number }) {
  const me = useMe();
  const { busy, go } = useAct();
  const ready = list.filter((p) => p.lines.length), empty = list.filter((p) => !p.lines.length);
  const [id, setId] = useState(ready.find((p) => verdict(p.price, p.cost.hpp).state !== "sehat")?.id ?? ready[0]?.id ?? "");
  const [margin, setMargin] = useState(target);
  const [down, setDown] = useState(false);
  const p = ready.find((x) => x.id === id) ?? ready[0];
  if (!p) return (<><Kop k="prix" /><Empty img="/stasiun/prix.webp?v=2" title="Belum ada yang bisa dihitung" action={<Link href="/dapur/etalase" className="font-semibold text-bleu underline underline-offset-4">Isi resep di Etalase & Menu</Link>}>Modal dihitung dari resep dan harga bahan. Isi resep satu menu, lalu kembali ke sini.</Empty></>);
  const c = p.cost, tip = suggestPrice(c.hpp, margin), v = verdict(p.price, c.hpp), w = verdict(tip, c.hpp);
  const edit = me.can("vitrine.kelola");
  const mats = p.lines.map((l) => ({ ...l, cost: l.qty * l.unit_cost })).sort((a, b) => b.cost - a.cost), top = mats.slice(0, 2);
  const use = () => go(() => setPrice(p.id, tip), () => setDown(false));
  return (
    <>
      <Kop k="prix" note="Berapa modal satu roti, dan sebaiknya dijual berapa" />
      <div className="grid items-start gap-6 @4xl:grid-cols-[17rem_1fr]">
        <div className="gulir-x gulir flex gap-2 @4xl:max-h-[44rem] @4xl:flex-col @4xl:overflow-y-auto @4xl:pr-1">
          {ready.map((x) => { const k = verdict(x.price, x.cost.hpp); return <button key={x.id} type="button" aria-pressed={x.id === p.id} onClick={() => { setId(x.id); setMargin(target); }} className={cx("flex shrink-0 items-center gap-3 rounded-2xl border p-2 pr-4 text-left leading-snug", x.id === p.id ? "border-beurre-700 bg-beurre-50" : "border-line bg-white hover:border-beurre-400")}><Img src={x.image} size={48} className="size-12 object-contain" /><span><b className="block font-semibold">{x.name}</b><span className={cx("angka", k.state === "sehat" ? "text-pistache-700" : k.state === "tipis" ? "text-beurre-700" : "text-framboise-600")}>{k.state === "rugi" ? "Rugi" : "Untung"} {rupiah(Math.abs(k.profit))}</span></span></button>; })}
          {empty.length > 0 && <p className="px-1 leading-snug text-mute max-[899px]:hidden">Resep {empty.map((x) => x.name).join(", ")} belum diisi.</p>}
        </div>
        <div className="grid min-w-0 gap-7">
          <div className="kartu p-5 @2xl:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div><p className="text-mute">Modal satu {p.name}</p><p className="judul angka text-[clamp(2.2rem,1.8rem+2vw,3.2rem)]">{rupiah(c.hpp)}</p></div>
              <div className="@md:text-right"><p className="text-mute">Dijual sekarang</p><p className="judul angka text-3xl">{rupiah(p.price)}</p><Badge tone={MARK[v.state][0]}>{MARK[v.state][1]}</Badge></div>
            </div>
            <div className="mt-5"><PriceBar cost={c} price={p.price} /></div>
          </div>
          <Section title="Sebaiknya dijual berapa?">
            <div className="kartu p-5 @2xl:p-6">
              <label className="block"><span className="flex justify-between gap-3 font-semibold"><span>Mau untung berapa dari modal?</span><span className="angka">{num(margin)}%</span></span><input type="range" className="geser" min={10} max={200} step={5} value={margin} style={{ "--isi": `${((margin - 10) / 190) * 100}%` } as React.CSSProperties} onChange={(e) => setMargin(Number(e.target.value))} /></label>
              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-beurre-50 p-4">
                <div className="min-w-48 flex-1 leading-snug"><p className="judul angka text-3xl">{rupiah(tip)}</p><p>Untung {rupiah(w.profit)} tiap buah</p></div>
                {tip < p.price && <p className="basis-full leading-snug text-mute @2xl:basis-64">Harga sekarang {rupiah(p.price)} sudah untung lebih besar, jadi tidak perlu diubah.</p>}
                {edit && <Button look={tip > p.price ? "utama" : "garis"} busy={busy} disabled={tip === p.price} onClick={() => (tip < p.price ? setDown(true) : use())}>{tip === p.price ? "Sudah dipakai" : `Pakai ${rupiah(tip)}`}</Button>}
              </div>
            </div>
          </Section>
          <details className="kartu group overflow-hidden">
            <summary className="flex items-center justify-between gap-3 p-5"><span><b className="judul judul-3 font-normal">Biaya bahan untuk {p.yield_pcs} {p.name}</b><span className="block text-mute">{rupiah(p.materials)}, atau {rupiah(p.materials / Math.max(1, p.yield_pcs))} tiap buah</span></span><ChevronDown size={24} className="shrink-0 transition-transform group-open:rotate-180" /></summary>
            <ul className="divide-y divide-line border-t border-line">{mats.map((l) => { const pct = (l.cost / Math.max(1, p.materials)) * 100; return <li key={l.id} className="px-5 py-3"><div className="flex justify-between gap-3"><span className="min-w-0"><b className="font-semibold">{l.name}</b> <span className="text-mute">{qtyUnit(l.qty, l.unit)}</span></span><span className="angka shrink-0"><b className="font-semibold">{rupiah(l.cost)}</b> <span className="text-mute">{num(pct, 0)}%</span></span></div><div className="mt-1.5 h-2 rounded bg-croute-50"><div className="h-full rounded bg-croute" style={{ width: `${pct}%` }} /></div></li>; })}</ul>
            <div className="border-t border-line bg-milk p-5 leading-snug text-mute"><p>{top.length > 1 ? `${top[0].name} dan ${top[1].name.toLowerCase()} memakan ${num((top.reduce((a, l) => a + l.cost, 0) / Math.max(1, p.materials)) * 100, 0)}% biaya bahan. Kalau mau hemat, mulai dari sana.` : "Hanya ada satu bahan di resep ini."}</p>{me.isOwner && <p className="mt-2">Upah, gas atau listrik, sewa, dan bahan yang terbuang diatur di <Link href="/dapur/pengaturan?bagian=biaya" className="font-semibold text-bleu underline underline-offset-4">Pengaturan</Link>.</p>}</div>
          </details>
        </div>
      </div>
      <Confirm open={down} onClose={() => setDown(false)} busy={busy} danger={false} yes={`Turunkan ke ${rupiah(tip)}`} title={`Turunkan harga ${p.name}?`} onYes={use}>Harga sekarang {rupiah(p.price)} memberi untung {rupiah(v.profit)}. Dengan harga {rupiah(tip)}, untungnya menjadi {rupiah(w.profit)}. Harga di website dan kasir ikut berubah.</Confirm>
    </>
  );
}
