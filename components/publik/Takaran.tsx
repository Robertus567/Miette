"use client";
import { Copy, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { bakerPercent, roundTray, scaleTo, type BakerLine } from "@/lib/core/baker";
import { cx, num } from "@/lib/core/format";
import { Button, IconButton, NumberInput, Segment, Stepper, toast } from "@/components/ui";
import { Geser } from "./Peraga";

const T = (name: string, grams: number): BakerLine => ({ name, grams, flour: true, water: 0 });
const B = (name: string, grams: number, water = 0): BakerLine => ({ name, grams, flour: false, water });
const RESEP: { k: string; n: string; art: string; each: number; lines: BakerLine[] }[] = [
  { k: "baguette", n: "Baguette", art: "baguette", each: 280, lines: [T("Terigu protein tinggi", 1000), B("Air", 700, 100), B("Garam", 20), B("Ragi instan", 5)] },
  { k: "tawar", n: "Roti tawar", art: "tawar", each: 520, lines: [T("Terigu protein tinggi", 1000), B("Susu cair", 660, 87), B("Mentega", 80, 16), B("Gula", 80), B("Garam", 18), B("Ragi instan", 11)] },
  { k: "brioche", n: "Brioche", art: "brioche", each: 60, lines: [T("Terigu protein tinggi", 1000), B("Telur", 500, 75), B("Mentega", 400, 16), B("Susu cair", 120, 87), B("Gula", 120), B("Garam", 20), B("Ragi instan", 15)] },
  { k: "donat", n: "Donat", art: "donat", each: 50, lines: [T("Terigu protein tinggi", 800), T("Terigu protein sedang", 200), B("Air", 420, 100), B("Telur", 120, 75), B("Mentega", 120, 16), B("Gula", 130), B("Garam", 14), B("Ragi instan", 13)] },
];
const AIR: [number, string, string][] = [[56, "Padat", "Mudah dibentuk, remahnya rapat. Cocok untuk roti isi dan bagel."], [66, "Lembut", "Adonan kalis dan tidak lengket. Cocok untuk roti tawar dan roti manis."], [76, "Basah", "Rongga besar dan kulit garing. Lipat adonan, jangan diuleni keras."], [999, "Sangat basah", "Seperti ciabatta. Perlu loyang bertepi atau keranjang banneton."]];
const g = (n: number) => (n >= 100 ? num(Math.round(n)) : num(Math.round(n * 10) / 10));

export function Takaran() {
  const [key, setKey] = useState("baguette"), [lines, setLines] = useState(RESEP[0].lines), [n, setN] = useState(12), [each, setEach] = useState(280), [loss, setLoss] = useState(4);
  const now = RESEP.find((r) => r.k === key)!;
  const p = bakerPercent(lines), s = scaleTo(lines, n, each, loss), wet = AIR.find(([m]) => p.hydration < m)!;
  const salt = p.rows.filter((r) => /garam/i.test(r.name)).reduce((a, r) => a + r.pct, 0);
  const load = (k: string) => { const r = RESEP.find((x) => x.k === k)!; setKey(k); setLines(r.lines); setEach(r.each); };
  const edit = (i: number, x: Partial<BakerLine>) => setLines(lines.map((l, k) => (k === i ? { ...l, ...x } : l)));
  const copy = async () => { try { await navigator.clipboard.writeText(`${n} buah, ${each} g\n${s.lines.map((l) => `${l.name}: ${g(l.grams)} g`).join("\n")}`); toast("Resep disalin"); } catch { toast("Browser ini tidak mengizinkan salin otomatis", "salah"); } };
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="group" aria-label="Resep awal">{RESEP.map((r) => <button key={r.k} type="button" aria-pressed={key === r.k} onClick={() => load(r.k)} className="flex items-center gap-2 max-[359px]:flex-col max-[359px]:gap-0 rounded-[20px] border border-line bg-white p-2 pr-3 sm:gap-3 sm:p-2.5 text-left aria-pressed:border-beurre-400 aria-pressed:bg-beurre-100">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={`/roti/${r.art}.webp`} alt="" width={76} height={76} className="size-14 shrink-0 object-contain sm:size-19" /><span className="judul text-[1.12rem] sm:text-[1.2rem]">{r.n}</span></button>)}</div>
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="kartu p-4 sm:p-6">
          <div className="mb-2 hidden grid-cols-[1fr_9rem_5.5rem_2.75rem] gap-3 font-semibold text-mute sm:grid"><span>Bahan</span><span>Berat</span><span className="text-right">Persen</span></div>
          <ul>{p.rows.map((l, i) => (
            <li key={i} className="grid grid-cols-[auto_minmax(0,1fr)_1.2rem_2.75rem] items-center gap-x-2.5 gap-y-2 border-t border-line py-3 max-sm:first:border-0 sm:grid-cols-[minmax(0,1fr)_auto_9rem_5.5rem_2.75rem] sm:gap-x-3">
              <input className="isian min-w-0 max-sm:col-span-3" aria-label={`Nama bahan ${i + 1}`} value={l.name} maxLength={40} onChange={(e) => edit(i, { name: e.target.value })} />
              <button type="button" aria-pressed={l.flour} onClick={() => edit(i, { flour: !l.flour })} title="Tandai sebagai tepung" className="min-h-12 rounded-xl px-3 font-semibold text-mute hover:bg-croute-50 aria-pressed:bg-croute-50 aria-pressed:text-croute-700 max-sm:order-3">Tepung</button>
              <span className="max-sm:order-4"><NumberInput value={l.grams} max={100000} unit="g" aria-label={`Berat ${l.name}`} onChange={(x) => edit(i, { grams: x })} /></span>
              <b className="judul angka text-right text-[1.2rem] font-normal max-sm:order-5 max-sm:col-span-2">{num(Math.round(l.pct * 10) / 10)}%</b>
              <span className="max-sm:order-2"><IconButton label={`Hapus ${l.name}`} disabled={lines.length < 2} onClick={() => setLines(lines.filter((_, k) => k !== i))}><Trash2 size={18} /></IconButton></span>
            </li>))}</ul>
          <Button look="lembut" className="mt-2" disabled={lines.length >= 16} onClick={() => setLines([...lines, B("Bahan baru", 0)])}><Plus size={19} />Tambah bahan</Button>
          <div className="mt-6 border-t border-line pt-5">
            <p className="flex items-baseline justify-between gap-3"><span className="font-semibold">Kadar air adonan</span><b className="judul angka text-[1.7rem] font-normal text-bleu">{num(Math.round(p.hydration))}%</b></p>
            <div className="relative mt-2 flex h-5 overflow-hidden rounded-lg">{["#eef3fd", "#bfd0f6", "#6f8be0", "#2f4fb5"].map((c, i) => <span key={c} style={{ background: c, width: [32, 20, 20, 28][i] + "%" }} />)}<span className="absolute inset-y-0 w-1.5 rounded bg-ink transition-[left] duration-300" style={{ left: `calc(${Math.min(100, Math.max(0, ((p.hydration - 40) / 50) * 100))}% - 3px)` }} /></div>
            <p className="mt-3"><b className="font-semibold">{wet[1]}.</b> {wet[2]}</p>
            {p.flour === 0 && <p className="mt-2 font-semibold text-framboise-600">Tandai minimal satu bahan sebagai tepung.</p>}
            {p.flour > 0 && (salt < 1.5 || salt > 2.5) && <p className="mt-2 text-croute-700">Garam {num(Math.round(salt * 10) / 10)}% dari tepung. Umumnya 1,8 sampai 2,2% supaya rasanya pas dan ragi tetap terkendali.</p>}
          </div>
        </section>
        <section className="rounded-[22px] bg-bleu p-5 text-white sm:p-7 lg:sticky lg:top-28">
          <h2 className="judul judul-3">Untuk panggangan hari ini</h2>
          <div className="mt-4 grid gap-4 rounded-2xl bg-white p-4 text-ink">
            <div className="flex items-center justify-between gap-3"><span className="font-semibold">Jumlah {now.n.toLowerCase()}</span><Stepper value={n} min={1} max={500} onChange={setN} label="Jumlah roti" /></div>
            <Geser label="Berat adonan per buah" value={each} min={20} max={1000} step={5} onChange={setEach} show={`${each} g`} />
            <Geser label="Menempel dan menguap" value={loss} min={0} max={15} onChange={setLoss} show={`${loss}%`} />
          </div>
          <dl className="mt-4" aria-live="polite">{s.lines.map((l, i) => <div key={i} className="flex items-baseline justify-between gap-4 border-b border-white/20 py-2"><dt className="min-w-0 truncate">{l.name}</dt><dd className="judul angka shrink-0 text-[1.25rem]">{g(l.grams)} g</dd></div>)}<div className="flex items-baseline justify-between pt-3"><dt className="font-semibold text-beurre">Total adonan</dt><dd className="judul angka text-[1.5rem] text-beurre">{g(s.target)} g</dd></div></dl>
          <Button look="mentega" className="mt-5 w-full" onClick={copy}><Copy size={18} />Salin takaran</Button>
        </section>
      </div>
    </>
  );
}

type Pan = { shape: "bulat" | "kotak"; a: number; b: number; h: number };
const area = (p: Pan) => (p.shape === "bulat" ? roundTray.disc(p.a) : roundTray.area(p.a, p.b));
export function Loyang() {
  const [from, setFrom] = useState<Pan>({ shape: "bulat", a: 20, b: 20, h: 7 }), [to, setTo] = useState<Pan>({ shape: "kotak", a: 22, b: 22, h: 7 });
  const k = area(from) * from.h ? (area(to) * to.h) / (area(from) * from.h) : 0;
  const card = (t: string, p: Pan, set: (p: Pan) => void) => (
    <div className="rounded-[22px] bg-white p-5"><h3 className="mb-3 font-semibold">{t}</h3><Segment full label={`Bentuk ${t}`} value={p.shape} onChange={(shape) => set({ ...p, shape })} options={[{ value: "bulat", label: "Bulat" }, { value: "kotak", label: "Persegi" }]} />
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-4"><div className="grid gap-3">{(p.shape === "bulat" ? ([["a", "Diameter"], ["h", "Tinggi"]] as const) : ([["a", "Panjang"], ["b", "Lebar"], ["h", "Tinggi"]] as const)).map(([f, l]) => <label key={f} className="grid grid-cols-[1fr_6.8rem] items-center gap-2"><span>{l}</span><NumberInput value={p[f]} min={1} max={100} unit="cm" onChange={(x) => set({ ...p, [f]: x })} /></label>)}</div>
        <svg viewBox="-52 -52 104 104" className="w-full" aria-hidden="true">{p.shape === "bulat" ? <><circle r={Math.min(50, p.a * 1.5)} fill="#bfd0f6" /><circle r={Math.min(46, p.a * 1.5 - 4)} fill="#ffd56b" /></> : <><rect x={-Math.min(50, p.a * 1.4)} y={-Math.min(50, p.b * 1.4)} width={Math.min(100, p.a * 2.8)} height={Math.min(100, p.b * 2.8)} rx="5" fill="#bfd0f6" /><rect x={-Math.min(46, p.a * 1.4 - 4)} y={-Math.min(46, p.b * 1.4 - 4)} width={Math.max(1, Math.min(92, p.a * 2.8 - 8))} height={Math.max(1, Math.min(92, p.b * 2.8 - 8))} rx="3" fill="#ffd56b" /></>}</svg></div></div>);
  return <div className="grid grid-cols-[minmax(0,1fr)] items-stretch gap-5 lg:grid-cols-[1fr_1fr_0.8fr]">{card("Loyang di resep", from, setFrom)}{card("Loyang yang kamu punya", to, setTo)}<div className={cx("grid content-center rounded-[22px] bg-ink p-6 text-white")} aria-live="polite"><p>Kalikan semua bahan dengan</p><p className="judul angka my-1 text-[3.4rem] text-beurre">{num(Math.round(k * 100) / 100)}</p><p className="text-[#cdd6f5]">Telur 4 butir menjadi {num(Math.round(4 * k * 2) / 2)} butir.{k > 1.4 ? " Turunkan suhu sekitar 10 derajat dan panggang lebih lama." : k < 0.7 ? " Periksa lebih awal, kue lebih cepat matang." : ""}</p></div></div>;
}
