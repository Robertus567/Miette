"use client";
import { CircleAlert, CircleCheck, Lock, MousePointerClick } from "lucide-react";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { artSrc } from "@/lib/core/art";
import { cx, qtyUnit, rupiah } from "@/lib/core/format";
import { discountNow, discountStart, discountSteps, DEFAULT_RULE, freshness, sellLifeHours } from "@/lib/core/freshness";
import { planLoads, whyTime } from "@/lib/core/oven";
import { parseChat } from "@/lib/core/parseChat";
import { PRESETS } from "@/lib/core/perms";
import { costOf, suggestPrice, verdict } from "@/lib/core/pricing";
import { PALETTES } from "@/lib/core/site";
import { STATIONS, stationImg } from "@/lib/core/stations";
import { clock, duration, HOUR, MIN, atClock, startOfDay, whenIn } from "@/lib/core/time";
import type { MenuItem } from "@/lib/server/seed";
import { PriceBar } from "@/components/PriceParts";
import { TigaJam } from "@/components/TigaJam";
import { Badge, Img, Segment, Select, Stepper, useMounted } from "@/components/ui";

/** Tanda yang sama di setiap peraga, supaya pengunjung tahu ini contoh yang bisa diubah. */
export const Simulasi = ({ children = "Angkanya contoh. Ubah, dan hasilnya ikut berubah.", className }: { children?: ReactNode; className?: string }) => (
  <p className={cx("flex items-start gap-2.5 leading-snug", className)}><span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-ink px-2.5 py-1 font-semibold text-white"><MousePointerClick size={17} aria-hidden="true" />Simulasi</span><span className="pt-1">{children}</span></p>
);
export function Geser({ label, value, onChange, min, max, step = 1, show }: { label: string; value: number; onChange: (n: number) => void; min: number; max: number; step?: number; show: ReactNode }) {
  return <label className="block"><span className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3"><span className="font-semibold">{label}</span><span className="angka judul shrink-0 text-[1.3rem]">{show}</span></span><input type="range" className="geser" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ "--isi": `${((value - min) / (max - min)) * 100}%` } as CSSProperties} /></label>;
}

/* Pesanan: chat bebas menjadi pesanan. Pembacanya sama dengan di aplikasi. */
const CONTOH: [string, string][] = [
  ["Biasa", "Halo kak, aku Ratna. Mau pesan brioche 6 sama kukis 10 buat besok jam 4 sore ya, 081234567890"],
  ["Pakai lusin", "Pesan 2 lusin croissant dan 3 baguette, diambil sabtu jam 8 pagi. Nama Yusuf"],
  ["Ada yang tidak dijual", "Pagi, saya Dina. Pesan tart stroberi 4, lapis legit 2, sama muffin setengah lusin. Lusa jam 10 ya"],
];
export function PeragaChat({ menu }: { menu: MenuItem[] }) {
  const [text, setText] = useState(CONTOH[0][1]);
  const mounted = useMounted();
  const d = useMemo(() => (mounted ? parseChat(text, menu.map((m) => ({ id: m.key, name: m.name })), Date.now()) : null), [text, menu, mounted]);
  const rows = (d?.items ?? []).map((i) => ({ ...i, m: menu.find((x) => x.key === i.match.id) }));
  const total = rows.reduce((a, r) => a + r.qty * (r.m?.price ?? 0), 0), open = rows.filter((r) => !r.m).length;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
      <div>
        <label className="block"><span className="mb-1.5 block font-semibold">Chat dari pembeli</span><textarea className="isian resize-none leading-relaxed" rows={6} maxLength={400} value={text} onChange={(e) => setText(e.target.value)} /></label>
        <div className="mt-2 flex flex-wrap gap-2">{CONTOH.map(([n, c]) => <button key={n} type="button" aria-pressed={c === text} onClick={() => setText(c)} className="min-h-11 rounded-xl bg-white px-3.5 font-semibold text-bleu-600 hover:bg-bleu-100 aria-pressed:bg-bleu aria-pressed:text-white">{n}</button>)}</div>
      </div>
      <div className="flex flex-col rounded-2xl border-l-[7px] border-framboise bg-white p-5" aria-live="polite">
        <p className="judul text-[1.35rem]">{d?.customer || "Nama belum disebut"}</p>
        <p className="text-mute">{d?.phone || "Nomor belum disebut"}</p>
        <ul className="my-3 grid gap-3 border-y border-line py-3">
          {rows.length ? rows.map((r, i) => (
            <li key={i} className="flex items-start gap-3">
              {r.m ? <Img src={artSrc(r.m.art)} size={44} className="size-11 shrink-0 object-contain" /> : <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-beurre-100 text-beurre-700"><CircleAlert size={22} /></span>}
              <span className="min-w-0 flex-1 leading-snug"><span className="block font-medium break-words">{r.m?.name ?? `“${r.raw}”`}</span>{(r.match.why || r.qtyCheck || !r.m) && <span className="block text-beurre-700">{[r.match.why || (!r.m && "Belum ada di menu"), r.qtyCheck].filter(Boolean).join(". ")}</span>}</span>
              <b className="angka pt-0.5 font-semibold">{r.qty}</b>
            </li>)) : <li className="text-mute">Belum ada roti yang disebut.</li>}
        </ul>
        <p className="flex flex-wrap justify-between gap-x-3"><span>Diambil {d?.dueAt ? whenIn(d.dueAt) : "belum disebut"}</span><b className="angka font-semibold">{rupiah(total)}</b></p>
        <p className="mt-3 flex items-start gap-2 leading-snug">{open ? <><CircleAlert size={20} className="mt-0.5 shrink-0 text-beurre-700" />{open} baris perlu kamu putuskan dulu: pilih dari menu, jadikan pesanan khusus, atau lewati.</> : rows.length ? <><CircleCheck size={20} className="mt-0.5 shrink-0 text-pistache" />Semua dikenali. Kamu tinggal memeriksa lalu menyimpan.</> : null}</p>
      </div>
    </div>
  );
}

/* Jadwal Produksi: dihitung mundur dari jam ambil memakai penjadwal yang sama dengan di aplikasi. */
export function PeragaOven({ menu }: { menu: MenuItem[] }) {
  const [k, setK] = useState(menu[0].key), [h, setH] = useState(9), [n, setN] = useState(24);
  const m = menu.find((x) => x.key === k)!;
  const day = startOfDay(Date.UTC(2027, 0, 5)), now = atClock(day - HOUR * 6, "15:00"), due = day + h * HOUR;
  const busy = { ovenId: "a", start: atClock(day, "07:15"), end: atClock(day, "08:15"), label: "Baguette" };
  const loads = planLoads([{ key: "x", productId: k, qty: n, dueAt: due, spec: m.spec }], [{ id: "a", name: "Oven besar", trays: 4 }], [busy], { open: "04:00", close: "21:30", now }).sort((a, b) => a.bakeStart - b.bakeStart);
  const from = Math.min(...loads.map((l) => l.bakeStart), busy.start) - 30 * MIN, to = Math.max(due, busy.end, ...loads.map((l) => l.readyAt)) + 20 * MIN;
  const at = (a: number, b: number) => ({ left: `${((a - from) / (to - from)) * 100}%`, width: `${((b - a) / (to - from)) * 100}%` });
  const first = loads.reduce((a, l) => Math.min(a, l.prepStart), Infinity), late = loads.some((l) => l.late), why = [...new Set(loads.map((l) => whyTime(l)).filter(Boolean))].join(" ");
  return (
    <div className="grid gap-6">
      <div className="grid items-end gap-4 md:grid-cols-[1.1fr_auto_1.3fr] md:gap-7">
        <label className="block"><span className="mb-1.5 block font-semibold">Roti yang dipesan</span><Select value={k} onChange={(e) => setK(e.target.value)}>{menu.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}</Select></label>
        <div><span className="mb-1.5 block font-semibold">Jumlah</span><Stepper value={n} min={1} max={96} onChange={setN} label="Jumlah roti" /></div>
        <Geser label="Diambil besok jam" value={h} min={7} max={18} step={0.5} onChange={setH} show={clock(due)} />
      </div>
      <div className="rounded-2xl bg-white p-4 sm:p-6" aria-live="polite">
        <p className="text-[1.15rem] leading-snug"><b className="font-semibold">Saran Miette:</b> {late ? <>pesanan ini baru siap jam {clock(Math.max(...loads.map((l) => l.readyAt)))}. Tawarkan jam ambil yang lebih siang.</> : <>mulai {whenIn(first, now)} supaya siap diambil jam {clock(due)}.</>}</p>
        {why && !late && <p className="mt-1.5 flex items-start gap-2 text-mute"><CircleAlert size={20} className="mt-0.5 shrink-0" />{why}</p>}
        <div className="mt-4 grid gap-4">{loads.map((l, i) => <div key={i}>{loads.length > 1 && <p className="mb-1.5 font-semibold">Panggangan {i + 1}: {l.qty} buah, {l.trays} loyang</p>}<TigaJam start={l.prepStart} bake={l.bakeStart} ready={l.readyAt} now={now} /></div>)}</div>
        <div className="mt-6"><p className="mb-1.5 font-semibold">Isi oven besok</p>
          <div className="relative h-13 overflow-hidden rounded-xl bg-bleu-50">
            <span className="absolute inset-y-1 grid place-items-center overflow-hidden rounded-lg bg-[#cfc6bb] px-1" style={at(busy.start, busy.end)} />
            {loads.map((l, i) => <span key={i} className="absolute inset-y-1 rounded-lg bg-braise" style={at(l.bakeStart, l.bakeEnd)} />)}
            <span className="absolute inset-y-0 w-1 bg-ink" style={{ left: at(due, due).left }} />
          </div>
          <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5">{[["#dd4f27", m.name], ["#cfc6bb", `Baguette pesanan lain, ${clock(busy.start)} sampai ${clock(busy.end)}`], ["#1b2550", `Diambil ${clock(due)}`]].map(([c, t]) => <li key={c} className="flex items-center gap-2"><span className="size-4 shrink-0 rounded-[5px]" style={{ background: c }} />{t}</li>)}</ul>
        </div>
      </div>
    </div>
  );
}

/* Stok Bahan: apakah bahan cukup. */
export function PeragaBahan({ item, stock }: { item: MenuItem; stock: Record<string, number> }) {
  const [n, setN] = useState(96);
  const rows = item.recipe.filter((r) => r.key in stock).map((r) => { const need = (r.qty * n) / item.cost.yield, have = stock[r.key]; return { ...r, need, have, left: have - need }; });
  const short = rows.filter((r) => r.left < -0.001);
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-3"><Img src={artSrc(item.art)} size={64} className="size-16 object-contain" /><span><span className="block text-mute">Mau membuat</span><b className="judul text-[1.3rem] font-normal">{item.name}</b></span></div><Stepper value={n} min={12} max={240} onChange={setN} label={`Jumlah ${item.name}`} /></div>
      <ul className="grid gap-4">{rows.map((r) => <li key={r.key}><p className="mb-1 flex flex-wrap justify-between gap-x-3"><span className="font-semibold">{r.name}</span><span className={cx("angka", r.left < -0.001 && "font-semibold text-framboise-600")}>{r.left < -0.001 ? `Kurang ${qtyUnit(-r.left, r.unit)}` : `Sisa ${qtyUnit(Math.max(0, r.left), r.unit)}`}</span></p><span className="block h-4 overflow-hidden rounded-md bg-pistache-100"><span className="block h-full transition-[width] duration-300" style={{ width: `${Math.min(100, (r.need / r.have) * 100)}%`, background: r.left < -0.001 ? "#c22852" : "#5e9b4e" }} /></span><span className="mt-1 block text-mute">Perlu {qtyUnit(r.need, r.unit)} dari {qtyUnit(r.have, r.unit)}</span></li>)}</ul>
      <p className="mt-5 font-semibold" aria-live="polite">{short.length ? `${short.map((s) => s.name).join(" dan ")} masuk daftar belanja.` : "Semua bahan cukup."}</p>
    </div>
  );
}

/* Harga Jual: harga mentega naik, modal ikut naik. */
export function PeragaHarga({ item }: { item: MenuItem }) {
  const b = item.recipe.find((r) => r.key === "mentega")!, old = b.unitCost * 1000;
  const [kg, setKg] = useState(old), [margin, setMargin] = useState(100), [price, setPrice] = useState(item.price);
  const cost = costOf({ ...item.cost, materials: item.cost.materials + b.qty * (kg / 1000 - b.unitCost) });
  const v = verdict(price, cost.hpp), best = suggestPrice(cost.hpp, margin);
  return (
    <div className="grid gap-6">
      <div className="grid gap-x-8 gap-y-5 md:grid-cols-3">
        <Geser label="Harga mentega per kg" value={kg} min={80000} max={260000} step={4000} onChange={setKg} show={rupiah(kg)} />
        <Geser label="Harga jualmu" value={price} min={5000} max={35000} step={500} onChange={setPrice} show={rupiah(price)} />
        <Geser label="Untung dari modal" value={margin} min={20} max={300} step={10} onChange={setMargin} show={`${margin}%`} />
      </div>
      <div className="rounded-2xl bg-white p-5 sm:p-6" aria-live="polite">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><b className="judul text-[1.3rem] font-normal">Satu {item.name} dijual {rupiah(price)}</b><Badge tone={v.state === "sehat" ? "hijau" : v.state === "tipis" ? "kuning" : "merah"}>{v.state === "sehat" ? "Untung sehat" : v.state === "tipis" ? "Untung tipis" : "Rugi"}</Badge></div>
        <PriceBar cost={cost} price={price} />
        <dl className="mt-5 grid gap-x-8 gap-y-3 border-t border-line pt-4 sm:grid-cols-2"><div><dt>Modal satu buah</dt><dd className="judul angka text-[1.6rem]">{rupiah(Math.round(cost.hpp))}</dd></div><div><dt>Saran harga jual, untung {margin}% dari modal</dt><dd className="judul angka text-[1.6rem]">{rupiah(best)}</dd></div></dl>
      </div>
    </div>
  );
}

/* Roti Sisa: umur roti menentukan harganya. */
export function PeragaSisa({ item }: { item: MenuItem }) {
  const S = item.spec.shelf, end = S + 2;
  const lot = { baked: 0, best: S * HOUR, sell: sellLifeHours(S) * HOUR };
  const cost = costOf(item.cost).perPiece.materials, steps = discountSteps(lot, item.price, cost, DEFAULT_RULE), hemat = discountStart(lot, DEFAULT_RULE) / HOUR;
  const [h, setH] = useState(Math.ceil(hemat) + 1);
  const t = h * HOUR, f = freshness(lot, t), off = discountNow(steps, lot, t), price = off ? steps.find((s) => s.pct === off)!.price : item.price, sold = f.state !== "simpan" && f.state !== "lewat";
  const next = steps.find((s) => s.from > t);
  const L: Record<typeof f.state, [string, string, string]> = {
    hangat: ["Baru matang", "#3f8a35", "Dijual dengan harga penuh dan tampil paling depan di website toko."],
    segar: ["Segar", "#4d8540", `Dijual dengan harga penuh. Diskon mulai ${duration((hemat - h) * 60)} lagi.`],
    hemat: [`Hemat ${off}%`, "#a0541a", `${next ? `Turun lagi jadi ${rupiah(next.price)} dalam ${duration((next.from - t) / MIN)}.` : "Ini potongan terakhir."} Harga ini langsung dipakai di kasir dan website toko.`],
    simpan: ["Berhenti dijual", "#6a4fc0", `Masih enak dimakan ${duration((S - h) * 60)} lagi, tetapi terlalu mepet untuk dijual. Donasikan sekarang atau bawa pulang.`],
    lewat: ["Lewat batas segar", "#c22852", "Jangan dijual atau didonasikan. Catat sebagai diolah lagi atau dibuang."],
  };
  const zone = (a: number, b: number, c: string, l: string) => <span key={l} className="grid place-items-center overflow-hidden px-1 text-center text-[1rem] leading-none font-semibold whitespace-nowrap" style={{ width: `${((b - a) / end) * 100}%`, background: c }}>{l}</span>;
  return (
    <div className="grid gap-6">
      <div className="grid items-center gap-6 sm:grid-cols-[12rem_1fr]">
        <div className="text-center"><Img src={artSrc(item.art)} size={192} className={cx("mx-auto w-44 object-contain transition-[filter] duration-500", f.state === "lewat" && "grayscale")} /><p className="mt-1 font-semibold">{item.name}</p><p className="angka flex items-baseline justify-center gap-2.5">{sold ? <>{off > 0 && <s className="text-mute">{rupiah(item.price)}</s>}<span className="judul text-[1.6rem]">{rupiah(price)}</span></> : <span className="text-mute">Tidak dijual</span>}</p></div>
        <div aria-live="polite"><p className="judul text-[1.6rem]" style={{ color: L[f.state][1] }}>{L[f.state][0]}</p><p className="mt-1.5 text-[1.08rem]">{L[f.state][2]}</p></div>
      </div>
      <div>
        <Geser label="Geser umur rotinya" value={h} min={0} max={end} step={0.5} onChange={setH} show={h ? duration(h * 60) : "baru matang"} />
        <div className="mt-2 flex h-9 overflow-hidden rounded-xl">{zone(0, hemat, "#d7ebcf", "Harga penuh")}{zone(hemat, lot.sell / HOUR, "#ffe3a1", "Hemat")}{zone(lot.sell / HOUR, S, "#e0d8f7", "Donasi")}{zone(S, end, "#f6c6d2", "")}</div>
        <p className="mt-2 text-mute">Diskon naik dari {steps[0]?.pct ?? 0}% sampai {steps.at(-1)?.pct ?? 0}% dan tidak pernah lebih murah dari modal bahan, {rupiah(Math.round(cost))}. Awal dan besarnya bisa diatur.</p>
      </div>
    </div>
  );
}

/* Tim & Tugas: izin menentukan fitur yang bisa dibuka. */
export function PeragaIzin() {
  const [r, setR] = useState("Kasir");
  const p = PRESETS.find((x) => x.name === r);
  const on = (s: (typeof STATIONS)[number]) => !p || !s.perm || (s.perm !== "pemilik" && p.perms.includes(s.perm));
  const list = STATIONS.filter((s) => s.key !== "atur"), off = list.filter((s) => !on(s));
  return (
    <div>
      <Segment full label="Peran" tone="#6a4fc0" value={r} onChange={setR} options={["Pemilik", ...PRESETS.map((x) => x.name)].map((n) => ({ value: n, label: n }))} />
      <p className="mt-3 text-[1.08rem] font-semibold" aria-live="polite">{p?.hint ?? "Membuka semua fitur dan mengatur izin anggota"}.</p>
      <ul className="mt-4 grid grid-cols-2 gap-2 min-[430px]:grid-cols-3 xl:grid-cols-5">{list.map((s) => { const ok = on(s); return (
        <li key={s.key} className={cx("relative rounded-2xl px-2 py-3 text-center leading-tight", ok ? "bg-white" : "bg-white/45")}>
          <Img src={stationImg(s.key)} size={64} className={cx("mx-auto h-16 object-contain transition-[filter,opacity] duration-300", !ok && "opacity-35 grayscale")} />
          <span className={cx("mt-1.5 block font-semibold", !ok && "text-mute")}>{s.name}</span>
          {!ok && <span className="absolute top-2 right-2 grid size-8 place-items-center rounded-lg bg-ink text-white"><Lock size={16} aria-hidden="true" /><span className="sr-only">Terkunci</span></span>}
        </li>); })}</ul>
      <p className="mt-4">{off.length ? `${r} tidak perlu membuka yang bergembok. Pemilik bisa membukanya kapan saja di Tim & Tugas.` : "Hanya pemilik yang memegang semua kunci."}</p>
    </div>
  );
}

/* Website Toko: ganti warna, lihat hasilnya. */
export function PeragaWarna() {
  const [k, setK] = useState(0), [side, setSide] = useState<"kiri" | "kanan">("kanan"), [ratio, setRatio] = useState(55);
  const p = PALETTES[k];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="overflow-hidden rounded-2xl border border-line" style={{ background: p.bg, color: p.ink }}>
        <div className="flex items-center justify-between px-5 py-3.5"><b className="judul text-[1.2rem] font-normal">Tokomu</b><span className="rounded-xl px-4 py-2 font-semibold" style={{ background: p.brand, color: p.onBrand }}>Pesan</span></div>
        <div className={cx("flex items-center gap-4 p-5 sm:p-7", side === "kiri" && "flex-row-reverse")} style={{ background: p.soft }}><div className="transition-[width] duration-300" style={{ width: `${ratio}%` }}><p className="judul text-[clamp(1.25rem,4vw,1.9rem)] leading-tight">Roti pertama matang jam tujuh</p><p className="mt-2 leading-snug" style={{ color: p.muted }}>Pesan dari HP, ambil selagi hangat.</p></div><div className="min-w-0 flex-1 rounded-2xl p-2" style={{ background: p.bg }}><Img src={artSrc("rol")} size={300} className="h-auto w-full object-contain" /></div></div>
      </div>
      <div className="grid content-start gap-5"><div><p className="mb-2 font-semibold">Warna</p><div className="grid grid-cols-6 gap-2 md:grid-cols-3">{PALETTES.map((x, i) => <button key={x.key} type="button" aria-label={x.label} aria-pressed={i === k} onClick={() => setK(i)} className="flex h-12 overflow-hidden rounded-xl outline-offset-2 aria-pressed:outline-3 aria-pressed:outline-bleu"><i className="flex-1" style={{ background: x.brand }} /><i className="flex-1" style={{ background: x.soft }} /></button>)}</div></div><Segment full label="Posisi gambar" value={side} onChange={setSide} options={[{ value: "kiri", label: "Gambar kiri" }, { value: "kanan", label: "Gambar kanan" }]} /><Geser label="Lebar teks" value={ratio} min={35} max={65} step={5} onChange={setRatio} show={`${ratio}%`} /></div>
    </div>
  );
}
