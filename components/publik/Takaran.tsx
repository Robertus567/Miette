"use client";
import { ArrowRight, Copy, PenLine, Plus, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { bakerPercent, doughFeel, eggCount, gramsOf, readIngredient, roundTray, scaleTo, unitsOf } from "@/lib/core/baker";
import { cx, num, qtyUnit } from "@/lib/core/format";
import { indexMenu, matchMenu } from "@/lib/core/menu";
import { saveRecipe } from "@/lib/actions/kitchen";
import { Jaga } from "@/components/Jaga";
import { Button, Confirm, Dialog, Field, IconButton, Img, NumberInput, Segment, Select, Stepper, toast, useAct } from "@/components/ui";
import { Geser } from "./Peraga";

type Kind = "tepung" | "cair" | "lain";
/** `ing` terisi bila barisnya berasal dari Stok Bahan toko. `kind` terisi bila pengguna yang menjawab. */
type Row = { id: number; name: string; grams: number; ing?: string; kind?: Kind };
export type DapurResep = { ings: { id: string; name: string; unit: string }[]; menus: { id: string; name: string; yieldPcs: number; recipe: { ingredientId: string; qty: number }[] }[] };

let nextId = 1;
const R = (name: string, grams: number, ing?: string): Row => ({ id: nextId++, name, grams, ing });
const RESEP: { k: string; n: string; unit: string; count: number; each: number; lines: [string, number][] }[] = [
  { k: "baguette", n: "Baguette", unit: "buah", count: 12, each: 280, lines: [["Terigu protein tinggi", 1000], ["Air", 700], ["Garam", 20], ["Ragi instan", 5]] },
  { k: "tawar", n: "Roti tawar", unit: "loyang", count: 6, each: 520, lines: [["Terigu protein tinggi", 1000], ["Susu cair", 660], ["Mentega", 80], ["Gula", 80], ["Garam", 18], ["Ragi instan", 11]] },
  { k: "donat", n: "Donat", unit: "buah", count: 40, each: 50, lines: [["Terigu protein tinggi", 800], ["Terigu protein sedang", 200], ["Air", 420], ["Telur", 110], ["Mentega", 120], ["Gula", 130], ["Garam", 14], ["Ragi instan", 13]] },
  { k: "bolu", n: "Bolu", unit: "loyang", count: 2, each: 820, lines: [["Terigu protein sedang", 190], ["Telur", 275], ["Gula", 170], ["Santan", 95], ["Minyak", 90]] },
];
const g = (n: number) => num(n >= 100 ? Math.round(n) : Math.round(n * 10) / 10);
const baker = (l: Row) => { const r = readIngredient(l.name), kind = l.kind ?? (r.known ? (r.flour ? "tepung" : null) : null); return { name: l.name, grams: l.grams, flour: kind === "tepung", water: l.kind ? (l.kind === "cair" ? 90 : 0) : r.water }; };
const Langkah = ({ n, children, dark }: { n: number; children: ReactNode; dark?: boolean }) => <h2 className="judul judul-3 flex items-center gap-3"><span className={cx("grid size-10 shrink-0 place-items-center rounded-xl text-[1.25rem]", dark ? "bg-beurre text-ink" : "bg-bleu text-white")}>{n}</span>{children}</h2>;

export function Takaran({ dapur, menuId }: { dapur: DapurResep | null; menuId?: string }) {
  const fromMenu = (id: string) => {
    const m = dapur?.menus.find((x) => x.id === id);
    if (!m) return null;
    const known = m.recipe.map((r) => ({ r, i: dapur!.ings.find((x) => x.id === r.ingredientId) })).filter((x) => x.i);
    const rows = known.flatMap(({ r, i }) => { const w = gramsOf(r.qty, i!.unit); return w === null ? [] : [R(i!.name, Math.round(w * 10) / 10, i!.id)]; });
    const total = rows.reduce((a, l) => a + l.grams, 0);
    return { key: `menu:${id}`, rows: rows.length ? rows : [R("", 0)], unit: "buah", count: m.yieldPcs, each: total ? Math.max(1, Math.round(total / m.yieldPcs)) : 100 };
  };
  const fromSample = (k: string) => { const r = RESEP.find((x) => x.k === k)!; return { key: k, rows: r.lines.map(([a, b]) => R(a, b)), unit: r.unit, count: r.count, each: r.each }; };
  const empty = () => ({ key: "baru", rows: [R("", 0), R("", 0), R("", 0)], unit: "buah", count: 12, each: 60 });
  const [first] = useState(() => (menuId && fromMenu(menuId)) || fromSample("baguette"));
  const [key, setKey] = useState(first.key), [rows, setRows] = useState(first.rows), [unit, setUnit] = useState(first.unit), [n, setN] = useState(first.count), [each, setEach] = useState(first.each), [spare, setSpare] = useState(3);
  const [dirty, setDirty] = useState(false), [ask, setAsk] = useState<string | null>(null), [save, setSave] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const put = (k: string) => { const x = k === "baru" ? empty() : k.startsWith("menu:") ? fromMenu(k.slice(5)) : fromSample(k); if (!x) return; setKey(x.key); setRows(x.rows); setUnit(x.unit); setN(x.count); setEach(x.each); setDirty(false); setAsk(null); };
  const choose = (k: string) => { if (k === key && !dirty) return; if (dirty) setAsk(k); else put(k); };
  const edit = (id: number, x: Partial<Row>) => { setDirty(true); setRows((l) => l.map((r) => (r.id === id ? { ...r, ...x } : r))); };
  // Baris yang masih kosong sama sekali tidak ikut dihitung.
  const used = rows.filter((r) => r.name.trim() || r.grams > 0), noName = used.filter((r) => !r.name.trim() && r.grams > 0);
  const s = scaleTo(used.map(baker), n, each, spare), ready = s.total > 0;
  const copy = async () => {
    const lines = s.lines.filter((l) => l.name.trim() && l.grams > 0);
    try { await navigator.clipboard.writeText(`Untuk ${n} ${unit}, ${g(each)} g\n${lines.map((l) => { const e = eggCount(l.name, l.grams); return `${l.name}: ${g(l.grams)} g${e ? ` (sekitar ${num(e)} butir)` : ""}`; }).join("\n")}`); toast(noName.length ? `Takaran disalin tanpa ${noName.length} bahan yang belum bernama` : "Takaran disalin"); }
    catch { toast("Browser ini tidak mengizinkan salin otomatis", "salah"); }
  };
  return (
    <>
      <div ref={top} className="wadah scroll-mt-24 pt-8 pb-16 lg:pb-20">
        <p className="mb-3 font-semibold">Mulai dari resep yang mana?</p>
        <div className="grid grid-cols-1 gap-3 min-[22rem]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" role="group" aria-label="Resep awal">
          <button type="button" aria-pressed={key === "baru"} onClick={() => choose("baru")} className="flex min-h-20 items-center gap-3 rounded-[20px] border border-line bg-white p-3 text-left aria-pressed:border-beurre-400 aria-pressed:bg-beurre-100 min-[22rem]:max-sm:col-span-2"><span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-bleu-50 text-bleu"><PenLine size={24} /></span><span className="judul text-[1.12rem] leading-tight">Resep sendiri</span></button>
          {RESEP.map((r) => <button key={r.k} type="button" aria-pressed={key === r.k} onClick={() => choose(r.k)} className="flex min-h-20 items-center gap-2 rounded-[20px] border border-line bg-white p-2 pr-3 text-left aria-pressed:border-beurre-400 aria-pressed:bg-beurre-100 sm:gap-3"><Img src={`/roti/${r.k}.webp`} size={64} eager className="size-14 shrink-0 object-contain sm:size-16" /><span className="judul text-[1.12rem] leading-tight">{r.n}</span></button>)}
        </div>
        {dapur && dapur.menus.length > 0 && <label className="mt-3 grid items-center gap-2 sm:grid-cols-[auto_minmax(0,22rem)] sm:gap-4"><span className="font-semibold">Atau ambil dari menu tokomu</span><Select value={key.startsWith("menu:") ? key.slice(5) : ""} onChange={(e) => e.target.value && choose(`menu:${e.target.value}`)}><option value="">Pilih menu</option>{dapur.menus.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></label>}

        <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="kartu p-4 sm:p-6">
            <Langkah n={1}>Resepmu</Langkah>
            <p className="mt-2 mb-3 text-mute">Tulis bahan dan beratnya persis seperti di resep aslimu.</p>
            <ul>{rows.map((l, i) => { const bad = !l.name.trim() && l.grams > 0; return (
              <li key={l.id} className="border-t border-line py-2.5 first:border-0">
                <div className="grid grid-cols-[minmax(0,1fr)_7.6rem_2.75rem] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_9.5rem_2.75rem] sm:gap-3">
                  <input className={cx("isian min-w-0", bad && "!border-framboise")} aria-label={`Nama bahan ${i + 1}`} aria-invalid={bad} placeholder="Nama bahan" value={l.name} maxLength={40} onChange={(e) => edit(l.id, { name: e.target.value, ing: undefined, kind: undefined })} />
                  <NumberInput value={l.grams} max={100000} unit="g" aria-label={`Berat ${l.name || `bahan ${i + 1}`}`} onChange={(x) => edit(l.id, { grams: x })} />
                  <IconButton label={`Hapus ${l.name || `bahan ${i + 1}`}`} disabled={rows.length < 2} onClick={() => { setDirty(true); setRows(rows.filter((x) => x.id !== l.id)); }}><Trash2 size={18} /></IconButton>
                </div>
                {bad && <p className="mt-1 font-medium text-framboise-600">Tulis nama bahannya dulu.</p>}
              </li>); })}</ul>
            <Button look="lembut" className="mt-3" disabled={rows.length >= 20} onClick={() => { setDirty(true); setRows([...rows, R("", 0)]); }}><Plus size={19} />Tambah bahan</Button>
            <Jaga watch={rows}><Detail rows={used} onKind={(id, kind) => edit(id, { kind })} /></Jaga>
          </section>

          <div className="grid gap-6 lg:sticky lg:top-24">
            <section className="kartu p-4 sm:p-6">
              <Langkah n={2}>Mau bikin berapa?</Langkah>
              <div className="mt-4 grid gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3"><span className="font-semibold">Jumlah {unit}</span><Stepper value={n} min={1} max={999} onChange={setN} label="Jumlah roti" /></div>
                <label className="flex flex-wrap items-center justify-between gap-3"><span><span className="block font-semibold">Berat adonan per {unit}</span><span className="text-mute">Sebelum dipanggang</span></span><span className="w-36"><NumberInput value={each} min={1} max={20000} unit="g" aria-label={`Berat adonan per ${unit}`} onChange={setEach} /></span></label>
                <div><Geser label="Cadangan adonan terbuang" value={spare} min={0} max={15} onChange={setSpare} show={`${spare}%`} /><p className="mt-1 text-mute">Untuk adonan yang menempel di mangkuk dan tangan, supaya jumlahnya tidak kurang.</p></div>
              </div>
            </section>
            <section className="rounded-[22px] bg-bleu p-5 text-white sm:p-7">
              <Langkah n={3} dark>Timbang segini</Langkah>
              <Jaga watch={rows}>
                {ready ? <dl className="mt-4" aria-live="polite">{s.lines.map((l, i) => { const e = eggCount(l.name, l.grams); return <div key={i} className="flex items-baseline justify-between gap-4 border-b border-white/20 py-2"><dt className={cx("min-w-0 break-words", !l.name.trim() && "text-beurre")}>{l.name.trim() || "Belum bernama"}</dt><dd className="shrink-0 text-right"><span className="judul angka text-[1.3rem]">{g(l.grams)} g</span>{e > 0 && <span className="block text-[#e3eafd]">sekitar {num(e)} butir</span>}</dd></div>; })}<div className="flex flex-wrap items-baseline justify-between gap-x-4 pt-3"><dt className="font-semibold text-beurre">Total untuk {n} {unit}</dt><dd className="judul angka text-[1.5rem] text-beurre">{g(s.target)} g</dd></div></dl>
                  : <p className="mt-4 rounded-2xl bg-white/12 p-5">Isi berat bahannya dulu di langkah 1.</p>}
              </Jaga>
              <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2"><Button look="mentega" disabled={!ready} onClick={copy}><Copy size={18} />Salin takaran</Button>{dapur ? <Button look="garis" disabled={!ready || !!noName.length} onClick={() => setSave(true)}><Save size={18} />Simpan ke menu</Button> : <Link href="/daftar" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-3 text-center font-semibold text-white underline-offset-4 hover:underline">Simpan ke menu tokomu<ArrowRight size={18} className="shrink-0" /></Link>}</div>
            </section>
          </div>
        </div>
      </div>
      <section className="bg-[#dcebfb]"><div className="wadah py-14 lg:py-20"><h2 className="judul judul-2 max-w-[20ch]">Resepnya pakai loyang ukuran lain?</h2><p className="mt-3 mb-7 max-w-[56ch] text-[1.12rem]">Isi ukuran keduanya. Miette menghitung berapa kali lipat adonannya supaya tinggi kuenya tetap sama.</p>
        <Jaga><Loyang onUse={(k) => { const w = Math.max(1, Math.min(20000, Math.round(each * k))); setEach(w); toast(`Berat adonan per ${unit} berubah dari ${g(each)} g menjadi ${g(w)} g`); top.current?.scrollIntoView({ behavior: "smooth" }); }} /></Jaga></div></section>
      <Confirm open={!!ask} onClose={() => setAsk(null)} onYes={() => put(ask!)} title="Ganti resepnya?" yes="Ganti resep">Bahan yang sudah kamu ubah akan hilang. Salin dulu takarannya bila masih diperlukan.</Confirm>
      {save && dapur && <Simpan dapur={dapur} rows={used.filter((r) => r.grams > 0)} k={s.factor / (1 + spare / 100)} n={n} from={key.startsWith("menu:") ? key.slice(5) : ""} onClose={() => setSave(false)} />}
    </>
  );
}

/** Persentase dan kadar air hanya untuk yang membutuhkannya, jadi disimpan di balik satu ketukan. */
function Detail({ rows, onKind }: { rows: Row[]; onKind: (id: number, k: Kind) => void }) {
  const lines = rows.filter((r) => r.grams > 0), p = bakerPercent(lines.map(baker)), feel = doughFeel(p.hydration, p.flour);
  const unsure = lines.filter((r) => r.name.trim() && !r.kind && !readIngredient(r.name).known);
  const answered = lines.filter((r) => r.kind);
  const pick = (r: Row) => <Segment full label={`Jenis ${r.name}`} value={r.kind ?? ("" as Kind)} onChange={(k) => onKind(r.id, k)} options={[{ value: "tepung", label: "Tepung" }, { value: "cair", label: "Cairan" }, { value: "lain", label: "Bukan keduanya" }]} />;
  return (
    <details className="group mt-5 rounded-2xl bg-bleu-50 px-4 sm:px-5">
      <summary className="flex min-h-14 items-center justify-between gap-3 font-semibold">Detail untuk baker<span className="text-bleu-600"><span className="group-open:hidden">Buka</span><span className="hidden group-open:inline">Tutup</span></span></summary>
      <div className="pb-5">
        <p>Setiap bahan dibandingkan dengan berat tepung. Contohnya 700 g air untuk 1.000 g tepung berarti kadar airnya 70%.</p>
        {[...unsure, ...answered].map((r) => <div key={r.id} className="mt-4 rounded-2xl bg-white p-4"><p className="mb-2 font-semibold">{r.name} termasuk apa?</p>{pick(r)}</div>)}
        <ul className="mt-4">{p.rows.map((l, i) => <li key={i} className="flex items-baseline justify-between gap-4 border-t border-line-deep py-2"><span className="min-w-0 break-words">{l.name.trim() || "Belum bernama"}</span><b className="angka shrink-0 font-semibold">{p.flour ? `${num(Math.round(l.pct * 10) / 10)}%` : "?"}</b></li>)}</ul>
        <p className="mt-3 flex items-baseline justify-between gap-3 border-t-2 border-bleu pt-3"><span className="font-semibold">Kadar air adonan</span><b className="judul angka text-[1.5rem] font-normal text-bleu">{feel.ok ? `${num(Math.round(p.hydration))}%` : "?"}</b></p>
        <p className="mt-1"><b className="font-semibold">{feel.title}.</b> {feel.text}</p>
      </div>
    </details>
  );
}

/** Menyimpan hasil hitungan ke resep sebuah menu, dengan bahan dari Stok Bahan toko. */
function Simpan({ dapur, rows, k, n, from, onClose }: { dapur: DapurResep; rows: Row[]; k: number; n: number; from: string; onClose: () => void }) {
  const { busy, go } = useAct();
  const [menu, setMenu] = useState(from), [done, setDone] = useState(false);
  const usable = dapur.ings.filter((i) => gramsOf(1, i.unit) !== null);
  const [link, setLink] = useState<Record<number, string>>(() => { const idx = indexMenu(usable); return Object.fromEntries(rows.map((r) => { if (r.ing) return [r.id, r.ing]; if (readIngredient(r.name).water === 100) return [r.id, "lewat"]; const m = matchMenu(r.name, idx); return [r.id, m.state === "cocok" || m.state === "cek" ? (m.id ?? "") : ""]; })); });
  const m = dapur.menus.find((x) => x.id === menu);
  // Bahan yang dihitung per lembar atau per buah tidak punya berat. Takarannya disesuaikan, bukan dibuang.
  const keep = (m?.recipe ?? []).filter((r) => { const i = dapur.ings.find((x) => x.id === r.ingredientId); return i && gramsOf(1, i.unit) === null; }).map((r) => ({ ingredientId: r.ingredientId, qty: Math.round((r.qty / m!.yieldPcs) * n * 100) / 100 }));
  const open = rows.filter((r) => !link[r.id]).length;
  const go2 = () => {
    const sum = new Map<string, number>();
    for (const r of rows) { const id = link[r.id], i = usable.find((x) => x.id === id); if (i) sum.set(id, (sum.get(id) ?? 0) + (unitsOf(r.grams * k, i.unit) ?? 0)); }
    const lines = [...[...sum].map(([ingredientId, qty]) => ({ ingredientId, qty: Math.max(0.01, qty) })), ...keep];
    go(() => saveRecipe(menu, n, lines), () => setDone(true));
  };
  const Baris = ({ r }: { r: Row }) => { const i = usable.find((x) => x.id === link[r.id]); return (
    <li className="grid items-center gap-x-4 gap-y-1.5 border-t border-line py-3 sm:grid-cols-[1fr_1.1fr]"><span className="leading-snug"><b className="block font-semibold">{r.name}</b><span className="angka text-mute">{i ? qtyUnit(unitsOf(r.grams * k, i.unit) ?? 0, i.unit) : `${g(r.grams * k)} g`}</span></span>
      <Select aria-label={`Bahan stok untuk ${r.name}`} value={link[r.id]} onChange={(e) => setLink({ ...link, [r.id]: e.target.value })}><option value="">Pilih dari Stok Bahan</option>{usable.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}<option value="lewat">Tidak dicatat di stok</option></Select></li>); };
  if (done) return <Dialog open onClose={onClose} title="Resep tersimpan" sub={m?.name} foot={<Button look="garis" className="ml-auto" onClick={onClose}>Tetap di sini</Button>}><p className="mb-4">Modal, jadwal, dan pemakaian stok {m?.name} sekarang mengikuti resep ini.</p><Link href="/dapur/etalase" className="inline-flex min-h-11 items-center gap-2 font-semibold text-bleu-600 underline-offset-4 hover:underline">Buka Etalase & Menu<ArrowRight size={18} /></Link></Dialog>;
  return (
    <Dialog open onClose={onClose} title="Simpan ke menu" sub={`Satu resep untuk ${n} buah. Cadangan adonan terbuang tidak ikut, karena sudah dihitung di Pengaturan.`} foot={<><span className="mr-auto text-beurre-700">{!menu ? "Pilih menunya dulu" : open ? `${open} bahan belum dipasangkan` : ""}</span><Button size="lg" busy={busy} disabled={!menu || open > 0 || !rows.some((r) => link[r.id] !== "lewat")} onClick={go2}>Simpan resep</Button></>}>
      <Field label="Menu" hint={m?.recipe.length ? "Resep lamanya akan diganti." : undefined}><Select value={menu} onChange={(e) => setMenu(e.target.value)}><option value="">Pilih menu</option>{dapur.menus.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
      <p className="mt-5 mb-1 font-semibold">Bahan mana di Stok Bahan?</p>
      <ul>{rows.map((r) => Baris({ r }))}</ul>
    </Dialog>
  );
}

type Pan = { shape: "bulat" | "kotak"; a: number; b: number; h: number };
const area = (p: Pan) => (p.shape === "bulat" ? roundTray.disc(p.a) : roundTray.area(p.a, p.b));
function Loyang({ onUse }: { onUse: (k: number) => void }) {
  const [from, setFrom] = useState<Pan>({ shape: "bulat", a: 20, b: 20, h: 7 }), [to, setTo] = useState<Pan>({ shape: "kotak", a: 22, b: 22, h: 7 });
  const va = area(from) * from.h, vb = area(to) * to.h, k = va > 0 && vb > 0 ? vb / va : 0;
  const card = (t: string, p: Pan, set: (p: Pan) => void) => (
    <div className="rounded-[22px] bg-white p-5"><h3 className="mb-3 font-semibold">{t}</h3><Segment full label={`Bentuk ${t}`} value={p.shape} onChange={(shape) => set({ ...p, shape })} options={[{ value: "bulat", label: "Bulat" }, { value: "kotak", label: "Persegi" }]} />
      <div className="mt-4 grid items-center min-[24rem]:grid-cols-[minmax(0,1fr)_5.5rem] gap-4"><div className="grid gap-3">{(p.shape === "bulat" ? ([["a", "Diameter"], ["h", "Tinggi"]] as const) : ([["a", "Panjang"], ["b", "Lebar"], ["h", "Tinggi"]] as const)).map(([f, l]) => <label key={f} className="grid grid-cols-[1fr_6.8rem] items-center gap-2"><span>{l}</span><NumberInput value={p[f]} min={1} max={100} unit="cm" onChange={(x) => set({ ...p, [f]: x })} /></label>)}</div>
        <svg viewBox="-52 -52 104 104" className="w-full" aria-hidden="true">{p.shape === "bulat" ? <><circle r={Math.max(6, Math.min(50, p.a * 1.5))} fill="#bfd0f6" /><circle r={Math.max(3, Math.min(46, p.a * 1.5 - 4))} fill="#ffd56b" /></> : <><rect x={-Math.min(50, p.a * 1.4)} y={-Math.min(50, p.b * 1.4)} width={Math.min(100, p.a * 2.8)} height={Math.min(100, p.b * 2.8)} rx="5" fill="#bfd0f6" /><rect x={-Math.max(0.5, Math.min(46, p.a * 1.4 - 4))} y={-Math.max(0.5, Math.min(46, p.b * 1.4 - 4))} width={Math.max(1, Math.min(92, p.a * 2.8 - 8))} height={Math.max(1, Math.min(92, p.b * 2.8 - 8))} rx="3" fill="#ffd56b" /></>}</svg></div></div>);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-stretch gap-5 lg:grid-cols-[1fr_1fr_0.85fr]">{card("Loyang di resep", from, setFrom)}{card("Loyang yang kamu punya", to, setTo)}
      <div className="grid content-center gap-1 rounded-[22px] bg-ink p-6 text-white"><div aria-live="polite"><p>Adonannya menjadi</p><p className="judul angka my-1 text-[2.8rem] leading-tight text-beurre">{k ? `${num(Math.round(k * 100) / 100)} kali` : "?"}</p><p className="text-[#cdd6f5]">{!k ? "Isi ukuran kedua loyang." : `Contohnya telur 4 butir menjadi ${num(Math.max(0.5, Math.round(4 * k * 2) / 2))} butir.${k > 1.4 ? " Turunkan suhu sekitar 10 derajat dan panggang lebih lama." : k < 0.7 ? " Cek lebih awal, kue lebih cepat matang." : ""}`}</p></div>
        <Button look="mentega" className="mt-4" disabled={!k} onClick={() => onUse(k)}>Pakai di resepku</Button></div>
    </div>
  );
}
