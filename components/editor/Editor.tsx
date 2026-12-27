"use client";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ChevronDown, ChevronUp, CopyPlus, ExternalLink, FileText, GripVertical, LayoutPanelTop, Monitor, Palette, Pencil, Plus, Redo2, Rows3, Smartphone, Tablet, Trash2, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cx, slugify } from "@/lib/core/format";
import { BLOCKS, BLOCK_TYPES, CORNERS, FONTS, MAX_BLOCKS, MAX_PAGES, PALETTES, makeBlock, uid, type Block, type BlockType, type SiteDoc } from "@/lib/core/site";
import type { StoreData } from "@/lib/server/store";
import { publishSite } from "@/lib/actions/shop";
import { Mark } from "@/components/brand";
import { Scaled } from "@/components/site/Scaled";
import { Site } from "@/components/site/Site";
import { themeVars } from "@/components/site/theme";
import { Button, Confirm, Dialog, Field, IconButton, Input, toast, useAct } from "@/components/ui";
import { Inspector } from "./Inspector";
import { useDoc } from "./useDoc";

const TOKO = "__toko";
/** Mengisi props lewat jalur seperti "items.2.title". */
function setAt(o: Record<string, unknown>, path: string, value: string) {
  const k = path.split("."), last = k.pop()!;
  let x = o as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  for (const p of k) { x = x?.[p]; if (!x) return; }
  x[last] = value;
}
type Panel = "widget" | "susunan" | "halaman" | "tema";
const DEV = { hp: { w: 390, l: "HP", I: Smartphone }, tablet: { w: 820, l: "Tablet", I: Tablet }, pc: { w: 1280, l: "Komputer", I: Monitor } };
const PANELS: { k: Panel; l: string; I: typeof Plus }[] = [{ k: "widget", l: "Widget", I: LayoutPanelTop }, { k: "susunan", l: "Susunan", I: Rows3 }, { k: "halaman", l: "Halaman", I: FileText }, { k: "tema", l: "Tema", I: Palette }];
const SAVE = { tersimpan: "Tersimpan", menunggu: "Belum disimpan", menyimpan: "Menyimpan", gagal: "Gagal disimpan" };

export function Editor({ draft, data, slug: slug0, published: pub0, isNew }: { draft: SiteDoc; data: StoreData; slug: string; published: boolean; isNew: boolean }) {
  const { doc, change, undo, redo, canUndo, canRedo, state, save, markSaved } = useDoc(draft, isNew);
  const { busy, go } = useAct();
  const [pageId, setPageId] = useState(doc.pages[0].id), [sel, setSel] = useState<string | null>(null);
  const [dev, setDev] = useState<keyof typeof DEV>("pc"), [panel, setPanel] = useState<Panel>("widget");
  const [sheet, setSheet] = useState<Panel | "ubah" | null>(null), [pubOpen, setPubOpen] = useState(false);
  const [slug, setSlug] = useState(slug0), [published, setPublished] = useState(pub0);
  const [drop, setDrop] = useState<number | null>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const page = doc.pages.find((p) => p.id === pageId) ?? doc.pages[0], block = page.blocks.find((b) => b.id === sel) ?? null;

  // HP memulai dari tampilan HP supaya tulisan di kanvas tetap terbaca.
  useEffect(() => { if (innerWidth < 720) setDev("hp"); else if (innerWidth < 1200) setDev("tablet"); }, []);
  const pg = useCallback((fn: (blocks: Block[]) => Block[] | void, key?: string) => change((d) => { const p = d.pages.find((x) => x.id === page.id); if (p) p.blocks = fn(p.blocks) ?? p.blocks; }, key), [change, page.id]);
  const show = (id: string) => setTimeout(() => canvas.current?.querySelector(`[data-blok="${id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 80);
  const insert = (type: BlockType, at?: number) => {
    if (page.blocks.length >= MAX_BLOCKS) return toast(`Satu halaman paling banyak ${MAX_BLOCKS} bagian`, "salah");
    const b = makeBlock(type), i = at ?? (sel ? page.blocks.findIndex((x) => x.id === sel) + 1 : page.blocks.length);
    pg((l) => l.toSpliced ? l.toSpliced(i, 0, b) : [...l.slice(0, i), b, ...l.slice(i)]);
    setSel(b.id); setSheet(null); show(b.id);
  };
  const put = useCallback((id: string, path: string, value: string) => pg((l) => { const b = l.find((x) => x.id === id); if (b) setAt(b.props, path, value); }, `${id}.${path}`), [pg]);
  const live = useMemo(() => ({ put }), [put]);
  const move = (id: string, to: number) => pg((l) => { const i = l.findIndex((b) => b.id === id); return i < 0 || to < 0 || to >= l.length ? l : arrayMove(l, i, to); });
  const dup = (b: Block) => { if (page.blocks.length >= MAX_BLOCKS) return; const c = { ...structuredClone(b), id: uid() }; pg((l) => { const i = l.findIndex((x) => x.id === b.id); return [...l.slice(0, i + 1), c, ...l.slice(i + 1)]; }); setSel(c.id); show(c.id); };
  const del = (id: string) => { pg((l) => l.filter((b) => b.id !== id)); setSel(null); setSheet(null); toast("Bagian dihapus", "ok", { sub: "Tekan Urungkan bila tidak sengaja." }); };

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest?.("input,textarea,select,dialog,[data-teks]");
      if ((e.ctrlKey || e.metaKey) && !typing) { const k = e.key.toLowerCase(); if (k === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); } if (k === "y") { e.preventDefault(); redo(); } }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); void save(); }
      if (e.key === "Escape" && !typing) setSel(null);
    };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  }, [undo, redo, save]);

  // Widget dan bagian bisa diseret ke kanvas dengan tetikus. Di layar sentuh cukup diketuk.
  const over = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes("text/miette")) return;
    e.preventDefault();
    const els = [...(canvas.current?.querySelectorAll<HTMLElement>("[data-blok]") ?? [])];
    let i = els.findIndex((x) => { const r = x.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
    if (i < 0) i = els.length;
    setDrop(i);
  };
  const dropped = (e: React.DragEvent) => {
    const v = e.dataTransfer.getData("text/miette"), at = drop ?? page.blocks.length;
    setDrop(null);
    if (!v) return;
    e.preventDefault();
    if (v.startsWith("+")) { if (v.slice(1) in BLOCKS) insert(v.slice(1) as BlockType, at); return; }
    const i = page.blocks.findIndex((b) => b.id === v);
    if (i >= 0) move(v, at > i ? at - 1 : at);
  };

  const panelBody = (k: Panel): ReactNode => k === "widget" ? <Widgets onAdd={insert} /> : k === "susunan" ? <Order blocks={page.blocks} sel={sel} onSel={(id) => { setSel(id); show(id); if (innerWidth < 1024) setSheet("ubah"); }} onMove={(a, b) => pg((l) => arrayMove(l, a, b))} onDel={del} /> : k === "halaman" ? <Pages doc={doc} change={change} pageId={page.id} setPage={(id) => { setPageId(id); setSel(null); }} /> : <Theme doc={doc} change={change} />;
  const edit = block && <><div className="mb-4 flex items-start justify-between gap-2"><div><h2 className="judul text-[1.35rem]">{BLOCKS[block.type].label}</h2><p className="leading-snug text-mute">{BLOCKS[block.type].hint}</p></div></div><Inspector key={block.id} b={block} doc={doc} shop={data.shop} set={(fn, key) => pg((l) => { const x = l.find((b) => b.id === block.id); if (x) fn(x); }, key)} /></>;
  const info = sel === TOKO && <div className="grid gap-4"><div><h2 className="judul text-[1.35rem]">Kepala dan kaki halaman</h2><p className="leading-snug text-mute">Selalu tampil di semua halaman.</p></div><dl className="grid gap-3 rounded-2xl border border-line p-4">{[["Nama toko", data.shop.name], ["Alamat", [data.shop.address, data.shop.city].filter(Boolean).join(", ")], ["WhatsApp", data.shop.phone]].map(([k, v]) => <div key={k}><dt className="text-mute">{k}</dt><dd className="font-semibold break-words">{v || "Belum diisi"}</dd></div>)}</dl><p className="leading-snug text-mute">Isinya diambil dari data toko. Setelah diubah, website ikut berubah.</p><a href="/dapur/pengaturan?bagian=toko" target="_blank" rel="noopener" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-bleu-50 px-5 font-semibold text-bleu-600 hover:bg-bleu-100">Ubah data toko<ExternalLink size={18} /></a></div>;
  const tool = "grid size-11 place-items-center text-white hover:bg-white/15 disabled:opacity-35";

  return (
    <div className="flex h-dvh flex-col bg-milk" style={themeVars(doc)}>
      <header className="z-30 flex shrink-0 items-center gap-1 border-b border-line bg-white px-2 py-2 sm:gap-3 sm:px-4">
        <Link href="/dapur/website" className="flex min-h-11 items-center gap-2 rounded-xl px-2 font-semibold hover:bg-bleu-50" aria-label="Kembali ke ruang kerja"><ArrowLeft size={21} /><span className="hidden xl:inline"><Mark size={34} /></span></Link>
        <div className="mr-auto min-w-0 leading-tight max-sm:hidden"><p className="truncate font-semibold">{data.shop.name}</p><button type="button" onClick={() => void save()} className={cx("text-left", state === "gagal" ? "font-semibold text-framboise-600" : "text-mute")}>{SAVE[state]}</button></div>
        <div className="flex rounded-xl bg-bleu-50 p-1 max-sm:mr-auto" role="group" aria-label="Ukuran layar">{(Object.keys(DEV) as (keyof typeof DEV)[]).map((k) => { const { I, l } = DEV[k]; return <button key={k} type="button" aria-label={l} aria-pressed={dev === k} onClick={() => setDev(k)} className="flex min-h-10 items-center gap-2 rounded-[9px] px-2.5 font-semibold text-mute aria-pressed:bg-white aria-pressed:text-bleu-600 aria-pressed:shadow-sm sm:px-3.5"><I size={20} /><span className="hidden xl:inline">{l}</span></button>; })}</div>
        <div className="flex max-sm:-mx-1.5"><IconButton label="Urungkan" disabled={!canUndo} onClick={undo}><Undo2 size={20} /></IconButton><IconButton label="Ulangi" disabled={!canRedo} onClick={redo}><Redo2 size={20} /></IconButton></div>
        {published && <a href={`/toko/${slug}`} target="_blank" rel="noopener" className="hidden min-h-11 items-center gap-2 rounded-xl px-3 font-semibold text-bleu-600 hover:bg-bleu-50 md:flex">Lihat<ExternalLink size={18} /></a>}
        <Button onClick={() => setPubOpen(true)} className="max-sm:!px-3.5">Terbitkan</Button>
      </header>
      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-[300px] shrink-0 flex-col border-r border-line bg-white lg:flex">
          <div className="grid grid-cols-4 border-b border-line" role="tablist">{PANELS.map(({ k, l, I }) => <button key={k} type="button" role="tab" aria-selected={panel === k} onClick={() => setPanel(k)} className="grid min-h-[4.2rem] place-content-center justify-items-center gap-0.5 border-b-[3px] border-transparent text-[0.98rem] font-semibold text-mute aria-selected:border-bleu aria-selected:text-bleu-600"><I size={21} />{l}</button>)}</div>
          <div className="gulir min-h-0 flex-1 overflow-y-auto p-4">{panelBody(panel)}</div>
        </aside>
        <div ref={canvas} className="gulir min-w-0 flex-1 overflow-y-auto p-3 pb-28 lg:p-5" onDragOver={over} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrop(null); }} onDrop={dropped} onClick={(e) => e.target === e.currentTarget && setSel(null)}>
          <Scaled width={DEV[dev].w}>
            <div className="overflow-hidden rounded-2xl shadow-[0_6px_30px_rgb(27_37_80/0.12)]" onClickCapture={(e) => { const t = e.target as HTMLElement; if (t.closest("[data-alat]")) return; const id = t.closest<HTMLElement>("[data-blok]")?.dataset.blok ?? null; if (!t.closest("[data-teks]")) { e.preventDefault(); e.stopPropagation(); } const hal = t.closest<HTMLElement>("[data-hal]")?.dataset.hal; if (hal) { setPageId(hal); setSel(null); } else setSel(id ?? (t.closest("[data-toko]") ? TOKO : null)); }}>
              <Site doc={doc} data={data} pageId={page.id} edit={live} wrap={(b, node, i) => (
                <div key={b.id} data-blok={b.id} className="relative">
                  {drop === i && <DropLine top />}
                  <div className="[&_*:not([data-teks])]:!cursor-pointer">{node}</div>
                  <span className={cx("pointer-events-none absolute inset-0 z-10 border-[3px]", sel === b.id ? "border-bleu" : "border-transparent")} />
                  {sel === b.id && <div data-alat className="absolute top-2 right-2 z-20 flex origin-top-right overflow-hidden rounded-xl bg-ink shadow-lg" style={{ zoom: dev === "pc" ? 1.25 : 1 }}>
                    <span draggable onDragStart={(e) => { e.dataTransfer.setData("text/miette", b.id); e.dataTransfer.effectAllowed = "move"; }} className={cx(tool, "cursor-grab max-lg:hidden")} title="Seret untuk memindahkan"><GripVertical size={19} /></span>
                    <button type="button" aria-label="Naikkan" disabled={!i} className={tool} onClick={() => { move(b.id, i - 1); show(b.id); }}><ChevronUp size={20} /></button><button type="button" aria-label="Turunkan" disabled={i === page.blocks.length - 1} className={tool} onClick={() => { move(b.id, i + 1); show(b.id); }}><ChevronDown size={20} /></button>
                    <button type="button" aria-label="Gandakan" className={tool} onClick={() => dup(b)}><CopyPlus size={19} /></button><button type="button" aria-label="Hapus" className={tool} onClick={() => del(b.id)}><Trash2 size={18} /></button>
                    <button type="button" aria-label="Ubah isi" className={cx(tool, "lg:hidden")} onClick={() => setSheet("ubah")}><Pencil size={18} /></button></div>}
                  {drop === page.blocks.length && i === page.blocks.length - 1 && <DropLine />}
                </div>)} />
            </div>
          </Scaled>
          <button type="button" onClick={() => { setSel(null); setPanel("widget"); if (innerWidth < 1024) setSheet("widget"); }} className="mx-auto mt-4 flex min-h-13 items-center gap-2 rounded-2xl border-2 border-dashed border-line-deep px-6 font-semibold text-bleu-600 hover:border-bleu"><Plus size={20} />Tambah bagian di bawah</button>
        </div>
        <aside className="gulir hidden w-[360px] shrink-0 overflow-x-hidden overflow-y-auto border-l border-line bg-white p-5 lg:block">{edit || info || <div className="grid justify-items-center gap-2 px-4 py-14 text-center">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/orang/miette.webp" alt="" width={130} height={130} /><p className="judul text-xl">Pilih satu bagian</p><p className="text-mute">Klik tulisan di kanvas untuk langsung mengetik. Gambar, tombol, dan latar diatur di sini.</p></div>}</aside>
      </div>
      <nav className="aman-bawah grid shrink-0 grid-cols-5 border-t border-line bg-white !pb-[max(.25rem,env(safe-area-inset-bottom))] lg:hidden">{PANELS.map(({ k, l, I }) => <button key={k} type="button" onClick={() => setSheet(k)} className="grid min-h-16 place-content-center justify-items-center gap-0.5 text-[0.95rem] font-semibold text-mute"><I size={22} />{l}</button>)}<button type="button" disabled={!block && !info} onClick={() => setSheet("ubah")} className="grid min-h-16 place-content-center justify-items-center gap-0.5 text-[0.95rem] font-semibold text-bleu-600 disabled:text-[#9aa4c2]"><Pencil size={22} />Ubah</button></nav>
      {sheet && <div className="fixed inset-x-0 bottom-0 z-40 flex max-h-[62dvh] flex-col rounded-t-3xl border-t border-line bg-white shadow-[0_-14px_44px_rgb(27_37_80/0.2)] lg:hidden" role="dialog" aria-label={sheet === "ubah" ? "Ubah bagian" : PANELS.find((x) => x.k === sheet)?.l}><div className="flex items-center justify-between px-5 pt-3 pb-1"><p className="judul text-xl">{sheet === "ubah" ? "Ubah bagian" : PANELS.find((x) => x.k === sheet)?.l}</p><IconButton label="Tutup" onClick={() => setSheet(null)}><X size={21} /></IconButton></div><div className="gulir aman-bawah min-h-0 overflow-y-auto px-5 pt-1">{sheet === "ubah" ? (edit || info || <p className="pb-6 text-mute">Pilih satu bagian di kanvas dulu.</p>) : panelBody(sheet)}</div></div>}

      <Dialog open={pubOpen} onClose={() => setPubOpen(false)} tone="#1e6fa8" title={published ? "Terbitkan perubahan" : "Terbitkan website"} sub="Pembeli langsung melihat versi ini." foot={<Button busy={busy} disabled={slugify(slug).length < 3} onClick={() => go(() => publishSite(doc, slug), (d) => { setSlug(d.slug); setPublished(true); setPubOpen(false); markSaved(); })}>Terbitkan sekarang</Button>}>
        <Field label="Alamat website" hint={published && slugify(slug) !== slug0 ? "Tautan lama berhenti berlaku setelah alamat diganti." : "Huruf kecil, angka, dan tanda hubung."}><Input value={slug} maxLength={40} autoCapitalize="none" onChange={(e) => setSlug(e.target.value.toLowerCase())} /></Field>
        <p className="mt-2 break-all text-mute">{typeof location === "undefined" ? "" : location.host}/toko/{slugify(slug)}</p>
        {!doc.pages.some((p) => p.blocks.some((b) => b.type === "pesan" || b.type === "katalog" || b.type === "vitrine")) && <p className="mt-4 rounded-xl bg-beurre-50 px-4 py-3 leading-snug">Belum ada Katalog atau Formulir pesan di website ini. Pembeli tetap bisa menekan tombol Pesan di bagian atas.</p>}
        {!data.shop.phone && <p className="mt-3 rounded-xl bg-beurre-50 px-4 py-3 leading-snug">Nomor WhatsApp toko belum diisi di Pengaturan, jadi tombol yang menuju WhatsApp tidak tampil.</p>}
      </Dialog>
    </div>
  );
}
const DropLine = ({ top }: { top?: boolean }) => <div className={cx("pointer-events-none absolute inset-x-0 z-30 h-2.5 bg-bleu", top ? "top-0" : "bottom-0")} />;

function Widgets({ onAdd }: { onAdd: (t: BlockType) => void }) {
  return <div className="grid gap-5 pb-4">{(["Pembuka", "Jualan", "Cerita", "Info"] as const).map((g) => <section key={g}><h3 className="mb-2 font-semibold text-mute">{g}</h3><ul className="grid gap-1.5">{BLOCK_TYPES.filter((t) => BLOCKS[t].group === g).map((t) => <li key={t}><button type="button" draggable onDragStart={(e) => { e.dataTransfer.setData("text/miette", `+${t}`); e.dataTransfer.effectAllowed = "copyMove"; }} onClick={() => onAdd(t)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white p-2.5 text-left leading-snug hover:border-bleu hover:bg-bleu-50"><Sketch t={t} /><span className="min-w-0"><b className="block font-semibold">{BLOCKS[t].label}</b><span className="text-mute">{BLOCKS[t].hint}</span></span></button></li>)}</ul></section>)}</div>;
}
/** Sketsa kecil tata letak tiap widget, supaya bentuknya terbaca sebelum dipasang. */
function Sketch({ t }: { t: BlockType }) {
  const A = "var(--brand)", B = "var(--soft)", L = "#b9c4e2";
  const line = (x: number, y: number, w: number, c = L, h = 4) => <rect key={`${x}${y}`} x={x} y={y} width={w} height={h} rx="1.5" fill={c} />;
  const box = (x: number, y: number, w: number, h: number, c = B) => <rect key={`b${x}${y}`} x={x} y={y} width={w} height={h} rx="3" fill={c} />;
  const m: Record<BlockType, ReactNode> = {
    sampul: [line(6, 11, 22, A, 6), line(6, 21, 20), line(6, 31, 13, A, 6), box(34, 8, 24, 32)], pengumuman: [box(4, 18, 56, 12, A), line(16, 22, 32, "#fff")], cerita: [box(6, 8, 24, 32), line(35, 13, 22, A, 5), line(35, 23, 22), line(35, 31, 16)], teks: [line(6, 11, 32, A, 5), line(6, 21, 52), line(6, 29, 46), line(6, 37, 30)],
    angka: [6, 25, 44].map((x) => [box(x, 12, 14, 14, A), line(x, 32, 14)]), langkah: [6, 20, 34].map((y) => [box(6, y, 9, 9, A), line(20, y + 3, 34)]), galeri: [box(6, 8, 16, 15), box(24, 8, 16, 15, A), box(42, 8, 16, 15), box(6, 26, 16, 15, A), box(24, 26, 16, 15), box(42, 26, 16, 15)],
    ulasan: [box(6, 9, 24, 30), box(34, 9, 24, 30), line(10, 16, 16, A), line(38, 16, 16, A)], katalog: [6, 25, 44].map((x) => [box(x, 8, 14, 16), line(x, 28, 14), line(x, 35, 8, A)]), vitrine: [box(8, 10, 12, 14), box(26, 10, 12, 14), box(44, 10, 12, 14), line(4, 25, 56, A, 4), line(8, 34, 12), line(26, 34, 12), line(44, 34, 12)], jadwal: [9, 21, 33].map((y) => [line(6, y, 13, A, 6), line(25, y + 1, 32)]),
    sisa: [box(6, 10, 52, 28, A), box(11, 15, 18, 18), line(34, 18, 18, "#fff"), line(34, 27, 11, "#fff")], pesan: [box(6, 8, 52, 9), box(6, 20, 52, 9), box(6, 32, 24, 9, A)], ajakan: [line(14, 12, 36, A, 6), line(18, 22, 28), box(22, 31, 20, 9, A)], faq: [9, 21, 33].map((y) => [line(6, y, 40), line(52, y, 6, A)]), kontak: [line(6, 11, 22, A, 5), line(6, 22, 20), line(6, 31, 16), box(34, 8, 24, 32)],
  };
  return <svg viewBox="0 0 64 48" className="w-16 shrink-0 rounded-lg border border-line bg-white" aria-hidden="true">{m[t]}</svg>;
}

function Order({ blocks, sel, onSel, onMove, onDel }: { blocks: Block[]; sel: string | null; onSel: (id: string) => void; onMove: (a: number, b: number) => void; onDel: (id: string) => void }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const end = ({ active, over }: DragEndEvent) => { if (over && active.id !== over.id) onMove(blocks.findIndex((b) => b.id === active.id), blocks.findIndex((b) => b.id === over.id)); };
  if (!blocks.length) return <p className="text-mute">Halaman ini belum punya bagian. Tambahkan dari Widget.</p>;
  return <DndContext id="susunan" sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}><SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}><ul className="grid gap-1.5 pb-4">{blocks.map((b) => <Row key={b.id} b={b} on={sel === b.id} onSel={() => onSel(b.id)} onDel={() => onDel(b.id)} />)}</ul></SortableContext></DndContext>;
}
function Row({ b, on, onSel, onDel }: { b: Block; on: boolean; onSel: () => void; onDel: () => void }) {
  const s = useSortable({ id: b.id });
  return <li ref={s.setNodeRef} style={{ transform: CSS.Translate.toString(s.transform), transition: s.transition } as CSSProperties} className={cx("flex items-center rounded-2xl border bg-white", on ? "border-bleu bg-bleu-50" : "border-line", s.isDragging && "relative z-10 shadow-lg")}><button type="button" className="grid min-h-14 w-10 cursor-grab touch-none place-items-center text-mute" aria-label={`Pindahkan ${BLOCKS[b.type].label}`} {...s.attributes} {...s.listeners}><GripVertical size={19} /></button><button type="button" onClick={onSel} className="min-w-0 flex-1 py-2 text-left leading-snug"><b className="block font-semibold">{BLOCKS[b.type].label}</b><span className="block truncate text-mute">{String(b.props.title || b.props.text || BLOCKS[b.type].hint)}</span></button><IconButton label={`Hapus ${BLOCKS[b.type].label}`} onClick={onDel}><Trash2 size={17} /></IconButton></li>;
}

type Change = ReturnType<typeof useDoc>["change"];
function Pages({ doc, change, pageId, setPage }: { doc: SiteDoc; change: Change; pageId: string; setPage: (id: string) => void }) {
  const [gone, setGone] = useState<string | null>(null);
  const cur = doc.pages.find((p) => p.id === pageId)!, i = doc.pages.indexOf(cur);
  const add = () => { const id = uid(); change((d) => { d.pages.push({ id, title: `Halaman ${d.pages.length + 1}`, slug: `halaman-${d.pages.length + 1}`, blocks: [makeBlock("teks"), makeBlock("kontak")] }); }); setPage(id); };
  return (
    <div className="grid gap-4 pb-4">
      <ul className="grid gap-1.5">{doc.pages.map((p, n) => <li key={p.id}><button type="button" aria-pressed={p.id === pageId} onClick={() => setPage(p.id)} className="flex min-h-13 w-full items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 text-left aria-pressed:border-bleu aria-pressed:bg-bleu-50"><b className="font-semibold">{p.title || "Tanpa nama"}</b><span className="truncate text-mute">{n ? `/${p.slug}` : "Halaman utama"}</span></button></li>)}</ul>
      {doc.pages.length < MAX_PAGES && <Button look="lembut" onClick={add}><Plus size={19} />Halaman baru</Button>}
      <div className="grid gap-4 border-t border-line pt-4">
        <Field label="Nama halaman"><Input value={cur.title} maxLength={40} onChange={(e) => change((d) => { const p = d.pages[i]; const auto = !p.slug || p.slug === slugify(p.title) || /^halaman-\d+$/.test(p.slug); p.title = e.target.value; if (i && auto) p.slug = slugify(e.target.value) || `halaman-${i + 1}`; }, `p.${cur.id}`)} /></Field>
        {i > 0 && <Field label="Alamat halaman"><Input value={cur.slug} maxLength={40} autoCapitalize="none" onChange={(e) => change((d) => { d.pages[i].slug = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"); }, `s.${cur.id}`)} /></Field>}
        {i > 0 && <div className="flex gap-2"><Button look="garis" size="sm" disabled={i < 2} onClick={() => change((d) => { d.pages = arrayMove(d.pages, i, i - 1); })}>Naikkan</Button><Button look="bahaya" size="sm" className="ml-auto" onClick={() => setGone(cur.id)}><Trash2 size={17} />Hapus</Button></div>}
      </div>
      <Confirm open={!!gone} onClose={() => setGone(null)} yes="Hapus halaman" title={`Hapus ${cur.title}?`} onYes={() => { change((d) => { d.pages = d.pages.filter((p) => p.id !== gone); }); setPage(doc.pages[0].id); setGone(null); }}>Semua bagian di halaman ini ikut terhapus.</Confirm>
    </div>
  );
}
function Theme({ doc, change }: { doc: SiteDoc; change: Change }) {
  const t = doc.theme;
  const card = "rounded-2xl border border-line-deep bg-white outline-offset-1 aria-pressed:outline-3 aria-pressed:outline-bleu";
  return (
    <div className="grid gap-6 pb-4">
      <section><h3 className="mb-2 font-semibold">Warna</h3><div className="grid grid-cols-2 gap-2">{PALETTES.map((p) => <button key={p.key} type="button" aria-pressed={t.palette === p.key} onClick={() => change((d) => { d.theme.palette = p.key; })} className={cx(card, "p-2 text-left font-semibold")}><span className="mb-1.5 flex h-10 overflow-hidden rounded-lg">{[p.dark, p.brand, p.soft].map((c, i) => <i key={i} className="flex-1" style={{ background: c }} />)}</span>{p.label}</button>)}</div></section>
      <section><h3 className="mb-2 font-semibold">Huruf judul</h3><div className="grid gap-2">{FONTS.map((f) => <button key={f.key} type="button" aria-pressed={t.font === f.key} onClick={() => change((d) => { d.theme.font = f.key; })} className={cx(card, "flex min-h-14 items-center justify-between px-4")}><span className="text-[1.35rem]" style={{ fontFamily: f.display, fontWeight: f.weight }}>{f.label}</span><span className="text-mute">{f.hint}</span></button>)}</div></section>
      <section><h3 className="mb-2 font-semibold">Sudut</h3><div className="grid grid-cols-3 gap-2">{CORNERS.map((c) => <button key={c.key} type="button" aria-pressed={t.corner === c.key} onClick={() => change((d) => { d.theme.corner = c.key; })} className={cx(card, "p-3 text-center font-semibold")}><span className="mx-auto mb-2 block h-9 w-full bg-(--soft)" style={{ borderRadius: c.px * 0.55 }} />{c.label}</button>)}</div></section>
    </div>
  );
}
