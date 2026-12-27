"use client";
import { Globe, Mail, MapPin, MessageCircle, Minus, Phone, Plus, Timer, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { imageSrc } from "@/lib/core/art";
import { priceTag } from "@/lib/core/cart";
import { cx, rupiah, waLink } from "@/lib/core/format";
import { dot, openLabel } from "@/lib/core/hours";
import { readTarget, safeUrl, type Block, type SiteDoc } from "@/lib/core/site";
import { SOCIALS } from "@/lib/core/social";
import { clock, dayName, duration, longDate, ms, relDay, weekday, whenIn } from "@/lib/core/time";
import type { StoreData, StoreInfo, StoreProduct } from "@/lib/server/store";
import { useMounted, useNow } from "@/components/ui";
import { CartProvider, MAX_QTY, useCart } from "./cart";
import { OrderForm, Pic } from "./OrderForm";
import { EditCtx, Teks, type Edit } from "./Teks";
import { themeVars } from "./theme";
import "./site.css";

type P = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const SPACE = { rapat: "py-5 @3xl:py-7", sedang: "py-12 @3xl:py-18", lega: "py-14 @3xl:py-24" };
export type SiteProps = { doc: SiteDoc; data: StoreData; pageId: string; live?: boolean; wrap?: (b: Block, node: ReactNode, i: number) => ReactNode; edit?: Edit };
const Doc = createContext<SiteDoc | null>(null);
const placeOf = (s: StoreInfo) => [s.address, s.address.toLowerCase().includes(s.city.toLowerCase()) ? "" : s.city].filter(Boolean).join(", ");
const mapsOf = (s: StoreInfo) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name} ${placeOf(s)}`)}`;

export function Site(p: SiteProps) {
  return <Doc.Provider value={p.doc}><CartProvider data={p.data} live={!!p.live}><Frame {...p} /></CartProvider></Doc.Provider>;
}

function Frame({ doc, data, pageId, live, wrap, edit }: SiteProps) {
  const page = doc.pages.find((x) => x.id === pageId) ?? doc.pages[0], { shop } = data, cart = useCart(), m = useMounted();
  const href = (slug: string) => `/toko/${shop.slug}${slug ? `/${slug}` : ""}`;
  const nav = (cls: string) => doc.pages.map((x) => live ? <Link key={x.id} href={href(x.slug)} aria-current={x.id === page.id ? "page" : undefined} className={cls}>{x.title}</Link> : <span key={x.id} data-hal={x.id} aria-current={x.id === page.id ? "page" : undefined} className={cls}>{x.title}</span>);
  const link = "flex min-h-11 shrink-0 items-center rounded-(--rs) px-3.5 font-semibold aria-[current]:bg-(--soft)";
  const place = placeOf(shop), first = page.blocks.findIndex((x) => x.type !== "pengumuman");
  return (
    <div className="situs @container bg-(--bg) text-(--ink)" style={themeVars(doc)}>
      <header data-toko className={cx("z-30 bg-(--bg)", live && "sticky top-0")}>
        <div className="s-wadah flex min-h-[4.6rem] items-center gap-4 py-2">
          <p className="s-judul line-clamp-2 min-w-0 flex-1 text-[clamp(1.3rem,1.05rem+1.4cqi,1.8rem)]">{live ? <Link href={href("")}>{shop.name}</Link> : shop.name}</p>
          {doc.pages.length > 1 && <nav className="hidden min-w-0 items-center gap-1 overflow-x-auto @3xl:flex">{nav(link)}</nav>}
          <button type="button" onClick={cart.openOrder} className="s-btn shrink-0 !px-5">Pesan{cart.count > 0 && <span className="tabular-nums">({cart.count})</span>}</button>
        </div>
        {doc.pages.length > 1 && <nav className="s-wadah gulir-x flex gap-1 pb-2 @3xl:hidden">{nav(link)}</nav>}
        <div className="s-kanopi pointer-events-none" aria-hidden="true" />
      </header>
      <main>
        {page.blocks.map((b, i) => { const node = <Sect key={b.id} b={b} data={data} first={i === first} />; return <EditCtx.Provider key={b.id} value={edit ? { ...edit, block: b.id } : null}>{wrap ? wrap(b, node, i) : node}</EditCtx.Provider>; })}
        {!page.blocks.length && <p className="px-5 py-24 text-center text-(--mutedink)">Halaman ini masih kosong.</p>}
      </main>
      <footer data-toko className={cx("bg-(--dark) text-white", live && cart.count > 0 && "pb-20")}>
        <div className="s-wadah grid gap-8 py-10 @2xl:grid-cols-[1fr_auto] @2xl:items-end">
          <div className="min-w-0"><p className="s-judul text-2xl">{shop.name}</p>{place && <a href={live ? mapsOf(shop) : undefined} target="_blank" rel="noopener" className="mt-1.5 block py-0.5 underline-offset-4 hover:underline">{place}</a>}{shop.phone && <a href={live ? waLink(shop.phone, `Halo ${shop.name}`) : undefined} target="_blank" rel="noopener" className="block py-0.5 underline-offset-4 hover:underline">WhatsApp {shop.phone}</a>}<p className="py-0.5" suppressHydrationWarning>{m ? openLabel(shop.hours, Date.now()).text : ""}</p></div>
          {live ? <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">Dibuat dengan Miette</Link> : <span className="underline underline-offset-4">Dibuat dengan Miette</span>}
        </div>
      </footer>
      {live && <><Bar /><Sheet data={data} /><Segar data={data} /></>}
    </div>
  );
}

/** Harga dan stok dimuat ulang berkala, dan tepat saat sebuah harga hemat berakhir. */
function Segar({ data }: { data: StoreData }) {
  const r = useRouter();
  useEffect(() => {
    const go = () => document.visibilityState === "visible" && r.refresh();
    const t = setInterval(go, 40_000);
    const next = Math.min(...data.products.flatMap((p) => p.cheap.map((l) => ms(l.until))).filter((x) => x > Date.now()), Infinity);
    const s = next - Date.now() < 86_400_000 ? setTimeout(go, next - Date.now() + 1200) : undefined;
    document.addEventListener("visibilitychange", go);
    return () => { clearInterval(t); clearTimeout(s); document.removeEventListener("visibilitychange", go); };
  }, [r, data]);
  return null;
}

/** Batang keranjang muncul begitu ada roti yang dipilih dan formulir belum terlihat. */
function Bar() {
  const c = useCart();
  const [seen, setSeen] = useState(false);
  useEffect(() => { const el = document.getElementById("pesan"); if (!el || !("IntersectionObserver" in window)) return; const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.05 }); o.observe(el); return () => o.disconnect(); }, []);
  if (!c.count || seen || c.sheet) return null;
  return <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 p-3" style={{ paddingBottom: "max(.75rem, env(safe-area-inset-bottom))" }}><button type="button" onClick={c.openOrder} className="pointer-events-auto mx-auto flex min-h-15 w-full max-w-xl items-center justify-between gap-4 rounded-(--r) bg-(--dark) px-6 text-white shadow-[0_12px_34px_rgb(0_0_0/0.28)]"><span className="tabular-nums">{c.count} roti, {rupiah(c.total)}</span><b className="font-semibold">Lanjut pesan</b></button></div>;
}
function Sheet({ data }: { data: StoreData }) {
  const c = useCart(), ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (c.sheet && !d.open) d.showModal(); if (!c.sheet && d.open) d.close(); }, [c.sheet]);
  return <dialog ref={ref} onClose={c.closeSheet} onClick={(e) => e.target === ref.current && c.closeSheet()} className="s-lembar"><div className="@container"><div className="flex items-center justify-between gap-3 px-5 pt-3 @2xl:px-8"><p className="s-judul text-[1.45rem]">Pesanan</p><button type="button" aria-label="Tutup" onClick={c.closeSheet} className="grid size-11 place-items-center rounded-(--rs) bg-(--soft)"><X size={21} /></button></div>{c.sheet && <OrderForm data={data} onDone={c.closeSheet} />}</div></dialog>;
}

function Head({ p, className }: { p: P; className?: string }) {
  const edit = useContext(EditCtx);
  if (!edit && !p.title && !p.text) return null;
  return <div className={cx("s-kepala mb-8 @3xl:mb-10", className)}><Teks k="title" v={p.title} as="h2" className="s-judul s-h2" ph="Judul" max={120} /><Teks k="text" v={p.text} as="p" className="s-teks mt-3" ph="Keterangan" max={900} lines /></div>;
}
const COLS: Record<string, string> = { "2": "@2xl:grid-cols-2", "3": "@2xl:grid-cols-2 @4xl:grid-cols-3", "4": "@xl:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4" };

function Add({ x, label = "Pesan" }: { x: StoreProduct; label?: string }) {
  const c = useCart(), edit = useContext(EditCtx), n = c.qty(x.id);
  if (edit) return <span className="s-tambah inline-flex items-center"><Teks k="button" v={label} ph="Tombol" max={30} /></span>;
  return n ? <span className="flex items-center gap-0.5"><button type="button" className="s-step" aria-label={`Kurangi ${x.name}`} onClick={() => c.set(x.id, n - 1)}><Minus size={17} /></button><b className="w-9 text-center font-semibold tabular-nums">{n}</b><button type="button" className="s-step" aria-label={`Tambah ${x.name}`} disabled={n >= MAX_QTY} onClick={() => c.set(x.id, n + 1)}><Plus size={17} /></button></span> : <button type="button" className="s-tambah" onClick={() => c.set(x.id, 1)} aria-label={`${label || "Pesan"} ${x.name}`}>{label || "Pesan"}</button>;
}

/** Sisa waktu harga hemat, dihitung mundur. */
export function Hitung({ until }: { until: number }) {
  const now = useNow(1000), left = now ? Math.max(0, until - now) : 0, s = Math.floor(left / 1000), z = (n: number) => String(n).padStart(2, "0");
  if (!now) return <span className="inline-flex items-center gap-1.5">sampai {clock(until)}</span>;
  return <span className="inline-flex items-center gap-1.5 tabular-nums" title={`Sampai ${whenIn(until, now)}`}><Timer size={17} className="shrink-0" />{s >= 86400 ? `sampai ${whenIn(until, now)}` : `${z(Math.floor(s / 3600))}.${z(Math.floor(s / 60) % 60)}.${z(s % 60)}`}</span>;
}
/** Harga yang sama dipakai di semua daftar roti. */
function Harga({ x, big }: { x: StoreProduct; big?: boolean }) {
  const now = useNow(20_000), t = priceTag(x, now || 0), size = big ? "text-[1.2rem]" : "text-[1.08rem]";
  if (!t.cheap) return <span className={cx("block font-semibold tabular-nums", size)}>{rupiah(x.price)}</span>;
  return (
    <span className="block leading-snug tabular-nums">
      {t.only ? <><b className={cx("font-bold", size)}>{rupiah(t.cheap.price)}</b> <s className="opacity-75">{rupiah(x.price)}</s></> : <><b className={cx("font-semibold", size)}>{rupiah(x.price)}</b><span className="block">{t.cheap.qty} lagi hemat <b className="font-bold">{rupiah(t.cheap.price)}</b></span></>}
      <span className="mt-0.5 block text-(--mut)"><Hitung until={t.cheap.until} /></span>
    </span>
  );
}

function useTarget(v: unknown, shop: StoreInfo, live: boolean): { href?: string; out?: boolean; order?: boolean; none?: boolean } {
  const doc = useContext(Doc)!, t = readTarget(v);
  if (t.kind === "wa") return shop.phone ? { href: live ? waLink(shop.phone, `Halo ${shop.name}, saya ingin bertanya.`) : undefined, out: true } : { none: true };
  if (t.kind === "hal") { const p = doc.pages.find((x) => x.id === t.id) ?? doc.pages[0]; return { href: `/toko/${shop.slug}${p.slug ? `/${p.slug}` : ""}` }; }
  if (t.kind === "url") { const u = safeUrl(t.url); return u ? { href: u, out: !u.startsWith("/") } : { none: true }; }
  return { order: true };
}
function Go({ p, data, cls = "s-btn" }: { p: P; data: StoreData; cls?: string }) {
  const c = useCart(), edit = useContext(EditCtx), t = useTarget(p.target, data.shop, c.live);
  if (edit) return <span className={cls}><Teks k="button" v={p.button} ph="Tombol" max={30} /></span>;
  if (!p.button || (t.none && c.live)) return null;
  if (t.order) return <button type="button" className={cls} onClick={c.openOrder}>{p.button}</button>;
  return t.out ? <a className={cls} href={c.live ? t.href : undefined} target="_blank" rel="noopener">{readTarget(p.target).kind === "wa" && <MessageCircle size={20} />}{p.button}</a> : <Link className={cls} href={t.href ?? "#"}>{p.button}</Link>;
}

function Sect({ b, data, first }: { b: Block; data: StoreData; first: boolean }) {
  const id = b.type === "pesan" || b.type === "katalog" ? b.type : undefined;
  return <section id={id} data-bg={b.look.bg} data-rata={b.look.align} data-jarak={b.look.space} className={cx("s-bagian scroll-mt-28", SPACE[b.look.space])}><div className="s-wadah"><Body b={b} data={data} first={first} /></div></section>;
}

function Body({ b, data, first }: { b: Block; data: StoreData; first: boolean }) {
  const p = b.props as P, H = first ? "h1" : "h2", edit = useContext(EditCtx);
  const empty = () => <Teks k="empty" v={p.empty} as="p" className="text-(--mut)" ph="Tulisan saat kosong" max={140} />;
  switch (b.type) {
    case "sampul": case "cerita": {
      const right = p.side !== "kiri", r = p.ratio as number, src = imageSrc(p.image);
      return (
        <div className={cx("grid items-center gap-8 @3xl:gap-14", src && "@3xl:grid-cols-(--bagi)")} style={{ "--bagi": right ? `minmax(0,${r}fr) minmax(0,${100 - r}fr)` : `minmax(0,${100 - r}fr) minmax(0,${r}fr)` } as CSSProperties}>
          <div className={cx("s-kepala min-w-0", !right && "@3xl:order-2")}>
            {b.type === "sampul" && <Teks k="eyebrow" v={p.eyebrow} as="p" className="mb-3 text-[1.1rem] font-semibold text-(--acc)" ph="Tulisan kecil di atas judul" max={60} />}
            <Teks k="title" v={p.title} as={H} className={cx("s-judul", b.type === "sampul" ? "s-h1" : "s-h2")} ph="Judul" max={120} />
            <Teks k="text" v={p.text} as="p" className="s-teks mt-4" ph="Keterangan" max={900} lines />
            {b.type === "sampul" && <div className="mt-7"><Go p={p} data={data} /></div>}
          </div>
          {src && <Pic src={src} big alt="" className={cx("aspect-[5/4] w-full rounded-(--r)", !right && "@3xl:order-1")} />}
        </div>);
    }
    case "pengumuman": return <Teks k="text" v={p.text} as="p" className="text-center text-[1.08rem] font-semibold" ph="Isi pengumuman" max={140} />;
    case "teks": return <Head p={p} className="!mb-0" />;
    case "angka": return <ul className="flex flex-wrap justify-center gap-x-14 gap-y-8 text-center">{p.items.map((i: P, n: number) => <li key={n} className="min-w-32"><Teks k={`items.${n}.value`} v={i.value} as="p" className="s-judul text-[clamp(2.4rem,1.7rem+3.4cqi,4rem)] tabular-nums" ph="0" max={14} /><Teks k={`items.${n}.label`} v={i.label} as="p" className="mt-1 text-(--mut)" ph="Keterangan" max={60} /></li>)}</ul>;
    case "langkah": return <><Head p={p} /><ol className="grid gap-x-8 gap-y-7 @2xl:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">{p.items.map((i: P, n: number) => <li key={n} className="flex gap-4 text-left"><span className="s-judul grid size-13 shrink-0 place-items-center rounded-(--rs) bg-(--acc) text-[1.5rem] text-(--accfg)">{n + 1}</span><div className="min-w-0 flex-1"><Teks k={`items.${n}.title`} v={i.title} as="h3" className="s-judul text-[1.35rem]" ph="Judul langkah" max={60} /><Teks k={`items.${n}.text`} v={i.text} as="p" className="mt-1 text-(--mut)" ph="Penjelasan" lines /></div></li>)}</ol></>;
    case "galeri": return <><Head p={p} /><ul className={cx("grid grid-cols-2 gap-3 @3xl:gap-5", COLS[p.columns])}>{p.items.map((i: P, n: number) => i.image && <li key={n} className="min-w-0"><Pic src={imageSrc(i.image)} alt={i.caption} className="aspect-square rounded-(--r)" /><Teks k={`items.${n}.caption`} v={i.caption} as="p" className="mt-2 text-left" ph="Keterangan foto" max={80} /></li>)}</ul></>;
    case "ulasan": return <><Head p={p} /><ul className="grid gap-5 @3xl:grid-cols-[repeat(auto-fit,minmax(19rem,1fr))]">{p.items.map((i: P, n: number) => <li key={n} className="flex min-w-0 flex-col justify-between gap-5 rounded-(--r) bg-(--card) p-6 text-left text-(--cardfg) @3xl:p-7"><Teks k={`items.${n}.quote`} v={i.quote} as="p" className="s-judul text-[1.35rem] !leading-snug" ph="Isi ulasan" max={260} lines /><Teks k={`items.${n}.name`} v={i.name} as="p" className="font-semibold" ph="Nama" max={50} /></li>)}</ul></>;
    case "katalog": return <Katalog p={p} data={data} />;
    case "vitrine": {
      const l = data.products.map((x) => ({ x, n: x.stock + x.cheap.reduce((a, c) => a + c.qty, 0) })).filter((i) => i.n > 0);
      return <><Head p={p} />{l.length ? <ul className="grid grid-cols-2 gap-y-9 @2xl:grid-cols-[repeat(auto-fill,minmax(12.5rem,1fr))]">{l.map(({ x, n }) => <li key={x.id} className="flex min-w-0 flex-col text-center text-(--fg)"><div className="s-rak px-2">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={x.image} alt="" width={200} height={136} loading="lazy" decoding="async" className={cx("mx-auto h-34 w-auto max-w-full", x.image.startsWith("/roti/") ? "object-contain" : "mb-2 w-[88%] rounded-(--rs) object-cover")} /></div><h3 className="mt-3 px-2 leading-snug font-semibold">{x.name}</h3><p className="px-2 text-(--mut)">Sisa {n}</p><div className="mt-1 mb-3 px-2"><Harga x={x} /></div><div className="mt-auto flex justify-center"><Auto><Add x={x} /></Auto></div></li>)}</ul> : empty()}{edit && l.length > 0 && kosong()}</>;
    }
    case "jadwal": return <><Head p={p} />{data.outOfOven.length ? <><p className="s-judul mb-3 text-left text-[1.35rem]" suppressHydrationWarning>{relDay(data.outOfOven[0].at)}, {longDate(data.outOfOven[0].at)}</p><ul className="grid gap-x-10 @3xl:grid-cols-2">{data.outOfOven.map((x, n) => <li key={n} className="flex items-center gap-4 border-b border-(--garis) py-3 text-left"><span className="s-judul w-20 shrink-0 text-[1.6rem] tabular-nums">{clock(x.at)}</span><Pic src={x.image} className="size-14 shrink-0 rounded-(--rs)" /><span className="min-w-0 flex-1 leading-snug"><b className="block font-semibold">{x.name}</b><span className="text-(--mut)">{x.state === "selesai" ? "Sudah ada di toko" : x.state === "panggang" ? "Sedang dipanggang" : x.state === "aduk" ? "Sedang disiapkan" : "Sudah dijadwalkan"}</span></span></li>)}</ul></> : empty()}{edit && data.outOfOven.length > 0 && kosong()}</>;
    case "sisa": {
      const now = Date.now(), l = data.products.flatMap((x) => { const t = priceTag(x, now); return t.cheap ? [{ x, t: t.cheap }] : []; });
      return <><Head p={p} />{l.length ? <ul className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">{l.map(({ x, t }) => <li key={x.id} className="flex items-center gap-4 rounded-(--r) bg-(--card) p-4 text-left text-(--cardfg)"><Pic src={x.image} className="size-24 shrink-0 self-start rounded-(--rs)" /><div className="min-w-0 flex-1 leading-snug"><h3 className="font-semibold">{x.name}</h3><p className="tabular-nums"><b className="s-judul text-[1.35rem]">{rupiah(t.price)}</b> <s className="opacity-75">{rupiah(x.price)}</s></p><p className="mb-2.5 flex flex-wrap gap-x-3 opacity-90"><span>Sisa {t.qty}</span><Hitung until={t.until} /></p><Auto><Add x={x} /></Auto></div></li>)}</ul> : empty()}{edit && l.length > 0 && kosong()}</>;
    }
    case "pesan": return <><Head p={p} /><div className="text-left"><OrderForm data={data} button={p.button} /></div></>;
    case "ajakan": return <><Head p={p} className="!mb-6" /><div className="s-aksi"><Go p={p} data={data} /></div></>;
    case "faq": return <div className="grid gap-x-12 @4xl:grid-cols-[1fr_1.7fr]"><Head p={p} /><div className="min-w-0 text-left">{p.items.map((i: P, n: number) => edit ? <div key={n} className="border-b border-(--garis) py-4"><Teks k={`items.${n}.q`} v={i.q} as="p" className="text-[1.12rem] font-semibold" ph="Pertanyaan" max={140} /><Teks k={`items.${n}.a`} v={i.a} as="p" className="mt-2 max-w-[64ch] text-(--mut)" ph="Jawaban" max={500} lines /></div> : (i.q || i.a) && <details key={n} open={n === 0} className="s-tanya border-b border-(--garis)"><summary className="flex min-h-15 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[1.12rem] font-semibold">{i.q}<Plus size={21} className="shrink-0 transition-transform" /></summary><p className="max-w-[64ch] pb-5 whitespace-pre-line text-(--mut)">{i.a}</p></details>)}</div></div>;
    case "kontak": return <Kontak p={p} data={data} />;
  }
  // Isian "tulisan saat kosong" hanya tampak saat daftarnya kosong, jadi editor menampilkannya terpisah.
  function kosong() { return <div className="mt-6 rounded-(--rs) border-2 border-dashed border-(--garis) p-3 text-left"><p className="mb-1 font-semibold">Tulisan ini tampil saat daftarnya kosong:</p>{empty()}</div>; }
}
/** Tombol di daftar otomatis tulisannya tetap, jadi tidak bisa diketik. */
const Auto = ({ children }: { children: ReactNode }) => <EditCtx.Provider value={null}>{children}</EditCtx.Provider>;

function Katalog({ p, data }: { p: P; data: StoreData }) {
  const cats = [...new Set(data.products.map((x) => x.category))], [cat, setCat] = useState("");
  const list = data.products.filter((x) => !cat || x.category === cat), order = readTarget(p.target).kind === "pesan";
  return (
    <>
      <Head p={p} />
      {cats.length > 1 && <div className="s-aksi gulir-x mb-6 flex gap-2">{["", ...cats].map((c) => <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className="min-h-11 shrink-0 rounded-(--rs) border-[1.5px] border-(--garis) px-4 font-semibold aria-pressed:border-(--acc) aria-pressed:bg-(--acc) aria-pressed:text-(--accfg)">{c || "Semua"}</button>)}</div>}
      <ul className={cx("grid gap-x-5 gap-y-8", COLS[p.columns])}>{list.map((x) => (
        <li key={x.id} className="flex min-w-0 gap-4 text-left @2xl:flex-col @2xl:gap-0">
          <Pic src={x.image} alt={x.name} className="size-28 shrink-0 rounded-(--r) @2xl:aspect-[4/3] @2xl:h-auto @2xl:w-full" />
          <div className="flex min-w-0 flex-1 flex-col @2xl:pt-4"><h3 className="s-judul text-[1.3rem]">{x.name}</h3>{x.description && <p className="mt-1 leading-snug text-(--mut)">{x.description}</p>}{x.leadHours > 0 && <p className="mt-1 text-(--mut)">Pesan {duration(x.leadHours * 60)} sebelumnya</p>}
            <div className="mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-2.5 pt-3"><Harga x={x} big />{order ? <Add x={x} label={p.button} /> : <Go p={p} data={data} cls="s-tambah inline-flex items-center gap-2" />}</div></div>
        </li>))}</ul>
      {!list.length && <p className="text-(--mut)">Belum ada menu untuk ditampilkan.</p>}
    </>
  );
}

export function Logo({ kind, size = 24 }: { kind: string; size?: number }) {
  const s = SOCIALS.find((x) => x.key === kind);
  if (s) return <svg viewBox="0 0 24 24" width={size} height={size} fill={s.color} aria-hidden="true"><path d={s.path} /></svg>;
  const I = kind === "lokasi" ? MapPin : kind === "telepon" ? Phone : kind === "email" ? Mail : Globe;
  return <I size={size} aria-hidden="true" />;
}
/** Tulisan dan tautan bawaan dari Pengaturan, dipakai saat isiannya dikosongkan. */
export function contactOf(i: P, shop: StoreInfo): { text: string; url: string } {
  const own = String(i.text ?? "").trim(), url = safeUrl(String(i.url ?? ""));
  const base = i.kind === "lokasi" ? { text: placeOf(shop), url: placeOf(shop) ? mapsOf(shop) : "" } : i.kind === "whatsapp" ? { text: shop.phone, url: shop.phone ? waLink(shop.phone, `Halo ${shop.name}`) : "" } : i.kind === "instagram" ? { text: shop.instagram && `@${shop.instagram}`, url: shop.instagram && `https://www.instagram.com/${encodeURIComponent(shop.instagram)}` } : { text: "", url: i.kind === "telepon" && own ? `tel:${own.replace(/[^\d+]/g, "")}` : i.kind === "email" && own.includes("@") ? `mailto:${own}` : "" };
  return { text: own || base.text || "", url: url || base.url || "" };
}
function Kontak({ p, data }: { p: P; data: StoreData }) {
  const { shop } = data, m = useMounted(), edit = useContext(EditCtx), c = useCart(), now = Date.now(), d = m ? weekday(now) : -1;
  return (
    <div className={cx("grid gap-9 text-left @3xl:gap-14", p.hours && "@3xl:grid-cols-2")}>
      <div className="min-w-0"><Teks k="title" v={p.title} as="h2" className="s-judul s-h2" ph="Judul" max={120} /><Teks k="text" v={p.text} as="p" className="s-teks mt-3" ph="Keterangan" max={900} lines />
        <ul className="mt-5 grid gap-1">{p.items.map((i: P, n: number) => {
          const x = contactOf(i, shop), icon = <span className="grid size-11 shrink-0 place-items-center rounded-(--rs) border border-(--line) bg-white text-(--brand)"><Logo kind={i.kind} /></span>, row = "flex min-h-13 items-center gap-3.5 py-1 font-semibold";
          if (edit) return <li key={n} className={row}>{icon}<Teks k={`items.${n}.text`} v={i.text} className="min-w-0 flex-1 break-words" ph={x.text || "Tulisan kontak"} max={120} /></li>;
          if (!x.text && !x.url) return null;
          const t = <span className="min-w-0 break-words underline-offset-4 group-hover:underline">{x.text || x.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</span>;
          return <li key={n}>{x.url ? <a className={cx(row, "group")} href={c.live ? x.url : undefined} target="_blank" rel="noopener">{icon}{t}</a> : <span className={row}>{icon}{t}</span>}</li>;
        })}</ul>
      </div>
      {p.hours && <div className="self-start rounded-(--r) bg-(--card) p-6 text-(--cardfg)">
        <p className="s-judul mb-3 text-[1.45rem]" suppressHydrationWarning>{m ? openLabel(shop.hours, now).text : "Jam buka"}</p>
        <ul>{[1, 2, 3, 4, 5, 6, 0].map((x) => { const h = shop.hours[x]; return <li key={x} className={cx("flex justify-between gap-4 border-b border-(--line) py-2 last:border-0", x === d && "font-bold")}><span>{dayName(x)}</span><span className="text-right tabular-nums">{h.off ? "Tutup" : `${dot(h.open)} sampai ${dot(h.close)}`}</span></li>; })}</ul>
      </div>}
    </div>
  );
}
