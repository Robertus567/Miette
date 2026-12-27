"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { cx, num, qtyUnit, rupiah } from "@/lib/core/format";
import { costOf, pricesFor, verdict, type CostResult } from "@/lib/core/pricing";
import type { Costed } from "@/lib/server/queries";
import { setPrice } from "@/lib/actions/kitchen";
import { PriceBar } from "@/components/PriceParts";
import { Badge, Button, Empty, Field, Img, Segment, Select, useAct } from "@/components/ui";
import { useMe } from "./ctx";
import { Kop, Section } from "./Kop";

type Rate = { wage: number; energy: number; loss: number; margin: number; fee: number };
const costWith = (p: Costed, rate: Rate, bump: { id: string; pct: number }): CostResult =>
  costOf({ materials: p.lines.reduce((a, l) => a + l.qty * l.unit_cost * (l.id === bump.id ? 1 + bump.pct / 100 : 1), 0), yield: p.yield_pcs, laborMin: p.labor_min, wagePerHour: rate.wage, bakeMin: p.bake_min, ovenLoads: p.loads, energyPerHour: rate.energy, packaging: p.packaging_cost, lossPct: rate.loss });
const MARK = { sehat: ["hijau", "Sehat"], tipis: ["kuning", "Tipis"], rugi: ["merah", "Rugi"] } as const;

export function Prix({ list, rate }: { list: Costed[]; rate: Rate }) {
  const me = useMe();
  const { busy, go } = useAct();
  const ready = list.filter((p) => p.lines.length);
  const [tab, setTab] = useState<"satu" | "semua" | "naik">("satu");
  const [id, setId] = useState(ready[0]?.id ?? "");
  const [margin, setMargin] = useState(rate.margin);
  const [bump, setBump] = useState({ id: "", pct: 15 });
  const ings = useMemo(() => { const m = new Map<string, { id: string; name: string; n: number }>(); for (const p of ready) for (const l of p.lines) m.set(l.id, { id: l.id, name: l.name, n: (m.get(l.id)?.n ?? 0) + 1 }); return [...m.values()].sort((a, b) => b.n - a.n); }, [ready]);
  const p = ready.find((x) => x.id === id) ?? ready[0];
  if (!p) return (<><Kop k="prix" /><Empty img="/stasiun/prix.webp" title="Belum ada yang bisa ditimbang" action={<Link href="/dapur/vitrine" className="font-semibold text-bleu underline underline-offset-4">Isi resep di Vitrine</Link>}>Juste Prix butuh resep dan harga bahan. Isi resep satu produk, lalu kembali ke sini.</Empty></>);
  const c = p.cost, tip = pricesFor(c.hpp, margin, rate.fee), v = verdict(p.price, c.hpp);
  const edit = me.can("vitrine.kelola");
  const chan = [
    { k: "Harga toko", n: tip.store, d: `Modal ditambah untung ${num(margin)}%` },
    { k: "Titip jual", n: tip.reseller, d: "Separuh untung menjadi bagian warung" },
    { k: "Aplikasi antar", n: tip.app, d: `Sudah menutup komisi ${num(rate.fee)}%` },
  ];
  const risen = ready.map((x) => { const n = costWith(x, rate, { id: bump.id || ings[0].id, pct: bump.pct }); return { x, n, a: verdict(x.price, x.cost.hpp), b: verdict(x.price, n.hpp) }; }).filter((r) => r.n.hpp - r.x.cost.hpp > 0.5).sort((a, b) => b.n.hpp - b.x.cost.hpp - (a.n.hpp - a.x.cost.hpp));
  return (
    <>
      <Kop k="prix" note="Modal dihitung per adonan, lalu dibagi per buah" />
      <Segment label="Bagian Juste Prix" tone="#8a5d00" value={tab} onChange={setTab} options={[{ value: "satu", label: "Timbang satu produk" }, { value: "semua", label: "Semua produk" }, { value: "naik", label: "Bila harga bahan naik" }]} />
      {tab === "satu" && (
        <div className="mt-5 grid items-start gap-6 @4xl:grid-cols-[17rem_1fr]">
          <div className="gulir-x flex gap-2 @4xl:max-h-[40rem] @4xl:flex-col @4xl:overflow-y-auto">
            {ready.map((x) => <button key={x.id} type="button" aria-pressed={x.id === p.id} onClick={() => setId(x.id)} className={cx("flex shrink-0 items-center gap-3 rounded-2xl border p-2 pr-4 text-left leading-snug", x.id === p.id ? "border-beurre-700 bg-beurre-50" : "border-line bg-white hover:border-beurre-400")}><Img src={x.image} size={48} className="size-12 object-contain" /><span><b className="block font-semibold">{x.name}</b><span className="angka text-mute">{rupiah(x.price)}</span></span></button>)}
          </div>
          <div className="grid gap-6">
            <div className="kartu p-5 @2xl:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div><p className="text-mute">Modal satu {p.name}</p><p className="judul angka text-[clamp(2.2rem,1.8rem+2vw,3.2rem)]">{rupiah(c.hpp)}</p></div>
                <div className="@md:text-right"><p className="text-mute">Dijual sekarang</p><p className="judul angka text-3xl">{rupiah(p.price)}</p><Badge tone={MARK[v.state][0]}>{MARK[v.state][1]}, {num(v.pct, 0)}% dari harga jual</Badge></div>
              </div>
              <div className="mt-5"><PriceBar parts={c.perPiece} hpp={c.hpp} price={p.price} /></div>
              <p className="mt-4 text-mute">Satu adonan menghasilkan {p.yield_pcs} buah, bermodal {rupiah(c.batchTotal)}, dan butuh {p.loads} kali masuk oven. Bahan sudah ditambah susut {num(rate.loss)}%.</p>
            </div>
            <Section title="Harga yang disarankan" sub="Dibulatkan ke pecahan yang enak dibayar tunai.">
              <label className="mb-4 block"><span className="flex justify-between font-semibold"><span>Target untung dari modal</span><span className="angka">{num(margin)}%</span></span><input type="range" className="geser" min={10} max={200} step={5} value={margin} style={{ "--isi": `${((margin - 10) / 190) * 100}%` } as React.CSSProperties} onChange={(e) => setMargin(Number(e.target.value))} /></label>
              <div className="grid gap-3 @2xl:grid-cols-3">{chan.map((h, i) => <div key={h.k} className={cx("rounded-[20px] p-5", i ? "border border-line bg-white" : "bg-beurre")}><p className="font-semibold">{h.k}</p><p className="judul angka text-3xl">{rupiah(h.n)}</p><p className={cx("mt-1 leading-snug", i > 0 && "text-mute")}>{h.d}</p>{!i && edit && <Button size="sm" look="garis" className="mt-3 w-full border-0" busy={busy} disabled={h.n === p.price} onClick={() => go(() => setPrice(p.id, h.n))}>{h.n === p.price ? "Sudah dipakai" : "Pakai harga ini"}</Button>}</div>)}</div>
            </Section>
            <Section title="Bahan yang paling memakan modal">
              <ul className="kartu divide-y divide-line overflow-hidden">{p.lines.map((l) => { const n = l.qty * l.unit_cost, w = (n / Math.max(1, p.materials)) * 100; return <li key={l.id} className="px-5 py-3"><div className="flex justify-between gap-3"><span><b className="font-semibold">{l.name}</b> <span className="text-mute">{qtyUnit(l.qty, l.unit)}</span></span><span className="angka font-semibold">{rupiah(n)}</span></div><div className="mt-1.5 h-2 rounded bg-croute-50"><div className="h-full rounded bg-croute" style={{ width: `${w}%` }} /></div></li>; })}</ul>
            </Section>
          </div>
        </div>
      )}
      {tab === "semua" && (
        <div className="kartu mt-5 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left"><thead className="bg-beurre-50"><tr>{["Produk", "Modal", "Harga jual", "Untung", "Saran toko", "Keadaan"].map((h, i) => <th key={h} className={cx("px-4 py-3 font-semibold", i > 0 && i < 5 && "text-right")}>{h}</th>)}</tr></thead><tbody className="divide-y divide-line">
          {list.map((x) => { const k = verdict(x.price, x.cost.hpp), has = x.lines.length > 0; return <tr key={x.id} className="hover:bg-bleu-50"><td className="px-4 py-2.5"><button type="button" disabled={!has} onClick={() => { setId(x.id); setTab("satu"); }} className="flex items-center gap-3 text-left font-semibold"><Img src={x.image} size={44} className="size-11 object-contain" />{x.name}</button></td><td className="angka px-4 text-right">{has ? rupiah(x.cost.hpp) : "-"}</td><td className="angka px-4 text-right">{rupiah(x.price)}</td><td className="angka px-4 text-right">{has ? rupiah(k.profit) : "-"}</td><td className="angka px-4 text-right">{has ? rupiah(pricesFor(x.cost.hpp, rate.margin, rate.fee).store) : "-"}</td><td className="px-4">{has ? <Badge tone={MARK[k.state][0]}>{MARK[k.state][1]}</Badge> : <Badge tone="abu">Resep kosong</Badge>}</td></tr>; })}
        </tbody></table></div></div>
      )}
      {tab === "naik" && (
        <div className="mt-5 grid gap-6">
          <div className="kartu grid gap-5 p-5 @2xl:grid-cols-2 @2xl:p-6"><Field label="Bahan yang naik"><Select value={bump.id || ings[0].id} onChange={(e) => setBump({ ...bump, id: e.target.value })}>{ings.map((i) => <option key={i.id} value={i.id}>{i.name} (dipakai {i.n} produk)</option>)}</Select></Field><label className="block"><span className="flex justify-between font-semibold"><span>Kenaikan harga</span><span className="angka">{bump.pct}%</span></span><input type="range" className="geser mt-2" min={5} max={100} step={5} value={bump.pct} style={{ "--isi": `${((bump.pct - 5) / 95) * 100}%` } as React.CSSProperties} onChange={(e) => setBump({ ...bump, pct: Number(e.target.value) })} /></label></div>
          <ul className="grid gap-3 @3xl:grid-cols-2">{risen.map(({ x, n, a, b }) => <li key={x.id} className="kartu flex items-center gap-4 p-4"><Img src={x.image} size={72} className="size-18 object-contain" /><div className="min-w-0 flex-1 leading-snug"><p className="font-semibold">{x.name}</p><p className="angka">Modal {rupiah(x.cost.hpp)} menjadi <b className="font-semibold">{rupiah(n.hpp)}</b></p><p className="angka text-mute">Untung {rupiah(a.profit)} menjadi {rupiah(b.profit)}</p><div className="mt-1.5 flex flex-wrap gap-1.5"><Badge tone={MARK[b.state][0]}>{MARK[b.state][1]}</Badge>{pricesFor(n.hpp, rate.margin, rate.fee).store > x.price && <Badge tone="kuning">Saran {rupiah(pricesFor(n.hpp, rate.margin, rate.fee).store)}</Badge>}</div></div></li>)}</ul>
          <p className="text-mute">Ini hanya simulasi. Harga jual dan harga bahan tidak berubah.</p>
        </div>
      )}
      <p className="mt-8 text-mute">Upah {rupiah(rate.wage)} per jam, energi oven {rupiah(rate.energy)} per jam.{me.isOwner && <> <Link href="/dapur/pengaturan" className="font-semibold text-bleu underline underline-offset-4">Ubah di Pengaturan</Link></>}</p>
    </>
  );
}
