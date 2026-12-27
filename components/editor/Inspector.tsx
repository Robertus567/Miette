"use client";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { cx } from "@/lib/core/format";
import { BLOCKS, type Block, type FieldDef, type Look, type Props } from "@/lib/core/site";
import { PhotoPick } from "@/components/PhotoPick";
import { IconButton, Segment, Switch } from "@/components/ui";

type Set = (fn: (b: Block) => void, key?: string) => void;
const Lab = ({ t, n }: { t: string; n?: string }) => <span className="mb-1.5 flex justify-between gap-2 font-semibold"><span>{t}</span>{n && <span className="angka font-normal text-mute">{n}</span>}</span>;

export function Inspector({ b, set }: { b: Block; set: Set }) {
  const [tab, setTab] = useState<"isi" | "tata">("isi");
  const def = BLOCKS[b.type], layout = (f: FieldDef) => f.type === "ratio" || ["side", "columns"].includes(f.key);
  const put = (k: string, v: unknown, key?: string) => set((x) => { x.props[k] = v; }, key);
  const look = <K extends keyof Look>(k: K, v: Look[K]) => set((x) => { x.look[k] = v; });
  const isi = def.fields.filter((f) => !layout(f)), tata = def.fields.filter(layout), img = !("image" in b.props) || !!b.props.image;
  return (
    <div className="grid gap-5">
      <Segment full label="Bagian pengaturan" value={tab} onChange={setTab} options={[{ value: "isi", label: "Isi" }, { value: "tata", label: "Tata letak" }]} />
      {tab === "isi" ? isi.map((f) => <One key={f.key} f={f} v={b.props[f.key]} put={(v, typed) => put(f.key, v, typed ? `${b.id}.${f.key}` : "")} id={b.id} />) : <>
        {tata.map((f) => img || f.key === "columns" ? <One key={f.key} f={f} v={b.props[f.key]} put={(v, typed) => put(f.key, v, typed ? `${b.id}.${f.key}` : "")} id={b.id} swap={b.props.side === "kiri"} /> : null)}
        <div><Lab t="Latar" /><div className="grid grid-cols-2 gap-2">{([["polos", "Polos", "var(--bg)", "var(--ink)"], ["lembut", "Lembut", "var(--soft)", "var(--ink)"], ["warna", "Warna", "var(--brand)", "var(--onbrand)"], ["gelap", "Gelap", "var(--dark)", "#fff"]] as const).map(([k, l, bg, fg]) => <button key={k} type="button" aria-pressed={b.look.bg === k} onClick={() => look("bg", k)} className="min-h-14 rounded-xl border border-line-deep font-semibold outline-offset-2 aria-pressed:outline-3 aria-pressed:outline-bleu" style={{ background: bg, color: fg }}>{l}</button>)}</div></div>
        <div><Lab t="Jarak atas dan bawah" /><Segment full label="Jarak" value={b.look.space} onChange={(v) => look("space", v)} options={[{ value: "rapat", label: "Rapat" }, { value: "sedang", label: "Sedang" }, { value: "lega", label: "Lega" }]} /></div>
        <div><Lab t="Posisi tulisan" /><Segment full label="Posisi" value={b.look.align} onChange={(v) => look("align", v)} options={[{ value: "kiri", label: "Kiri" }, { value: "tengah", label: "Tengah" }]} /></div>
      </>}
    </div>
  );
}

function One({ f, v, put, id, swap }: { f: FieldDef; v: unknown; put: (v: unknown, typed?: boolean) => void; id: string; swap?: boolean }) {
  switch (f.type) {
    case "text": return <label className="block"><Lab t={f.label} /><input className="isian" value={String(v ?? "")} maxLength={f.max} onChange={(e) => put(e.target.value, true)} /></label>;
    case "area": return <label className="block"><Lab t={f.label} /><textarea className="isian resize-y" rows={Math.min(8, Math.max(3, Math.ceil(String(v ?? "").length / 34)))} value={String(v ?? "")} maxLength={f.max} onChange={(e) => put(e.target.value, true)} /></label>;
    case "switch": return <Switch on={!!v} onChange={(x) => put(x)} label={f.label} />;
    case "image": return <div><div className="mb-1.5 flex items-center justify-between"><span className="font-semibold">{f.label}</span>{!!v && <button type="button" className="font-semibold text-framboise-600 underline-offset-4 hover:underline" onClick={() => put("")}>Lepas</button>}</div><PhotoPick value={String(v ?? "")} onChange={(x) => put(x)} cols="grid-cols-4" /></div>;
    case "choice": return <div><Lab t={f.label} />{f.options.length > 3 ? null : <Segment full label={f.label} value={String(v)} onChange={(x) => put(x)} options={f.options} />}</div>;
    case "ratio": { const n = Number(v), a = swap ? 100 - n : n; return (
      <div><Lab t={f.label} n={`${n} : ${100 - n}`} />
        <div className="mb-2 flex h-16 gap-1.5"><span className={cx("grid place-items-center rounded-lg transition-[width]", swap ? "bg-beurre" : "bg-bleu-100")} style={{ width: `${a}%` }}>{swap ? "Gambar" : "Teks"}</span><span className={cx("grid place-items-center rounded-lg transition-[width]", swap ? "bg-bleu-100" : "bg-beurre")} style={{ width: `${100 - a}%` }}>{swap ? "Teks" : "Gambar"}</span></div>
        <input type="range" aria-label={f.label} className="geser" min={35} max={65} step={5} value={n} style={{ "--isi": `${((n - 35) / 30) * 100}%` } as React.CSSProperties} onChange={(e) => put(Number(e.target.value), true)} /></div>); }
    case "list": return <List f={f} rows={Array.isArray(v) ? (v as Props[]) : []} put={put} id={id} />;
  }
}
function List({ f, rows, put, id }: { f: Extract<FieldDef, { type: "list" }>; rows: Props[]; put: (v: unknown, typed?: boolean) => void; id: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const move = (i: number, d: number) => { const n = [...rows]; [n[i], n[i + d]] = [n[i + d], n[i]]; put(n); setOpen(open === i ? i + d : open); };
  return (
    <div><Lab t={f.label} n={`${rows.length} dari ${f.max}`} />
      <ul className="grid gap-2">{rows.map((r, i) => { const name = String(r[f.fields.find((x) => x.type !== "image")!.key] || `${f.item} ${i + 1}`); return (
        <li key={i} className="rounded-2xl border border-line-deep bg-white">
          <div className="flex items-center"><button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="min-h-12 min-w-0 flex-1 truncate px-4 text-left font-medium">{name}</button><IconButton label="Naikkan" disabled={!i} onClick={() => move(i, -1)}><ChevronUp size={18} /></IconButton><IconButton label="Turunkan" disabled={i === rows.length - 1} onClick={() => move(i, 1)}><ChevronDown size={18} /></IconButton><IconButton label="Hapus" onClick={() => { put(rows.filter((_, k) => k !== i)); setOpen(null); }}><Trash2 size={17} /></IconButton></div>
          {open === i && <div className="grid gap-4 border-t border-line p-3.5">{f.fields.map((x) => <One key={x.key} f={x} v={r[x.key]} id={`${id}.${i}`} put={(v, typed) => put(rows.map((y, k) => (k === i ? { ...y, [x.key]: v } : y)), typed)} />)}</div>}
        </li>); })}</ul>
      {rows.length < f.max && <button type="button" onClick={() => { put([...rows, Object.fromEntries(f.fields.map((x) => [x.key, x.type === "image" ? "art:croissant" : ""]))]); setOpen(rows.length); }} className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-deep font-semibold text-bleu-600 hover:border-bleu"><Plus size={19} />Tambah {f.item.toLowerCase()}</button>}
    </div>
  );
}
