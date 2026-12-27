"use client";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { artSrc } from "@/lib/core/art";
import { cx, num, qtyUnit, rupiah } from "@/lib/core/format";
import { discounted, freshness, suggestDiscount } from "@/lib/core/freshness";
import { planLoads } from "@/lib/core/oven";
import { parseChat } from "@/lib/core/parseChat";
import { PRESETS } from "@/lib/core/perms";
import { costOf, pricesFor, verdict } from "@/lib/core/pricing";
import { PALETTES } from "@/lib/core/site";
import { STATIONS, stationImg } from "@/lib/core/stations";
import { clock, HOUR, MIN, atClock, startOfDay, whenIn, duration } from "@/lib/core/time";
import type { MenuItem } from "@/lib/server/seed";
import { PriceBar } from "@/components/PriceParts";
import { Badge, Segment, Select, Stepper, useMounted } from "@/components/ui";

const Pic = ({ k, className }: { k: string; className?: string }) => /* eslint-disable-next-line @next/next/no-img-element */ <img src={artSrc(k)} alt="" width={160} height={160} loading="lazy" className={cx("object-contain", className)} />;
export function Geser({ label, value, onChange, min, max, step = 1, show }: { label: string; value: number; onChange: (n: number) => void; min: number; max: number; step?: number; show: ReactNode }) {
  return <label className="block"><span className="mb-1 flex items-baseline justify-between gap-3"><span className="font-semibold">{label}</span><span className="angka judul text-[1.3rem]">{show}</span></span><input type="range" className="geser" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ "--isi": `${((value - min) / (max - min)) * 100}%` } as CSSProperties} /></label>;
}

/* Comptoir: chat bebas menjadi pesanan. */
const CONTOH = ["Halo kak, aku Ratna. Mau pesan brioche 6 sama kukis 10 buat besok jam 4 sore ya, 081234567890", "Pesan 2 lusin croissant dan 3 baguette, diambil sabtu jam 8 pagi. Nama Yusuf"];
export function PeragaChat({ menu }: { menu: MenuItem[] }) {
  const [text, setText] = useState(CONTOH[0]);
  const mounted = useMounted();
  const d = useMemo(() => (mounted ? parseChat(text, menu.map((m) => ({ id: m.key, name: m.name })), Date.now()) : null), [text, menu, mounted]);
  const total = d?.items.reduce((a, i) => a + i.qty * menu.find((m) => m.key === i.productId)!.price, 0) ?? 0;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div><label className="block"><span className="mb-1.5 block font-semibold">Chat dari pembeli</span><textarea className="isian resize-none leading-relaxed" rows={5} maxLength={400} value={text} onChange={(e) => setText(e.target.value)} /></label><div className="mt-2 flex flex-wrap gap-2">{CONTOH.map((c, i) => <button key={c} type="button" onClick={() => setText(c)} className="min-h-10 rounded-xl bg-white px-3.5 font-semibold text-bleu-600 hover:bg-bleu-100">Contoh {i + 1}</button>)}</div></div>
      <div className="rounded-2xl border-l-[7px] border-framboise bg-white p-5" aria-live="polite">
        <p className="judul text-[1.35rem]">{d?.customer || "Nama belum disebut"}</p>
        <p className="text-mute">{d?.phone || "Nomor belum disebut"}</p>
        <ul className="my-3 grid gap-1.5 border-y border-line py-3">{d?.items.length ? d.items.map((i) => { const m = menu.find((x) => x.key === i.productId)!; return <li key={i.productId} className="flex items-center gap-3"><Pic k={m.art} className="size-10" /><span className="flex-1">{m.name}</span><b className="angka font-semibold">{i.qty}</b></li>; }) : <li className="text-mute">Belum ada produk yang dikenali.</li>}</ul>
        <p className="flex justify-between gap-3"><span>Diambil {d?.dueAt ? whenIn(d.dueAt) : "belum disebut"}</span><b className="angka font-semibold">{rupiah(total)}</b></p>
      </div>
    </div>
  );
}

/* Fournée: jadwal dihitung mundur memakai penjadwal yang sama dengan di aplikasi. */
const SEG = [["Aduk", "#2f4fb5"], ["Istirahat", "#bfd0f6"], ["Panggang", "#dd4f27"], ["Dingin", "#ffd56b"]] as const;
export function PeragaOven({ menu }: { menu: MenuItem[] }) {
  const [k, setK] = useState(menu[0].key), [h, setH] = useState(9), [n, setN] = useState(24);
  const m = menu.find((x) => x.key === k)!;
  const day = startOfDay(Date.UTC(2027, 0, 5)), now = atClock(day - HOUR * 6, "19:00"), due = day + h * HOUR;
  const loads = planLoads([{ key: "x", productId: k, qty: n, dueAt: due, spec: m.spec }], [{ id: "a", name: "Oven Dek", trays: 4 }], [{ ovenId: "a", start: atClock(day, "06:30"), end: atClock(day, "07:00") }], { open: "04:00", close: "21:30", now }).sort((a, b) => a.prepStart - b.prepStart);
  const t0 = Math.min(...loads.map((l) => Math.max(l.prepStart, day + 3 * HOUR))) - 20 * MIN, t1 = Math.max(due, ...loads.map((l) => l.readyAt)) + 25 * MIN;
  const x = (t: number) => `${Math.max(0, ((t - t0) / (t1 - t0)) * 100)}%`, w = (a: number, b: number) => `${Math.max(0, ((b - Math.max(a, t0)) / (t1 - t0)) * 100)}%`;
  return (
    <div className="grid gap-6">
      <div className="grid items-end gap-4 md:grid-cols-[1.1fr_auto_1.3fr] md:gap-7">
        <label className="block"><span className="mb-1.5 block font-semibold">Roti</span><Select value={k} onChange={(e) => setK(e.target.value)}>{menu.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}</Select></label>
        <div><span className="mb-1.5 block font-semibold">Jumlah</span><Stepper value={n} min={1} max={96} onChange={setN} label="Jumlah roti" /></div>
        <Geser label="Diambil" value={h} min={6} max={18} step={0.5} onChange={setH} show={clock(due)} />
      </div>
      <div className="rounded-2xl bg-white p-4 sm:p-5" aria-live="polite">
        {loads.map((l, i) => { const mixEnd = l.prepStart + m.spec.prepMin * MIN; return (
          <div key={i} className={cx(i > 0 && "mt-5")}>
            <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1"><b className="font-semibold">{l.qty} buah, {l.trays} loyang</b>{l.overnight && <Badge tone="biru">Aduk malam sebelumnya {clock(l.prepStart)}</Badge>}{l.late && <Badge tone="merah">Baru siap {clock(l.readyAt)}</Badge>}</p>
            <div className="relative h-12 overflow-hidden rounded-xl bg-bleu-50">{([[l.prepStart, mixEnd], [mixEnd, l.bakeStart], [l.bakeStart, l.bakeEnd], [l.bakeEnd, l.readyAt]] as const).map(([a, b], j) => b > t0 && <span key={j} className="absolute inset-y-0" style={{ left: x(a), width: w(a, b), background: SEG[j][1] }} />)}<span className="absolute inset-y-0 w-1 bg-ink" style={{ left: x(due) }} /></div>
            <ol className="angka mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-5">{([["Aduk", l.prepStart, SEG[0][1]], ["Istirahat", mixEnd, SEG[1][1]], ["Masuk oven", l.bakeStart, SEG[2][1]], ["Diangkat", l.bakeEnd, SEG[3][1]], ["Diambil", due, "#1b2550"]] as const).map(([t, at, c]) => <li key={t} className="border-l-4 pl-2.5 leading-tight" style={{ borderColor: c }}><span className="text-mute">{t}</span><b className="judul block text-[1.25rem] font-normal">{clock(at)}</b></li>)}</ol>
          </div>); })}
      </div>
      <p className="text-mute">Contoh ini memakai satu oven empat loyang yang sudah terisi baguette dari 06.30 sampai 07.00.</p>
    </div>
  );
}

/* Garde-Manger: apakah bahan cukup. */
export function PeragaBahan({ item, stock }: { item: MenuItem; stock: Record<string, number> }) {
  const [n, setN] = useState(96);
  const rows = item.recipe.filter((r) => r.key in stock).map((r) => { const need = (r.qty * n) / item.cost.yield, have = stock[r.key]; return { ...r, need, have, left: have - need }; });
  const short = rows.filter((r) => r.left < 0);
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-3"><Pic k={item.art} className="size-16" /><b className="judul text-[1.3rem] font-normal">{item.name}</b></div><Stepper value={n} min={12} max={240} onChange={setN} label="Jumlah croissant" /></div>
      <ul className="grid gap-3.5">{rows.map((r) => <li key={r.key}><p className="mb-1 flex justify-between gap-3"><span className="font-semibold">{r.name}</span><span className={cx("angka", r.left < 0 && "font-semibold text-framboise-600")}>{r.left < 0 ? `Kurang ${qtyUnit(-r.left, r.unit)}` : `Sisa ${qtyUnit(r.left, r.unit)}`}</span></p><span className="block h-4 overflow-hidden rounded-md bg-pistache-100"><span className="block h-full transition-[width] duration-300" style={{ width: `${Math.min(100, (r.need / r.have) * 100)}%`, background: r.left < 0 ? "#c22852" : "#5e9b4e" }} /></span></li>)}</ul>
      <p className="mt-4 font-semibold" aria-live="polite">{short.length ? `${short.map((s) => s.name).join(" dan ")} masuk daftar belanja.` : "Semua bahan cukup."}</p>
    </div>
  );
}

/* Juste Prix: harga mentega naik, harga jual ikut dihitung. */
export function PeragaHarga({ item }: { item: MenuItem }) {
  const b = item.recipe.find((r) => r.key === "mentega")!;
  const [kg, setKg] = useState(b.unitCost * 1000), [margin, setMargin] = useState(70), [price, setPrice] = useState(item.price);
  const cost = costOf({ ...item.cost, materials: item.cost.materials + b.qty * (kg / 1000 - b.unitCost) });
  const p = pricesFor(cost.hpp, margin, 20), v = verdict(price, cost.hpp);
  return (
    <div className="grid gap-6">
      <div className="grid gap-x-8 gap-y-4 md:grid-cols-3">
        <Geser label="Mentega per kg" value={kg} min={80000} max={260000} step={4000} onChange={setKg} show={rupiah(kg)} />
        <Geser label="Untung dari modal" value={margin} min={20} max={300} step={5} onChange={setMargin} show={`${margin}%`} />
        <Geser label="Harga jualmu" value={price} min={5000} max={35000} step={500} onChange={setPrice} show={rupiah(price)} />
      </div>
      <div className="rounded-2xl bg-white p-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><b className="judul text-[1.3rem] font-normal">Satu {item.name}</b><Badge tone={v.state === "sehat" ? "hijau" : v.state === "tipis" ? "kuning" : "merah"}>{v.state === "sehat" ? "Untung sehat" : v.state === "tipis" ? "Untung tipis" : "Menjual rugi"}, {Math.round(v.pct)}% dari harga</Badge></div><PriceBar parts={cost.perPiece} hpp={cost.hpp} price={price} /></div>
      <dl className="grid gap-3 sm:grid-cols-3">{([["Saran di toko", p.store], ["Titip jual", p.reseller], ["Aplikasi antar", p.app]] as const).map(([l, x]) => <div key={l} className="flex items-baseline justify-between gap-2 border-t-[3px] border-beurre-400 pt-2.5 sm:block"><dt>{l}</dt><dd className="judul angka text-[1.45rem]">{rupiah(x)}</dd></div>)}</dl>
    </div>
  );
}

/* Vitrine dan Dernière Miette: umur roti menentukan label dan harga hemat. */
export function PeragaSisa({ item }: { item: MenuItem }) {
  const S = item.spec.shelf;
  const [h, setH] = useState(18);
  const f = freshness(0, S * HOUR, h * HOUR), cost = costOf(item.cost), off = f.state === "segera" ? suggestDiscount(f.ratio, item.price, cost.perPiece.materials) : 0;
  const L = { hangat: ["Masih hangat", "#dd4f27", "Tampil paling depan di etalase dan website."], segar: ["Segar", "#5e9b4e", "Dijual dengan harga penuh."], segera: ["Segera dijual", "#c4762f", "Miette menyarankan harga hemat dan menampilkannya di website."], lewat: ["Lewat batas segar", "#c22852", "Tidak bisa dijual lagi. Catat sebagai donasi, diolah, atau dibuang."] }[f.state];
  return (
    <div className="grid items-center gap-6 md:grid-cols-[13rem_1fr]">
      <div className="relative mx-auto w-52"><Pic k={item.art} className={cx("w-full transition-[filter] duration-500", f.state === "lewat" && "grayscale")} /><span className="judul angka absolute -right-1 bottom-0 rounded-lg rounded-tl-none bg-beurre px-3.5 py-2 text-[1.35rem]">{f.state === "lewat" ? "Rp0" : rupiah(discounted(item.price, off))}</span></div>
      <div><Geser label="Umur sejak matang" value={h} min={0} max={S + 2} step={0.5} onChange={setH} show={duration(h * 60)} /><div className="mt-4" aria-live="polite"><p className="judul text-[1.5rem]" style={{ color: L[1] }}>{L[0]}{off > 0 && `, hemat ${off}%`}</p><p className="mt-1">{L[2]}</p><p className="mt-1 text-mute">Modal bahan {rupiah(cost.perPiece.materials)}. Harga hemat berhenti sebelum menyentuh angka itu.</p></div></div>
    </div>
  );
}

/* Brigade: izin menentukan benda yang bisa dibuka. */
export function PeragaIzin() {
  const [r, setR] = useState("Baker");
  const perms = PRESETS.find((p) => p.name === r)?.perms;
  const on = (s: (typeof STATIONS)[number]) => !perms || !s.perm || (s.perm !== "pemilik" && perms.includes(s.perm));
  return <div><Segment full label="Peran" tone="#6a4fc0" value={r} onChange={setR} options={["Pemilik", ...PRESETS.map((p) => p.name)].map((n) => ({ value: n, label: n }))} /><ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4" aria-live="polite">{STATIONS.filter((s) => s.key !== "atur").map((s) => <li key={s.key} className={cx("rounded-2xl bg-white p-2 text-center leading-tight transition-opacity duration-300", !on(s) && "opacity-30")}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={stationImg(s.key)} alt="" loading="lazy" className={cx("mx-auto h-16 object-contain", !on(s) && "grayscale")} /><span className="mt-1 block font-semibold">{s.name}</span><span className="sr-only">{on(s) ? "bisa dibuka" : "terkunci"}</span></li>)}</ul></div>;
}

/* Enseigne: ganti warna, lihat hasilnya. */
export function PeragaWarna() {
  const [k, setK] = useState(0), [side, setSide] = useState<"kiri" | "kanan">("kanan"), [ratio, setRatio] = useState(55);
  const p = PALETTES[k];
  return (
    <div className="grid gap-5 md:grid-cols-[1fr_15rem]">
      <div className="overflow-hidden rounded-2xl border border-line" style={{ background: p.bg, color: p.ink }}>
        <div className="flex items-center justify-between px-5 py-3.5"><b className="judul text-[1.2rem] font-normal">Tokomu</b><span className="rounded-xl px-4 py-2 font-semibold" style={{ background: p.brand, color: p.onBrand }}>Pesan</span></div>
        <div className={cx("flex items-center gap-4 p-5 sm:p-7", side === "kiri" && "flex-row-reverse")} style={{ background: p.soft }}><div className="transition-[width] duration-300" style={{ width: `${ratio}%` }}><p className="judul text-[clamp(1.25rem,4vw,1.9rem)] leading-tight">Roti pertama matang jam tujuh</p><p className="mt-2 leading-snug" style={{ color: p.muted }}>Diantar hangat ke rumahmu.</p></div><div className="min-w-0 flex-1 rounded-2xl p-2" style={{ background: p.bg }}><Pic k="rol" className="w-full" /></div></div>
      </div>
      <div className="grid content-start gap-4"><div><p className="mb-2 font-semibold">Warna</p><div className="grid grid-cols-6 gap-2 md:grid-cols-3">{PALETTES.map((x, i) => <button key={x.key} type="button" aria-label={x.label} aria-pressed={i === k} onClick={() => setK(i)} className="flex h-12 overflow-hidden rounded-xl outline-offset-2 aria-pressed:outline-3 aria-pressed:outline-bleu"><i className="flex-1" style={{ background: x.brand }} /><i className="flex-1" style={{ background: x.soft }} /></button>)}</div></div><Segment full label="Posisi gambar" value={side} onChange={setSide} options={[{ value: "kiri", label: "Kiri" }, { value: "kanan", label: "Kanan" }]} /><Geser label="Lebar teks" value={ratio} min={35} max={65} step={5} onChange={setRatio} show={`${ratio}%`} /></div>
    </div>
  );
}
