"use client";
import { LoaderCircle, MessageCircle, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useContext, useEffect, useMemo, useState } from "react";
import { priceTag } from "@/lib/core/cart";
import { srcSetOf } from "@/lib/core/art";
import { rupiah, waLink } from "@/lib/core/format";
import { hoursOn } from "@/lib/core/hours";
import { DAY, HOUR, MIN, atClock, clock, duration, relDay, startOfDay, whenIn } from "@/lib/core/time";
import { placeOrder } from "@/lib/actions/public";
import type { StoreData } from "@/lib/server/store";
import { useMounted, useNow } from "@/components/ui";
import { MAX_QTY, useCart } from "./cart";
import { EditCtx, Teks } from "./Teks";

const inp = "w-full min-h-12 rounded-(--rs) border-[1.5px] border-(--line) bg-white px-3.5 py-2.5 text-(--ink) placeholder:text-(--mutedink) focus:border-(--brand) focus:outline-none focus:ring-4 focus:ring-(--ring)";
const L = ({ t, children, full }: { t: string; children: React.ReactNode; full?: boolean }) => <label className={`block ${full ? "@2xl:col-span-2" : ""}`}><span className="mb-1.5 block font-semibold">{t}</span>{children}</label>;

/** Di HP, formulir yang panjang berganti menjadi kartu pendek. Kartunya harus tetap terlihat. */
const tampil = (el: HTMLElement | null) => el?.scrollIntoView({ block: "center" });

/** Jam ambil dibuat dari jam buka toko, jadi pilihan yang mustahil tidak pernah muncul. */
function slotsFor(shop: StoreData["shop"], now: number, lead: number) {
  const from = now + Math.max(25 * MIN, lead * HOUR);
  return Array.from({ length: 35 }, (_, i) => startOfDay(now) + i * DAY).filter((d) => !hoursOn(shop.hours, d).off).map((d) => {
    const h = hoursOn(shop.hours, d), a = atClock(d, h.open), b = atClock(d, h.close), t: number[] = [];
    for (let x = Math.ceil(a / (30 * MIN)) * 30 * MIN; x <= b; x += 30 * MIN) if (x > from) t.push(x);
    return { d, t };
  }).filter((x) => x.t.length).slice(0, 30);
}

export function OrderForm({ data, onDone, button }: { data: StoreData; onDone?: () => void; button?: string }) {
  const cart = useCart(), mounted = useMounted(), router = useRouter(), edit = useContext(EditCtx), { shop } = data;
  const now = useNow(60_000, 0) || Date.now(), tick = Math.floor(now / (5 * MIN));
  const slow = cart.lines.reduce<StoreData["products"][number] | null>((a, l) => (l.p.leadHours > (a?.leadHours ?? 0) ? l.p : a), null), lead = slow?.leadHours ?? 0;
  const days = useMemo(() => (mounted ? slotsFor(shop, now, lead) : []), [mounted, shop, tick, lead]); // eslint-disable-line react-hooks/exhaustive-deps
  const [day, setDay] = useState(0), [time, setTime] = useState(0);
  const [f, setF] = useState({ customer: "", phone: "", note: "", website: "" });
  const [busy, setBusy] = useState(false), [other, setOther] = useState(0), [err, setErr] = useState(""), [done, setDone] = useState<{ code: string; total: number; due: number } | null>(null);
  const cur = days.find((x) => x.d === day) ?? days[0], due = cur ? (cur.t.includes(time) ? time : cur.t[0]) : 0;
  const { setDue } = cart;
  useEffect(() => { setDue(due); }, [due, setDue]);
  const send = async () => {
    if (!cart.live || busy || !due) return;
    setBusy(true); setErr(""); setOther(0);
    try {
      const r = await placeOrder({ slug: shop.slug, ...f, dueAt: due, items: cart.lines.flatMap((l) => l.parts.map((x) => ({ productId: l.p.id, lotId: x.lotId, qty: x.qty, price: x.price }))) });
      // Bila harga atau stok berubah di tengah jalan, daftar dimuat ulang supaya angkanya sama dengan di toko.
      if (r.ok) { setDone({ ...r.data, due }); cart.clear(); } else { setErr(r.error); setOther(r.at ? days.flatMap((x) => x.t).find((x) => x >= r.at!) ?? 0 : 0); }
      router.refresh();
    } catch { setErr("Pesanan belum terkirim. Periksa koneksi internet, lalu coba lagi."); }
    setBusy(false);
  };
  if (done) return (
    <div ref={tampil} className="scroll-my-28 rounded-(--r) bg-(--card) p-6 text-(--ink) @2xl:p-9" role="status">
      <h3 className="s-judul text-[clamp(1.7rem,1.3rem+2cqi,2.5rem)]">Pesananmu sudah masuk</h3>
      <p className="mt-2 max-w-[52ch]">Kode <b className="font-bold">{done.code}</b>, total {rupiah(done.total)}. Diambil {whenIn(done.due)}. Harganya sudah dikunci, jadi tidak berubah lagi.</p>
      <div className="mt-5 flex flex-wrap gap-2.5"><Link href={`/toko/${shop.slug}/lacak/${done.code}`} className="s-btn">Lacak pesanan</Link>{shop.phone && <a className="s-btn s-btn-2" target="_blank" rel="noopener" href={waLink(shop.phone, `Halo ${shop.name}, saya ${f.customer}. Saya baru memesan lewat website dengan kode ${done.code}.`)}><MessageCircle size={20} />Kabari toko</a>}<button type="button" className="s-btn s-btn-2" onClick={() => { setDone(null); onDone?.(); }}>Selesai</button></div>
    </div>
  );
  const left = data.products.filter((p) => !cart.lines.some((l) => l.p.id === p.id));
  const label = button || "Kirim pesanan";
  return (
    <form className="grid grid-cols-[minmax(0,1fr)] gap-6 rounded-(--r) bg-(--card) p-5 text-(--ink) @2xl:p-8 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] @4xl:gap-10" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <div className="min-w-0">
        <p className="s-judul mb-3 text-[1.45rem]">Rotimu</p>
        {cart.lines.length ? <ul className="grid gap-3">{cart.lines.map(({ p, qty, parts, total }) => {
          const tag = priceTag(p, now), hemat = parts.filter((x) => x.lotId), rest = parts.find((x) => !x.lotId);
          return (
            <li key={p.id} className="border-b border-(--line) pb-3"><div className="flex items-center gap-3"><Pic src={p.image} className="size-14 shrink-0 rounded-(--rs)" /><span className="min-w-0 flex-1 leading-snug"><b className="block font-semibold">{p.name}</b><span className="tabular-nums">{rupiah(total)}</span></span>
              <span className="flex shrink-0 items-center"><button type="button" aria-label={`Kurangi ${p.name}`} onClick={() => cart.set(p.id, qty - 1)} className="s-step"><Minus size={17} /></button><span className="w-9 text-center font-semibold tabular-nums">{qty}</span><button type="button" aria-label={`Tambah ${p.name}`} disabled={qty >= MAX_QTY} onClick={() => cart.set(p.id, qty + 1)} className="s-step"><Plus size={17} /></button></span></div>
              {hemat.length > 0 ? <p className="mt-1.5 leading-snug tabular-nums">{hemat.map((x) => `${x.qty} hemat ${rupiah(x.price)}`).join(", ")}{rest && `, ${rest.qty} harga biasa ${rupiah(rest.price)}`}</p>
                : tag.cheap && <p className="mt-1.5 leading-snug text-(--mutedink)">{days[0]?.t[0] < +new Date(tag.cheap.until) ? `Harga hemat ${rupiah(tag.cheap.price)} berlaku kalau diambil sebelum ${whenIn(tag.cheap.until, now)}.` : `Harga hemat ${rupiah(tag.cheap.price)} hanya untuk beli langsung di toko, sampai ${whenIn(tag.cheap.until, now)}.`}</p>}
            </li>); })}</ul> : <p className="rounded-(--rs) border-2 border-dashed border-(--line) px-4 py-6 text-center text-(--mutedink)">Belum ada roti yang dipilih.</p>}
        {left.length > 0 && <select aria-label="Tambah roti" className={`${inp} mt-3 font-semibold`} value="" onChange={(e) => e.target.value && cart.set(e.target.value, 1)}><option value="">Tambah roti</option>{left.map((p) => { const t = priceTag(p, now); return <option key={p.id} value={p.id}>{p.name}, {rupiah(t.only && t.cheap ? t.cheap.price : p.price)}</option>; })}</select>}
        <p className="mt-5 flex items-baseline justify-between gap-3"><span className="font-semibold">Total</span><span className="s-judul text-[1.7rem] tabular-nums">{rupiah(cart.total)}</span></p>
        <p className="text-(--mutedink)">Dibayar langsung ke toko.</p>
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <L t="Nama"><input className={inp} value={f.customer} maxLength={60} autoComplete="name" required onChange={(e) => setF({ ...f, customer: e.target.value })} /></L>
        <L t="WhatsApp"><input className={inp} type="tel" value={f.phone} maxLength={20} autoComplete="tel" placeholder="08" required onChange={(e) => setF({ ...f, phone: e.target.value })} /></L>
        <L t="Hari ambil"><select className={inp} value={cur?.d ?? ""} onChange={(e) => setDay(Number(e.target.value))}>{days.map((x) => <option key={x.d} value={x.d}>{relDay(x.d, now)}</option>)}</select></L>
        <L t="Jam ambil"><select className={inp} value={due || ""} onChange={(e) => setTime(Number(e.target.value))}>{cur?.t.map((t) => <option key={t} value={t}>{clock(t)}</option>)}</select></L>
        {slow && <p className="leading-snug text-(--mutedink) @2xl:col-span-2">{slow.name} perlu dipesan {duration(lead * 60)} sebelumnya, jadi pilihan jamnya menyesuaikan.</p>}
        {mounted && !days.length && <p className="rounded-(--rs) bg-[#fff1cc] px-4 py-3 leading-snug text-[#5a3c00] @2xl:col-span-2">Toko sedang tidak membuka jadwal ambil. Hubungi toko lebih dulu.</p>}
        <L t="Catatan" full><textarea className={inp} rows={2} maxLength={400} value={f.note} placeholder="Tulisan di kue, alergi, atau permintaan lain" onChange={(e) => setF({ ...f, note: e.target.value })} /></L>
        <input className="absolute -left-[9999px]" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} />
        {err && <div role="alert" className="rounded-(--rs) bg-[#fde8ed] px-4 py-3 leading-snug font-medium text-[#8c1737] @2xl:col-span-2"><p>{err}</p>{other > 0 && <button type="button" className="s-btn mt-2.5" onClick={() => { setDay(startOfDay(other)); setTime(other); setErr(""); setOther(0); }}>Ambil {whenIn(other, now)}</button>}</div>}
        {edit ? <span className="s-btn w-full @2xl:col-span-2"><Teks k="button" v={button} ph="Tombol" max={30} /></span> : <button type="submit" disabled={busy || !cart.lines.length || !due} className="s-btn w-full @2xl:col-span-2">{busy && <LoaderCircle size={20} className="animate-spin" />}{cart.lines.length ? label : "Pilih roti dulu"}</button>}
      </div>
    </form>
  );
}

/** Gambar bawaan berlatar bening diberi alas warna. Foto toko memenuhi bingkai. */
export function Pic({ src, className = "", alt = "", big }: { src: string; className?: string; alt?: string; big?: boolean }) {
  const art = src.startsWith("/roti/");
  // eslint-disable-next-line @next/next/no-img-element
  return <span className={`block overflow-hidden ${art ? "bg-(--tile)" : ""} ${className}`}>{src && <img src={src} srcSet={srcSetOf(src)} sizes={big ? "(max-width: 700px) 90vw, 560px" : "(max-width: 700px) 45vw, 280px"} alt={alt} loading={big ? "eager" : "lazy"} fetchPriority={big ? "high" : undefined} decoding="async" className={`size-full ${art ? (big ? "object-contain p-[2%]" : "object-contain p-[4%]") : "object-cover"}`} />}</span>;
}
