"use client";
import { Bike, LoaderCircle, MessageCircle, Minus, Plus, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { rupiah, waLink } from "@/lib/core/format";
import { DAY, MIN, atClock, clock, ms, relDay, startOfDay, weekday, whenIn } from "@/lib/core/time";
import { placeOrder } from "@/lib/actions/public";
import type { StoreData } from "@/lib/server/store";
import { useMounted } from "@/components/ui";
import { useCart } from "./cart";

const inp = "w-full min-h-12 rounded-(--rs) border-[1.5px] border-(--line) bg-white px-3.5 py-2.5 text-(--ink) placeholder:text-(--mutedink) focus:border-(--brand) focus:outline-none focus:ring-4 focus:ring-(--ring)";
const L = ({ t, children, full }: { t: string; children: React.ReactNode; full?: boolean }) => <label className={`block ${full ? "@2xl:col-span-2" : ""}`}><span className="mb-1.5 block font-semibold">{t}</span>{children}</label>;

/** Di HP, formulir yang panjang berganti menjadi kartu pendek. Kartunya harus tetap terlihat. */
const tampil = (el: HTMLElement | null) => el?.scrollIntoView({ block: "center" });

/** Jam ambil dibuat dari jam buka toko, jadi pilihan yang mustahil tidak pernah muncul. */
function slotsFor(shop: StoreData["shop"], now: number) {
  return Array.from({ length: 35 }, (_, i) => startOfDay(now) + i * DAY).filter((d) => !shop.closedDays.includes(weekday(d))).map((d) => {
    const a = atClock(d, shop.storeOpen), b = atClock(d, shop.storeClose), t: number[] = [];
    for (let x = Math.ceil(a / (30 * MIN)) * 30 * MIN; x <= b; x += 30 * MIN) if (x > now + 25 * MIN) t.push(x);
    return { d, t };
  }).filter((x) => x.t.length).slice(0, 30);
}

export function OrderForm({ data, onDone }: { data: StoreData; onDone?: () => void }) {
  const cart = useCart(), mounted = useMounted(), { shop } = data;
  const [now] = useState(() => Date.now());
  const days = useMemo(() => (mounted ? slotsFor(shop, now) : []), [mounted, shop, now]);
  const [day, setDay] = useState(0), [time, setTime] = useState(0);
  const [f, setF] = useState({ customer: "", phone: "", method: "ambil" as "ambil" | "antar", address: "", note: "", website: "" });
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [done, setDone] = useState<{ code: string; total: number; due: number } | null>(null);
  const cur = days.find((x) => x.d === day) ?? days[0], due = cur ? (cur.t.includes(time) ? time : cur.t[0]) : 0;
  const total = cart.total + (f.method === "antar" ? shop.deliveryFee : 0);
  const until = cart.lines.reduce<number | null>((a, l) => (l.until ? Math.min(a ?? Infinity, ms(l.until)) : a), null);
  const send = async () => {
    if (!cart.live || busy) return;
    setBusy(true); setErr("");
    try {
      const r = await placeOrder({ slug: shop.slug, ...f, dueAt: due, items: cart.lines.map((l) => ({ productId: l.productId, lotId: l.lotId, qty: l.qty })) });
      if (r.ok) { setDone({ ...r.data, due }); cart.clear(); } else setErr(r.error);
    } catch { setErr("Pesanan belum terkirim. Periksa koneksi internet, lalu coba lagi."); }
    setBusy(false);
  };
  if (done) return (
    <div ref={tampil} className="scroll-my-28 rounded-(--r) bg-(--card) p-6 text-(--ink) @2xl:p-9" role="status">
      <h3 className="s-judul text-[clamp(1.7rem,1.3rem+2cqi,2.5rem)]">Pesananmu sudah masuk</h3>
      <p className="mt-2 max-w-[52ch]">Kode <b className="font-bold">{done.code}</b>, total {rupiah(done.total)}. {f.method === "antar" ? "Diantar" : "Diambil"} {whenIn(done.due)}. Simpan halaman pelacakan untuk melihat rotinya masuk oven sampai siap.</p>
      <div className="mt-5 flex flex-wrap gap-2.5"><Link href={`/toko/${shop.slug}/lacak/${done.code}`} className="s-btn">Lacak pesanan</Link>{shop.phone && <a className="s-btn s-btn-2" target="_blank" rel="noopener" href={waLink(shop.phone, `Halo ${shop.name}, saya ${f.customer}. Saya baru memesan lewat website dengan kode ${done.code}.`)}><MessageCircle size={20} />Kabari toko</a>}<button type="button" className="s-btn s-btn-2" onClick={() => { setDone(null); onDone?.(); }}>Selesai</button></div>
    </div>
  );
  const left = data.products.filter((p) => !cart.lines.some((l) => l.key === p.id));
  return (
    <form className="grid gap-6 rounded-(--r) bg-(--card) p-5 text-(--ink) @2xl:p-8 @4xl:grid-cols-[1fr_1.1fr] @4xl:gap-10" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <div>
        <p className="s-judul mb-3 text-[1.45rem]">Rotimu</p>
        {cart.lines.length ? <ul className="grid gap-2">{cart.lines.map((l) => (
          <li key={l.key} className="flex items-center gap-3 border-b border-(--line) pb-2"><Pic src={l.image} className="size-14 shrink-0 rounded-(--rs)" /><span className="min-w-0 flex-1 leading-snug"><b className="block font-semibold">{l.name}</b><span className="tabular-nums">{rupiah(l.price * l.qty)}</span></span>
            <span className="flex items-center"><button type="button" aria-label={`Kurangi ${l.name}`} onClick={() => cart.set(l.key, l.qty - 1)} className="s-step"><Minus size={17} /></button><span className="w-8 text-center font-semibold tabular-nums">{l.qty}</span><button type="button" aria-label={`Tambah ${l.name}`} disabled={l.qty >= l.max} onClick={() => cart.set(l.key, l.qty + 1)} className="s-step"><Plus size={17} /></button></span></li>))}</ul> : <p className="rounded-(--rs) border-2 border-dashed border-(--line) px-4 py-6 text-center text-(--mutedink)">Belum ada roti yang dipilih.</p>}
        {left.length > 0 && <select aria-label="Tambah roti" className={`${inp} mt-3 font-semibold`} value="" onChange={(e) => e.target.value && cart.set(e.target.value, 1)}><option value="">Tambah roti</option>{left.map((p) => <option key={p.id} value={p.id}>{p.name}, {rupiah(p.price)}</option>)}</select>}
        <dl className="mt-5 grid gap-1">{f.method === "antar" && shop.deliveryFee > 0 && <div className="flex justify-between"><dt>Ongkos antar</dt><dd className="tabular-nums">{rupiah(shop.deliveryFee)}</dd></div>}<div className="flex items-baseline justify-between"><dt className="font-semibold">Total</dt><dd className="s-judul text-[1.7rem] tabular-nums">{rupiah(total)}</dd></div></dl>
        <p className="text-(--mutedink)">Pembayaran dilakukan langsung ke toko.</p>
      </div>
      <div className="grid content-start gap-4 @2xl:grid-cols-2">
        <L t="Nama"><input className={inp} value={f.customer} maxLength={60} autoComplete="name" required onChange={(e) => setF({ ...f, customer: e.target.value })} /></L>
        <L t="WhatsApp"><input className={inp} type="tel" value={f.phone} maxLength={20} autoComplete="tel" placeholder="08" required onChange={(e) => setF({ ...f, phone: e.target.value })} /></L>
        <div className="grid grid-cols-2 gap-2 @2xl:col-span-2">{(["ambil", "antar"] as const).map((m) => <button key={m} type="button" aria-pressed={f.method === m} onClick={() => setF({ ...f, method: m })} className="flex min-h-12 items-center justify-center gap-2 rounded-(--rs) border-[1.5px] border-(--line) px-2 font-semibold aria-pressed:border-(--brand) aria-pressed:bg-(--brand) aria-pressed:text-(--onbrand)">{m === "ambil" ? <ShoppingBag size={19} /> : <Bike size={20} />}{m === "ambil" ? "Ambil di toko" : "Diantar"}</button>)}</div>
        <L t="Hari"><select className={inp} value={cur?.d ?? ""} onChange={(e) => setDay(Number(e.target.value))}>{days.map((x) => <option key={x.d} value={x.d}>{relDay(x.d, now)}</option>)}</select></L>
        <L t="Jam"><select className={inp} value={due || ""} onChange={(e) => setTime(Number(e.target.value))}>{cur?.t.map((t) => <option key={t} value={t}>{clock(t)}</option>)}</select></L>
        {until !== null && due > until && <p className="rounded-(--rs) bg-[#fff1cc] px-4 py-3 leading-snug text-[#5a3c00] @2xl:col-span-2">Roti hemat harus diambil sebelum {whenIn(until)}. Pilih jam yang lebih awal, atau pisahkan pesanannya.</p>}
        {f.method === "antar" && <L t="Alamat pengantaran" full><textarea className={inp} rows={2} maxLength={200} value={f.address} required autoComplete="street-address" onChange={(e) => setF({ ...f, address: e.target.value })} /></L>}
        <L t="Catatan" full><textarea className={inp} rows={2} maxLength={400} value={f.note} placeholder="Tulisan di kue, alergi, atau permintaan lain" onChange={(e) => setF({ ...f, note: e.target.value })} /></L>
        <input className="absolute -left-[9999px]" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} />
        {err && <p role="alert" className="rounded-(--rs) bg-[#fde8ed] px-4 py-3 leading-snug font-medium text-[#8c1737] @2xl:col-span-2">{err}</p>}
        <button type="submit" disabled={busy || !cart.lines.length} className="s-btn w-full justify-center @2xl:col-span-2">{busy && <LoaderCircle size={20} className="animate-spin" />}{cart.lines.length ? "Kirim pesanan" : "Pilih roti dulu"}</button>
      </div>
    </form>
  );
}

/** Gambar bawaan berlatar bening diberi alas warna. Foto toko memenuhi bingkai. */
export function Pic({ src, className = "", alt = "", big }: { src: string; className?: string; alt?: string; big?: boolean }) {
  const art = src.startsWith("/roti/");
  // eslint-disable-next-line @next/next/no-img-element
  return <span className={`block overflow-hidden ${art ? "bg-(--tile)" : ""} ${className}`}>{src && <img src={src} alt={alt} loading={big ? "eager" : "lazy"} className={`size-full ${art ? (big ? "object-contain p-[2%]" : "object-contain p-[4%]") : "object-cover"}`} />}</span>;
}
