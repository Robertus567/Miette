"use client";
import { AtSign, MapPin, MessageCircle, Minus, Plus, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { imageSrc } from "@/lib/core/art";
import { cx, rupiah, waLink } from "@/lib/core/format";
import { CORNERS, FONTS, PALETTES, type Block, type SiteDoc } from "@/lib/core/site";
import { atClock, clock, dayName, duration, weekday } from "@/lib/core/time";
import type { StoreData } from "@/lib/server/store";
import { useMounted } from "@/components/ui";
import { CartProvider, useCart } from "./cart";
import { OrderForm, Pic } from "./OrderForm";
import "./site.css";

type P = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const SPACE = { rapat: "py-5 @3xl:py-7", sedang: "py-12 @3xl:py-18", lega: "py-14 @3xl:py-24" };

export function themeVars(doc: SiteDoc): CSSProperties {
  const p = PALETTES.find((x) => x.key === doc.theme.palette) ?? PALETTES[0], f = FONTS.find((x) => x.key === doc.theme.font) ?? FONTS[0], r = CORNERS.find((x) => x.key === doc.theme.corner)?.px ?? 24;
  return { "--bg": p.bg, "--soft": p.soft, "--ink": p.ink, "--mutedink": p.muted, "--brand": p.brand, "--onbrand": p.onBrand, "--dark": p.dark, "--line": p.line, "--ring": `${p.brand}26`, "--disp": f.display, "--dispw": f.weight, "--r": `${r}px`, "--rs": `${Math.max(2, Math.round(r * 0.55))}px` } as CSSProperties;
}

export type SiteProps = { doc: SiteDoc; data: StoreData; pageId: string; live?: boolean; wrap?: (b: Block, node: ReactNode, i: number) => ReactNode; owner?: boolean };
export function Site(p: SiteProps) {
  return <CartProvider data={p.data} live={!!p.live}><Frame {...p} /></CartProvider>;
}

function Frame({ doc, data, pageId, live, wrap }: SiteProps) {
  const page = doc.pages.find((x) => x.id === pageId) ?? doc.pages[0], { shop } = data, cart = useCart();
  const href = (slug: string) => `/toko/${shop.slug}${slug ? `/${slug}` : ""}`;
  const nav = (cls: string) => doc.pages.map((x) => live ? <Link key={x.id} href={href(x.slug)} aria-current={x.id === page.id ? "page" : undefined} className={cls}>{x.title}</Link> : <span key={x.id} aria-current={x.id === page.id ? "page" : undefined} className={cls}>{x.title}</span>);
  const link = "shrink-0 rounded-(--rs) px-3.5 py-2.5 font-semibold aria-[current]:bg-(--soft)";
  return (
    <div className="situs @container bg-(--bg) text-(--ink)" style={themeVars(doc)}>
      <header className={cx("z-30 bg-(--bg)", live && "sticky top-0")}>
        <div className="s-wadah flex min-h-[4.6rem] items-center gap-4">
          <p className="s-judul min-w-0 flex-1 truncate text-[clamp(1.35rem,1.1rem+1.4cqi,1.8rem)]">{live ? <Link href={href("")}>{shop.name}</Link> : shop.name}</p>
          {doc.pages.length > 1 && <nav className="hidden items-center gap-1 @3xl:flex">{nav(link)}</nav>}
          <button type="button" onClick={cart.openOrder} className="s-btn shrink-0">Pesan{cart.count > 0 && <span className="tabular-nums">({cart.count})</span>}</button>
        </div>
        {doc.pages.length > 1 && <nav className="s-wadah gulir-x flex gap-1 pb-2 @3xl:hidden">{nav(link)}</nav>}
        <div className="s-kanopi" aria-hidden="true" />
      </header>
      <main>
        {page.blocks.map((b, i) => { const node = <Sect key={b.id} b={b} data={data} first={i === page.blocks.findIndex((x) => x.type !== "pengumuman")} />; return wrap ? wrap(b, node, i) : node; })}
        {!page.blocks.length && <p className="py-24 text-center text-(--mutedink)">Halaman ini masih kosong.</p>}
      </main>
      <footer className="bg-(--dark) text-white">
        <div className="s-wadah flex flex-wrap items-end justify-between gap-6 py-10">
          <div><p className="s-judul text-2xl">{shop.name}</p><p className="mt-1 opacity-85">{[shop.address, shop.city].filter(Boolean).join(", ")}</p></div>
          {live ? <Link href="/" className="underline underline-offset-4">Dibuat dengan Miette</Link> : <span className="underline underline-offset-4">Dibuat dengan Miette</span>}
        </div>
      </footer>
      {live && <><Bar /><Sheet data={data} /></>}
    </div>
  );
}

/** Batang keranjang muncul begitu ada roti yang dipilih dan formulir belum terlihat. */
function Bar() {
  const c = useCart();
  const [seen, setSeen] = useState(false);
  useEffect(() => { const el = document.getElementById("pesan"); if (!el || !("IntersectionObserver" in window)) return; const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.05 }); o.observe(el); return () => o.disconnect(); }, []);
  if (!c.count || seen || c.sheet) return null;
  return <div className="fixed inset-x-0 bottom-0 z-40 p-3" style={{ paddingBottom: "max(.75rem, env(safe-area-inset-bottom))" }}><button type="button" onClick={c.openOrder} className="mx-auto flex min-h-15 w-full max-w-xl items-center justify-between gap-4 rounded-(--r) bg-(--dark) px-6 text-white shadow-[0_12px_34px_rgb(0_0_0/0.28)]"><span className="tabular-nums">{c.count} roti, {rupiah(c.total)}</span><b className="font-semibold">Lanjut pesan</b></button></div>;
}
function Sheet({ data }: { data: StoreData }) {
  const c = useCart(), ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (c.sheet && !d.open) d.showModal(); if (!c.sheet && d.open) d.close(); }, [c.sheet]);
  return <dialog ref={ref} onClose={c.closeSheet} onClick={(e) => e.target === ref.current && c.closeSheet()} className="s-lembar"><div className="@container"><div className="flex justify-end p-3 pb-0"><button type="button" aria-label="Tutup" onClick={c.closeSheet} className="grid size-11 place-items-center rounded-(--rs) bg-(--soft)"><X size={21} /></button></div>{c.sheet && <OrderForm data={data} onDone={c.closeSheet} />}</div></dialog>;
}

const Head = ({ p, className }: { p: P; className?: string }) => (p.title || p.text ? <div className={cx("s-kepala mb-8 @3xl:mb-10", className)}>{p.title && <h2 className="s-judul s-h2">{p.title}</h2>}{p.text && <p className="s-teks mt-3">{p.text}</p>}</div> : null);
const COLS: Record<string, string> = { "2": "@2xl:grid-cols-2", "3": "@2xl:grid-cols-2 @4xl:grid-cols-3", "4": "@xl:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4" };

function Add({ id, max, name }: { id: string; max: number; name: string }) {
  const c = useCart(), n = c.lines.find((l) => l.key === id)?.qty ?? 0;
  return n ? <span className="flex items-center gap-0.5"><button type="button" className="s-step" aria-label={`Kurangi ${name}`} onClick={() => c.set(id, n - 1)}><Minus size={17} /></button><b className="w-8 text-center font-semibold tabular-nums">{n}</b><button type="button" className="s-step" aria-label={`Tambah ${name}`} disabled={n >= max} onClick={() => c.set(id, n + 1)}><Plus size={17} /></button></span> : <button type="button" className="s-tambah" onClick={() => c.set(id, 1)} aria-label={`Pesan ${name}`}>Pesan</button>;
}
function Go({ p, data }: { p: P; data: StoreData }) {
  const c = useCart();
  if (!p.button) return null;
  if (p.target === "wa" && data.shop.phone) return <a className="s-btn" href={c.live ? waLink(data.shop.phone, `Halo ${data.shop.name}, saya ingin bertanya.`) : undefined} target="_blank" rel="noopener"><MessageCircle size={20} />{p.button}</a>;
  return <button type="button" className="s-btn" onClick={() => { const k = p.target === "katalog" && document.getElementById("katalog"); if (k) k.scrollIntoView({ behavior: "smooth" }); else c.openOrder(); }}>{p.button}</button>;
}

function Sect({ b, data, first }: { b: Block; data: StoreData; first: boolean }) {
  const id = b.type === "pesan" || b.type === "katalog" ? b.type : undefined;
  return <section id={id} data-bg={b.look.bg} data-rata={b.look.align} data-jarak={b.look.space} className={cx("s-bagian scroll-mt-24", SPACE[b.look.space])}><div className="s-wadah"><Body b={b} data={data} first={first} /></div></section>;
}

function Body({ b, data, first }: { b: Block; data: StoreData; first: boolean }) {
  const p = b.props as P, H = first ? "h1" : "h2";
  switch (b.type) {
    case "sampul": case "cerita": {
      const right = p.side !== "kiri", r = p.ratio as number, src = imageSrc(p.image);
      return (
        <div className={cx("grid items-center gap-8 @3xl:gap-14", src && "@3xl:grid-cols-(--bagi)")} style={{ "--bagi": right ? `minmax(0,${r}fr) minmax(0,${100 - r}fr)` : `minmax(0,${100 - r}fr) minmax(0,${r}fr)` } as CSSProperties}>
          <div className={cx("s-kepala", !right && "@3xl:order-2")}>
            {p.eyebrow && <p className="mb-3 text-[1.1rem] font-semibold text-(--acc)">{p.eyebrow}</p>}
            {p.title && <H className={cx("s-judul", b.type === "sampul" ? "s-h1" : "s-h2")}>{p.title}</H>}
            {p.text && <p className="s-teks mt-4">{p.text}</p>}
            {p.button && <div className="mt-7"><Go p={p} data={data} /></div>}
          </div>
          {src && <Pic src={src} big alt="" className={cx("aspect-[5/4] w-full rounded-(--r)", !right && "@3xl:order-1")} />}
        </div>);
    }
    case "pengumuman": return <p className="text-center text-[1.08rem] font-semibold">{p.text}</p>;
    case "teks": return <Head p={p} className="!mb-0" />;
    case "keunggulan": return <><Head p={p} /><ul className={cx("grid gap-x-8 gap-y-7", COLS[p.columns])}>{p.items.map((i: P, n: number) => <li key={n} className="border-t-[3px] border-(--acc) pt-4"><h3 className="s-judul text-[1.45rem]">{i.title}</h3><p className="mt-1.5 text-(--mut)">{i.text}</p></li>)}</ul></>;
    case "angka": return <ul className="flex flex-wrap justify-center gap-x-14 gap-y-8 text-center">{p.items.map((i: P, n: number) => <li key={n} className="min-w-36"><p className="s-judul text-[clamp(2.4rem,1.7rem+3.4cqi,4rem)] tabular-nums">{i.value}</p><p className="mt-1 text-(--mut)">{i.label}</p></li>)}</ul>;
    case "langkah": return <><Head p={p} /><ol className="grid gap-x-8 gap-y-7 @2xl:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">{p.items.map((i: P, n: number) => <li key={n} className="flex gap-4 text-left"><span className="s-judul grid size-13 shrink-0 place-items-center rounded-(--rs) bg-(--acc) text-[1.5rem] text-(--accfg)">{n + 1}</span><div><h3 className="s-judul text-[1.35rem]">{i.title}</h3><p className="mt-1 text-(--mut)">{i.text}</p></div></li>)}</ol></>;
    case "galeri": return <><Head p={p} /><ul className={cx("grid grid-cols-2 gap-3 @3xl:gap-5", COLS[p.columns])}>{p.items.filter((i: P) => i.image).map((i: P, n: number) => <li key={n}><Pic src={imageSrc(i.image)} alt={i.caption} className="aspect-square rounded-(--r)" />{i.caption && <p className="mt-2 text-left">{i.caption}</p>}</li>)}</ul></>;
    case "ulasan": return <><Head p={p} /><ul className="grid gap-5 @3xl:grid-cols-[repeat(auto-fit,minmax(19rem,1fr))]">{p.items.map((i: P, n: number) => <li key={n} className="flex flex-col justify-between gap-5 rounded-(--r) bg-(--card) p-6 text-left text-(--cardfg) @3xl:p-7"><p className="s-judul text-[1.35rem] !leading-snug">{i.quote}</p><p className="font-semibold">{i.name}</p></li>)}</ul></>;
    case "katalog": return <Katalog p={p} data={data} />;
    case "vitrine": {
      const l = data.products.filter((x) => x.stock > 0);
      return <><Head p={p} />{l.length ? <ul className="grid grid-cols-2 gap-y-8 @2xl:grid-cols-[repeat(auto-fill,minmax(12.5rem,1fr))]">{l.map((x) => <li key={x.id} className="flex flex-col text-center text-(--fg)"><div className="s-rak px-2">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={x.image} alt="" loading="lazy" className={cx("mx-auto h-34", x.image.startsWith("/roti/") ? "object-contain" : "mb-2 w-[88%] rounded-(--rs) object-cover")} /></div><h3 className="mt-3 px-2 leading-snug font-semibold">{x.name}</h3><p className="mb-2.5 tabular-nums">{rupiah(x.price)}, sisa {x.stock}</p><div className="mt-auto flex justify-center"><Add id={x.id} max={200} name={x.name} /></div></li>)}</ul> : <p className="text-(--mut)">Etalase sedang kosong. Pesan dulu supaya kami panggangkan.</p>}</>;
    }
    case "jadwal": return <><Head p={p} />{data.outOfOven.length ? <ul className="grid gap-x-10 @3xl:grid-cols-2">{data.outOfOven.map((x, n) => <li key={n} className="flex items-center gap-4 border-b border-(--garis) py-3 text-left"><span className="s-judul w-20 shrink-0 text-[1.6rem] tabular-nums">{clock(x.at)}</span><Pic src={x.image} className="size-14 rounded-(--rs)" /><span className="min-w-0 flex-1 leading-snug"><b className="block font-semibold">{x.name}</b><span className="text-(--mut)">{x.state === "selesai" ? "Sudah keluar" : x.state === "panggang" ? "Sedang di dalam oven" : `${x.qty} buah disiapkan`}</span></span></li>)}</ul> : <p className="text-(--mut)">Belum ada jadwal panggang untuk hari ini.</p>}</>;
    case "sisa": return <><Head p={p} />{data.surplus.length ? <ul className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">{data.surplus.map((x) => <li key={x.lotId} className="flex items-center gap-4 rounded-(--r) bg-(--card) p-4 text-left text-(--cardfg)"><Pic src={x.image} className="size-24 shrink-0 rounded-(--rs)" /><div className="min-w-0 flex-1 leading-snug"><h3 className="font-semibold">{x.name}</h3><p className="tabular-nums"><b className="s-judul text-[1.35rem]">{rupiah(x.price)}</b> <s className="opacity-70">{rupiah(x.was)}</s></p><p className="mb-2 opacity-80" suppressHydrationWarning>Sisa {x.qty}, sampai {clock(x.until)}</p><Add id={x.lotId} max={x.qty} name={`${x.name} hemat`} /></div></li>)}</ul> : <p className="text-(--mut)">Hari ini belum ada roti yang perlu diselamatkan. Cek lagi menjelang toko tutup.</p>}</>;
    case "pesan": return <><Head p={p} /><div className="text-left"><OrderForm data={data} /></div></>;
    case "ajakan": return <><Head p={p} className="!mb-6" /><div className="s-aksi"><Go p={p} data={data} /></div></>;
    case "faq": return <div className="grid gap-x-12 @4xl:grid-cols-[1fr_1.7fr]"><Head p={p} /><div className="text-left">{p.items.map((i: P, n: number) => <details key={n} open={n === 0} className="s-tanya border-b border-(--garis)"><summary className="flex min-h-15 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[1.12rem] font-semibold">{i.q}<Plus size={21} className="shrink-0 transition-transform" /></summary><p className="max-w-[64ch] pb-5 whitespace-pre-line text-(--mut)">{i.a}</p></details>)}</div></div>;
    case "kontak": return <Kontak p={p} data={data} />;
  }
}

function Katalog({ p, data }: { p: P; data: StoreData }) {
  const base = data.products.filter((x) => !p.category || x.category.toLowerCase() === String(p.category).trim().toLowerCase());
  const cats = [...new Set(base.map((x) => x.category))], [cat, setCat] = useState("");
  const list = base.filter((x) => !cat || x.category === cat);
  return (
    <>
      <Head p={p} />
      {cats.length > 1 && <div className="s-aksi gulir-x mb-6 flex gap-2">{["", ...cats].map((c) => <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className="min-h-11 shrink-0 rounded-(--rs) border-[1.5px] border-(--garis) px-4 font-semibold aria-pressed:border-(--acc) aria-pressed:bg-(--acc) aria-pressed:text-(--accfg)">{c || "Semua"}</button>)}</div>}
      <ul className={cx("grid gap-x-5 gap-y-8", COLS[p.columns])}>{list.map((x) => <li key={x.id} className="flex gap-4 text-left @2xl:flex-col @2xl:gap-0"><Pic src={x.image} alt={x.name} className="size-28 shrink-0 rounded-(--r) @2xl:aspect-[4/3] @2xl:h-auto @2xl:w-full" /><div className="flex min-w-0 flex-1 flex-col @2xl:pt-4"><h3 className="s-judul text-[1.3rem]">{x.name}</h3>{x.description && <p className="mt-1 leading-snug text-(--mut)">{x.description}</p>}{x.leadHours > 0 && <p className="mt-1 text-(--mut)">Pesan {duration(x.leadHours * 60)} sebelumnya</p>}<div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">{p.prices ? <b className="text-[1.15rem] font-semibold tabular-nums">{rupiah(x.price)}</b> : <span />}<Add id={x.id} max={200} name={x.name} /></div></div></li>)}</ul>
      {!list.length && <p className="text-(--mut)">Belum ada produk untuk ditampilkan.</p>}
    </>
  );
}
function Kontak({ p, data }: { p: P; data: StoreData }) {
  const { shop } = data, m = useMounted(), now = Date.now(), d = m ? weekday(now) : -1;
  const open = m && !shop.closedDays.includes(d) && now >= atClock(now, shop.storeOpen) && now <= atClock(now, shop.storeClose);
  const hr = `${shop.storeOpen.replace(":", ".")} sampai ${shop.storeClose.replace(":", ".")}`, place = [shop.address, shop.city].filter(Boolean).join(", ");
  const row = "flex items-center gap-3 py-2.5 font-semibold underline-offset-4 hover:underline";
  return (
    <div className="grid gap-9 text-left @3xl:grid-cols-2 @3xl:gap-14">
      <div>{p.title && <h2 className="s-judul s-h2">{p.title}</h2>}{p.text && <p className="s-teks mt-3">{p.text}</p>}
        <div className="mt-5">{place && <a className={row} target="_blank" rel="noopener" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${shop.name} ${place}`)}`}><MapPin size={22} className="shrink-0" />{place}</a>}{shop.phone && <a className={row} target="_blank" rel="noopener" href={waLink(shop.phone, `Halo ${shop.name}`)}><MessageCircle size={22} />{shop.phone}</a>}{shop.instagram && <a className={row} target="_blank" rel="noopener" href={`https://www.instagram.com/${encodeURIComponent(shop.instagram)}`}><AtSign size={22} />{shop.instagram}</a>}</div>
      </div>
      <div className="rounded-(--r) bg-(--card) p-6 text-(--cardfg)">
        <p className="s-judul mb-3 text-[1.45rem]" suppressHydrationWarning>{!m ? "Jam buka" : open ? `Buka sampai ${shop.storeClose.replace(":", ".")}` : "Sedang tutup"}</p>
        <ul>{[1, 2, 3, 4, 5, 6, 0].map((x) => <li key={x} className={cx("flex justify-between gap-4 border-b border-(--line) py-2 last:border-0", x === d && "font-bold")}><span>{dayName(x)}</span><span className="tabular-nums">{shop.closedDays.includes(x) ? "Libur" : hr}</span></li>)}</ul>
      </div>
    </div>
  );
}
