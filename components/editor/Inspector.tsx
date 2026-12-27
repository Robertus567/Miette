"use client";
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { cx } from "@/lib/core/format";
import { BLOCKS, KONTAK, readTarget, safeUrl, type Block, type FieldDef, type ItemField, type Look, type Props, type SiteDoc } from "@/lib/core/site";
import { SOCIALS } from "@/lib/core/social";
import type { StoreInfo } from "@/lib/server/store";
import { PhotoPick } from "@/components/PhotoPick";
import { Logo, contactOf } from "@/components/site/Site";
import { Button, Segment, Switch } from "@/components/ui";

type Set = (fn: (b: Block) => void, key?: string) => void;
type Env = { doc: SiteDoc; shop: StoreInfo };
type Put = (v: unknown, typed?: boolean) => void;
const Lab = ({ t, n }: { t: string; n?: string }) => <span className="mb-1.5 flex justify-between gap-2 font-semibold"><span>{t}</span>{n && <span className="angka font-normal text-mute">{n}</span>}</span>;
const KOLOM = "grid grid-cols-[minmax(0,1fr)]";

export function Inspector({ b, set, doc, shop }: { b: Block; set: Set } & Env) {
  const [tab, setTab] = useState<"isi" | "tata">("isi");
  const def = BLOCKS[b.type], layout = (f: FieldDef) => f.type === "ratio" || ["side", "columns"].includes(f.key);
  const put = (k: string, v: unknown, key?: string) => set((x) => { x.props[k] = v; }, key);
  const look = <K extends keyof Look>(k: K, v: Look[K]) => set((x) => { x.look[k] = v; });
  const isi = def.fields.filter((f) => !layout(f)), tata = def.fields.filter(layout), img = !("image" in b.props) || !!b.props.image;
  const one = (f: FieldDef) => <One key={f.key} f={f} v={b.props[f.key]} put={(v, typed) => put(f.key, v, typed ? `${b.id}.${f.key}` : "")} id={b.id} swap={b.props.side === "kiri"} env={{ doc, shop }} />;
  return (
    <div className={cx(KOLOM, "gap-5")}>
      <Segment full label="Bagian pengaturan" value={tab} onChange={setTab} options={[{ value: "isi", label: "Isi" }, { value: "tata", label: "Tata letak" }]} />
      {tab === "isi" ? <>
        {def.from && <div className="rounded-2xl bg-bleu-50 p-4 leading-snug"><p>{def.from.text}</p><a href={def.from.href} target="_blank" rel="noopener" className="mt-1.5 inline-flex min-h-10 items-center gap-1.5 font-semibold text-bleu-600 underline-offset-4 hover:underline">{def.from.label}<ExternalLink size={17} /></a></div>}
        {isi.map(one)}
      </> : <>
        {tata.map((f) => (img || f.key === "columns" ? one(f) : null))}
        <div><Lab t="Latar" /><div className="grid grid-cols-2 gap-2">{([["polos", "Polos", "var(--bg)", "var(--ink)"], ["lembut", "Lembut", "var(--soft)", "var(--ink)"], ["warna", "Warna", "var(--brand)", "var(--onbrand)"], ["gelap", "Gelap", "var(--dark)", "#fff"]] as const).map(([k, l, bg, fg]) => <button key={k} type="button" aria-pressed={b.look.bg === k} onClick={() => look("bg", k)} className="min-h-14 rounded-xl border border-line-deep font-semibold outline-offset-2 aria-pressed:outline-3 aria-pressed:outline-bleu" style={{ background: bg, color: fg }}>{l}</button>)}</div></div>
        <div><Lab t="Jarak atas dan bawah" /><Segment full label="Jarak" value={b.look.space} onChange={(v) => look("space", v)} options={[{ value: "rapat", label: "Rapat" }, { value: "sedang", label: "Sedang" }, { value: "lega", label: "Lega" }]} /></div>
        <div><Lab t="Posisi tulisan" /><Segment full label="Posisi" value={b.look.align} onChange={(v) => look("align", v)} options={[{ value: "kiri", label: "Kiri" }, { value: "tengah", label: "Tengah" }]} /></div>
      </>}
    </div>
  );
}

function One({ f, v, put, id, swap, env, ph }: { f: FieldDef | ItemField; v: unknown; put: Put; id: string; swap?: boolean; env: Env; ph?: string }) {
  const s = typeof v === "string" ? v : "";
  switch (f.type) {
    case "text": return <label className="block min-w-0"><Lab t={f.label} /><input className="isian" value={s} maxLength={f.max} placeholder={ph} onChange={(e) => put(e.target.value, true)} />{f.hint && <span className="mt-1 block leading-snug text-mute">{f.hint}</span>}</label>;
    case "area": return <label className="block min-w-0"><Lab t={f.label} /><textarea className="isian resize-y" rows={Math.min(9, Math.max(3, Math.ceil(s.length / 30)))} value={s} maxLength={f.max} onChange={(e) => put(e.target.value, true)} /></label>;
    case "switch": return <Switch on={!!v} onChange={(x) => put(x)} label={f.label} />;
    case "image": return <div className="min-w-0"><div className="mb-1.5 flex items-center justify-between"><span className="font-semibold">{f.label}</span>{!!v && <button type="button" className="min-h-10 font-semibold text-framboise-600 underline-offset-4 hover:underline" onClick={() => put("")}>Lepas</button>}</div><PhotoPick value={s} onChange={(x) => put(x)} cols="grid-cols-4" /></div>;
    case "choice": return <div><Lab t={f.label} /><Segment full label={f.label} value={String(v)} onChange={(x) => put(x)} options={f.options} /></div>;
    case "link": return <Tujuan f={f} v={s} put={put} env={env} />;
    case "url": return <Alamat label={f.label} v={s} put={put} ph={ph} />;
    case "social": return <Jenis v={s} put={put} />;
    case "ratio": { const n = Number(v), a = swap ? 100 - n : n; return (
      <div><Lab t={f.label} n={`${n} : ${100 - n}`} />
        <div className="mb-2 flex h-16 gap-1.5"><span className={cx("grid min-w-0 place-items-center overflow-hidden rounded-lg transition-[width]", swap ? "bg-beurre" : "bg-bleu-100")} style={{ width: `${a}%` }}>{swap ? "Gambar" : "Teks"}</span><span className={cx("grid min-w-0 place-items-center overflow-hidden rounded-lg transition-[width]", swap ? "bg-bleu-100" : "bg-beurre")} style={{ width: `${100 - a}%` }}>{swap ? "Teks" : "Gambar"}</span></div>
        <input type="range" aria-label={f.label} className="geser" min={35} max={65} step={5} value={n} style={{ "--isi": `${((n - 35) / 30) * 100}%` } as React.CSSProperties} onChange={(e) => put(Number(e.target.value), true)} /></div>); }
    case "list": return <List f={f} rows={Array.isArray(v) ? (v as Props[]) : []} put={put} id={id} env={env} />;
  }
}

/** Pilih halaman toko, formulir pesan, WhatsApp, atau alamat sendiri. */
function Tujuan({ f, v, put, env }: { f: { label: string }; v: string; put: Put; env: Env }) {
  const t = readTarget(v), lost = t.kind === "hal" && !env.doc.pages.some((p) => p.id === t.id);
  const value = t.kind === "url" ? "url" : lost ? `hal:${env.doc.pages[0].id}` : v || "pesan";
  return (
    <div className={cx(KOLOM, "gap-3")}>
      <label className="block min-w-0"><Lab t={f.label} />
        <select className="isian" value={value} onChange={(e) => put(e.target.value === "url" ? "url:" : e.target.value)}>
          <optgroup label="Halaman toko">{env.doc.pages.map((p) => <option key={p.id} value={`hal:${p.id}`}>{p.title}</option>)}</optgroup>
          <optgroup label="Lainnya"><option value="pesan">Formulir pesan</option><option value="wa">WhatsApp toko</option><option value="url">Link sendiri</option></optgroup>
        </select>
      </label>
      {t.kind === "url" && <Alamat label="Alamat link" v={t.url} put={(x, y) => put(`url:${x}`, y)} />}
      {t.kind === "wa" && !env.shop.phone && <p className="leading-snug text-croute-700">Nomor WhatsApp toko belum diisi di Pengaturan, jadi tombol ini belum tampil.</p>}
    </div>
  );
}
function Alamat({ label, v, put, ph = "contoh.com/halaman" }: { label: string; v: string; put: Put; ph?: string }) {
  const bad = !!v.trim() && !safeUrl(v);
  return <label className="block min-w-0"><Lab t={label} /><input className="isian" inputMode="url" autoCapitalize="none" spellCheck={false} value={v} maxLength={300} placeholder={ph} aria-invalid={bad} onChange={(e) => put(e.target.value, true)} />{bad && <span className="mt-1 block leading-snug text-framboise-600">Alamat ini belum lengkap. Contoh: instagram.com/namatoko</span>}</label>;
}
function Jenis({ v, put }: { v: string; put: Put }) {
  return <div className="min-w-0"><Lab t="Jenis" /><div className="grid grid-cols-5 gap-1.5">{[...KONTAK, ...SOCIALS].map((k) => <button key={k.key} type="button" title={k.label} aria-label={k.label} aria-pressed={v === k.key} onClick={() => put(k.key)} className="grid aspect-square place-items-center rounded-xl border border-line-deep bg-white text-bleu-600 outline-offset-1 hover:bg-bleu-50 aria-pressed:outline-3 aria-pressed:outline-bleu"><Logo kind={k.key} /></button>)}</div><p className="mt-1.5 font-medium">{[...KONTAK, ...SOCIALS].find((k) => k.key === v)?.label}</p></div>;
}

const NEW: Record<string, string> = { image: "art:croissant", social: "situs" };
function List({ f, rows, put, id, env }: { f: Extract<FieldDef, { type: "list" }>; rows: Props[]; put: Put; id: string; env: Env }) {
  const [open, setOpen] = useState<number | null>(rows.length === 1 ? 0 : null);
  const move = (i: number, d: number) => { const n = [...rows]; [n[i], n[i + d]] = [n[i + d], n[i]]; put(n); setOpen(i + d); };
  const main = f.fields.find((x) => x.type === "text" || x.type === "area")!;
  return (
    <div className="min-w-0"><Lab t={f.label} n={`${rows.length} dari ${f.max}`} />
      <ul className={cx(KOLOM, "gap-2")}>{rows.map((r, i) => {
        const auto = "kind" in r ? contactOf(r, env.shop) : null, on = open === i;
        const name = String(r[main.key] || auto?.text || `${f.item} ${i + 1}`);
        return (
          <li key={i} className={cx("min-w-0 overflow-hidden rounded-2xl border bg-white", on ? "border-bleu" : "border-line-deep")}>
            <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : i)} className="flex min-h-13 w-full items-center gap-3 px-4 text-left font-medium hover:bg-bleu-50">{auto && <Logo kind={String(r.kind)} size={20} />}<span className="min-w-0 flex-1 truncate">{name}</span><ChevronDown size={20} className={cx("shrink-0 text-mute transition-transform", on && "rotate-180")} /></button>
            {on && <div className={cx(KOLOM, "gap-4 border-t border-line p-4")}>
              {f.fields.map((x) => <One key={x.key} f={x} v={r[x.key]} id={`${id}.${i}`} env={env} ph={auto ? (x.key === "text" ? auto.text : x.key === "url" ? auto.url || undefined : undefined) : undefined} put={(v, typed) => put(rows.map((y, k) => (k === i ? { ...y, [x.key]: v } : y)), typed)} />)}
              {auto && ["lokasi", "whatsapp", "instagram"].includes(String(r.kind)) && <p className="leading-snug text-mute">Dikosongkan berarti mengikuti data toko di Pengaturan.</p>}
              <div className="flex gap-2 border-t border-line pt-3">
                <Button size="sm" look="garis" className="flex-1 !px-2" disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={17} />Naik</Button>
                <Button size="sm" look="garis" className="flex-1 !px-2" disabled={i === rows.length - 1} onClick={() => move(i, 1)}><ArrowDown size={17} />Turun</Button>
                <Button size="sm" look="bahaya" className="flex-1 !px-2" onClick={() => { put(rows.filter((_, k) => k !== i)); setOpen(null); }}><Trash2 size={17} />Hapus</Button>
              </div>
            </div>}
          </li>); })}</ul>
      {rows.length < f.max && <button type="button" onClick={() => { put([...rows, Object.fromEntries(f.fields.map((x) => [x.key, NEW[x.type] ?? ""]))]); setOpen(rows.length); }} className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-deep font-semibold text-bleu-600 hover:border-bleu"><Plus size={19} />Tambah {f.item.toLowerCase()}</button>}
    </div>
  );
}
