"use client";
import { Banknote, Bike, ClipboardPaste, MessageCircle, Pencil, Plus, ShoppingBag, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { cx, rupiah, waLink } from "@/lib/core/format";
import { HOUR, ago, ms, relDay, clock, toLocalInput, fromLocalInput, when } from "@/lib/core/time";
import type { MemberLite, Order, SellItem } from "@/lib/server/queries";
import { assignOrderTask, cancelOrder, payOrder, saveOrder, sellNow, setOrderStatus } from "@/lib/actions/orders";
import { readChat } from "@/lib/actions/ai";
import { Area, Badge, Button, Dialog, Empty, Field, Img, Input, NumberInput, Segment, Select, Switch, useAct, type Tone } from "@/components/ui";
import { useMe } from "./ctx";
import { Kop } from "./Kop";
import { ProductPick, cartLines, cartTotal, type Cart } from "./ProductPick";

const STEP = { baru: "Baru", diproses: "Diproses", siap: "Siap", selesai: "Selesai", batal: "Batal" } as const;
const TONE: Record<Order["status"], Tone> = { baru: "kuning", diproses: "biru", siap: "hijau", selesai: "abu", batal: "merah" };
const SOURCE = { website: "Website", chat: "Chat", manual: "Dicatat", kasir: "Kasir" } as const;
const NEXT: Partial<Record<Order["status"], { to: "diproses" | "siap" | "selesai"; label: string }>> = { baru: { to: "diproses", label: "Terima pesanan" }, diproses: { to: "siap", label: "Tandai siap" }, siap: { to: "selesai", label: "Sudah diserahkan" } };

function readiness(o: Order): { tone: Tone; text: string } | null {
  if (!["baru", "diproses"].includes(o.status)) return null;
  const it = o.items.filter((i) => !i.surplus);
  const miss = it.reduce((a, i) => a + i.missing, 0), come = it.reduce((a, i) => a + i.coming, 0);
  if (miss) return { tone: "merah", text: `${miss} roti belum dijadwalkan` };
  if (come) return { tone: "bara", text: `${come} roti menunggu oven` };
  return { tone: "hijau", text: "Roti lengkap di etalase" };
}

export function Comptoir({ active, past, items, members, fee, shopName, openId }: { active: Order[]; past: Order[]; items: SellItem[]; members: MemberLite[]; fee: number; shopName: string; openId: string | null }) {
  const me = useMe();
  const router = useRouter();
  const [tab, setTab] = useState<"baru" | "diproses" | "siap" | "riwayat">("baru");
  const [open, setOpen] = useState<string | null>(openId);
  const [form, setForm] = useState<{ order?: Order; draft?: Draft } | null>(null);
  const [till, setTill] = useState(false);
  const [paste, setPaste] = useState(false);
  useEffect(() => { if (openId) setOpen(openId); }, [openId]);
  const detail = [...active, ...past].find((o) => o.id === open) ?? null;
  const close = () => { setOpen(null); if (openId) router.replace("/dapur/comptoir", { scroll: false }); };
  const cols = (["baru", "diproses", "siap"] as const).map((s) => ({ s, list: active.filter((o) => o.status === s) }));
  const shownTab = tab === "riwayat" ? "riwayat" : tab;
  return (
    <>
      <Kop k="comptoir" note={`${active.length} pesanan berjalan`}>
        {me.can("comptoir.bayar") && <Button look="mentega" onClick={() => setTill(true)}><Banknote size={20} />Kasir</Button>}
        {me.can("comptoir.kelola") && <><Button look="garis" onClick={() => setPaste(true)}><ClipboardPaste size={20} />Tempel chat</Button><Button onClick={() => setForm({})}><Plus size={20} />Pesanan baru</Button></>}
      </Kop>
      <div className="@4xl:hidden"><Segment full label="Tahap pesanan" tone="#c22852" value={shownTab} onChange={setTab} options={[...cols.map((c) => ({ value: c.s, label: STEP[c.s], count: c.list.length })), { value: "riwayat" as const, label: "Riwayat" }]} /></div>
      <div className="hidden @4xl:block"><Segment label="Tampilan" tone="#c22852" value={tab === "riwayat" ? "riwayat" : "baru"} onChange={setTab} options={[{ value: "baru", label: "Berjalan", count: active.length }, { value: "riwayat", label: "Riwayat" }]} /></div>
      {tab !== "riwayat" ? (
        <div className="mt-4 grid items-start gap-5 @4xl:grid-cols-3">
          {cols.map((c) => (
            <section key={c.s} className={cx(c.s !== tab && "hidden @4xl:block")}>
              <h2 className="mb-3 hidden items-center gap-2 font-semibold @4xl:flex"><Badge tone={TONE[c.s]}>{STEP[c.s]}</Badge><span className="angka text-mute">{c.list.length}</span></h2>
              <div className="grid gap-3">{c.list.map((o) => <Card key={o.id} o={o} onOpen={() => setOpen(o.id)} canMove={me.can("comptoir.kelola")} />)}</div>
              {!c.list.length && <p className="rounded-2xl border-2 border-dashed border-line-deep px-5 py-8 text-center text-mute">{c.s === "baru" ? "Pesanan dari website akan muncul di sini." : c.s === "diproses" ? "Belum ada yang sedang disiapkan." : "Belum ada yang menunggu diambil."}</p>}
            </section>
          ))}
        </div>
      ) : past.length ? (
        <ul className="kartu mt-4 divide-y divide-line overflow-hidden">
          {past.map((o) => (
            <li key={o.id}><button type="button" onClick={() => setOpen(o.id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 text-left hover:bg-bleu-50 @2xl:px-5">
              <span className="min-w-[11rem] flex-1 leading-snug"><b className="font-semibold">{o.customer}</b><span className="block truncate text-mute">{o.items.map((i) => `${i.qty} ${i.name}`).join(", ")}</span></span>
              <span className="text-mute">{ago(o.completed_at ?? o.created_at)}</span><Badge tone={TONE[o.status]}>{STEP[o.status]}</Badge><span className="angka w-28 text-right font-semibold">{rupiah(o.total)}</span>
            </button></li>
          ))}
        </ul>
      ) : <div className="mt-4"><Empty img="/stasiun/comptoir.webp" title="Belum ada riwayat">Pesanan yang selesai atau batal tersimpan di sini.</Empty></div>}

      <Detail o={detail} onClose={close} members={members} shopName={shopName} onEdit={(o) => { close(); setForm({ order: o }); }} />
      {form && <OrderForm key={form.order?.id ?? "baru"} order={form.order} draft={form.draft} items={items} fee={fee} onClose={() => setForm(null)} onSaved={(id) => { setForm(null); setOpen(id); }} />}
      {till && <Till items={items} onClose={() => setTill(false)} />}
      {paste && <Paste onClose={() => setPaste(false)} onDraft={(d) => { setPaste(false); setForm({ draft: d }); }} />}
    </>
  );
}

function Card({ o, onOpen, canMove }: { o: Order; onOpen: () => void; canMove: boolean }) {
  const { busy, go } = useAct();
  const r = readiness(o), next = NEXT[o.status], late = ms(o.due_at) < Date.now();
  return (
    <article className="kartu overflow-hidden">
      <button type="button" onClick={onOpen} className="block w-full px-4 pt-3.5 pb-3 text-left hover:bg-bleu-50">
        <span className="flex items-start justify-between gap-3"><span className="min-w-0"><span className="block truncate text-lg font-semibold leading-snug">{o.customer}</span><span className="block text-mute">{o.code}, {SOURCE[o.source].toLowerCase()}</span></span><span suppressHydrationWarning className={cx("angka shrink-0 rounded-xl px-2.5 py-1 text-right leading-tight font-semibold", late ? "bg-rose-50 text-framboise-600" : "bg-bleu-50")}><span className="block text-[1.2rem]">{clock(o.due_at)}</span><span className="block text-[0.95rem] font-medium">{late ? "Terlewat" : relDay(o.due_at)}</span></span></span>
        <span className="mt-2 block border-t border-dashed border-line-deep pt-2 leading-snug">{o.items.slice(0, 4).map((i) => <span key={i.id} className="flex gap-2"><b className="angka w-8 shrink-0 font-semibold">{i.qty}</b><span>{i.name}{i.surplus && " (hemat)"}</span></span>)}{o.items.length > 4 && <span className="text-mute">dan {o.items.length - 4} lainnya</span>}</span>
        <span className="mt-2.5 flex flex-wrap items-center gap-1.5">{r && <Badge tone={r.tone}>{r.text}</Badge>}{o.method === "antar" && <Badge tone="abu"><Bike size={16} />Diantar</Badge>}<Badge tone={o.paid >= o.total ? "hijau" : "kuning"}>{o.paid >= o.total ? "Lunas" : o.paid ? `Kurang ${rupiah(o.total - o.paid)}` : `Belum bayar ${rupiah(o.total)}`}</Badge></span>
      </button>
      {canMove && next && <div className="border-t border-line p-2"><Button look="lembut" size="sm" busy={busy} className="w-full" onClick={() => (next.to === "siap" && r?.tone !== "hijau" ? onOpen() : go(() => setOrderStatus(o.id, next.to)))}>{next.label}</Button></div>}
    </article>
  );
}

function Detail({ o, onClose, members, shopName, onEdit }: { o: Order | null; onClose: () => void; members: MemberLite[]; shopName: string; onEdit: (o: Order) => void }) {
  const me = useMe();
  const router = useRouter();
  const { busy, go } = useAct();
  const [mode, setMode] = useState<"" | "bayar" | "tugas" | "batal" | "langsung">("");
  const [amount, setAmount] = useState(0);
  const [refund, setRefund] = useState(true);
  const [who, setWho] = useState("");
  const [job, setJob] = useState("");
  const id = o?.id;
  useEffect(() => { setMode(""); }, [id]);
  if (!o) return null;
  const left = o.total - o.paid, next = NEXT[o.status], live = ["baru", "diproses", "siap"].includes(o.status);
  const r = readiness(o);
  const short = o.items.filter((i) => !i.surplus && i.missing + i.coming > 0);
  const text = o.status === "siap" ? `Halo ${o.customer}, pesanan ${o.code} di ${shopName} sudah siap. ${o.method === "antar" ? "Segera kami antar." : `Bisa diambil ${when(o.due_at).toLowerCase()}.`} Terima kasih.` : `Halo ${o.customer}, ini dari ${shopName} soal pesanan ${o.code}.`;
  return (
    <Dialog open onClose={onClose} tone="#c22852" title={o.customer} sub={`${o.code}. Masuk lewat ${SOURCE[o.source].toLowerCase()}, ${ago(o.created_at)}.`} wide
      foot={live && me.can("comptoir.kelola") ? <><Button look="bahaya" onClick={() => setMode(mode === "batal" ? "" : "batal")} className="mr-auto">Batalkan</Button>{o.status === "siap" && <Button look="garis" busy={busy} onClick={() => go(() => setOrderStatus(o.id, "diproses"))}>Kembalikan ke Diproses</Button>}{next && <Button busy={busy} onClick={() => (next.to === "siap" && short.length ? setMode("langsung") : go(() => setOrderStatus(o.id, next.to), () => next.to === "selesai" && onClose()))}>{next.label}</Button>}</> : undefined}>
      <div className="grid gap-5 sm:grid-cols-[1.35fr_1fr]">
        <div>
          <div className="mb-3 flex flex-wrap gap-1.5"><Badge tone={TONE[o.status]}>{STEP[o.status]}</Badge>{r && <Badge tone={r.tone}>{r.text}</Badge>}</div>
          <ul className="grid gap-2">
            {o.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 rounded-2xl border border-line p-2.5">
                <Img src={i.image} size={56} className="size-14 shrink-0 rounded-xl bg-bleu-50 object-contain" />
                <div className="min-w-0 flex-1 leading-snug"><p className="font-semibold">{i.qty} {i.name}</p>{i.note && <p className="text-mute">{i.note}</p>}{live && o.status !== "siap" && !i.surplus && <p className="text-mute">{[i.shelf && `${i.shelf} di etalase`, i.coming && `${i.coming} dari oven`, i.missing && `${i.missing} belum dijadwalkan`].filter(Boolean).join(", ")}</p>}{i.surplus && <p className="text-mute">Roti hemat, sudah disisihkan</p>}</div>
                <span className="angka font-semibold">{rupiah(i.price * i.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 grid gap-1 rounded-2xl bg-milk p-4">
            {o.delivery_fee > 0 && <div className="flex justify-between"><dt className="text-mute">Ongkos antar</dt><dd className="angka">{rupiah(o.delivery_fee)}</dd></div>}
            <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd className="angka">{rupiah(o.total)}</dd></div>
            <div className="flex justify-between"><dt className="text-mute">Sudah dibayar</dt><dd className="angka">{rupiah(o.paid)}</dd></div>
            {left > 0 && <div className="flex justify-between font-semibold text-framboise-600"><dt>Kurang</dt><dd className="angka">{rupiah(left)}</dd></div>}
          </dl>
        </div>
        <div className="grid content-start gap-3">
          <div className="rounded-2xl bg-rose-50 p-4"><p className="text-mute">{o.method === "antar" ? "Diantar" : "Diambil"}</p><p className="judul text-2xl" suppressHydrationWarning>{when(o.due_at)}</p>{o.method === "antar" && <p className="mt-1 leading-snug">{o.address}</p>}</div>
          {o.note && <div className="rounded-2xl border border-line p-4"><p className="text-mute">Catatan pembeli</p><p className="leading-snug">{o.note}</p></div>}
          {o.phone && <a href={waLink(o.phone, text)} target="_blank" rel="noopener" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-pistache-50 px-4 font-semibold text-pistache-700 hover:bg-pistache-100"><MessageCircle size={20} />WhatsApp {o.phone}</a>}
          {o.status !== "batal" && left > 0 && me.can("comptoir.bayar") && <Button look="mentega" onClick={() => { setAmount(left); setMode(mode === "bayar" ? "" : "bayar"); }}><Banknote size={20} />Catat pembayaran</Button>}
          {live && me.can("brigade.atur") && <Button look="garis" onClick={() => { setJob(`Siapkan pesanan ${o.customer}`); setMode(mode === "tugas" ? "" : "tugas"); }}><UserPlus size={20} />Bagi tugas</Button>}
          {["baru", "diproses"].includes(o.status) && me.can("comptoir.kelola") && <Button look="garis" onClick={() => onEdit(o)}><Pencil size={19} />Ubah pesanan</Button>}
          {o.tasks.length > 0 && <ul className="rounded-2xl border border-line p-4 leading-snug">{o.tasks.map((t, i) => <li key={i}>{t.title}<span className="text-mute">, {t.name?.split(" ")[0] ?? "belum ada pemegang"}, {t.status === "beres" ? "beres" : t.status === "jalan" ? "dikerjakan" : "menunggu"}</span></li>)}</ul>}
        </div>
      </div>
      {mode === "bayar" && (
        <form className="mt-5 grid gap-3 rounded-2xl border-2 border-beurre bg-beurre-50 p-4" onSubmit={(e) => { e.preventDefault(); go(() => payOrder(o.id, amount), () => setMode("")); }}>
          <Field label="Uang yang diterima" hint="Isi sebagian bila pembeli membayar uang muka."><NumberInput prefix="Rp" value={amount} onChange={setAmount} max={left} autoFocus /></Field>
          <div className="flex flex-wrap gap-2"><Button size="sm" look="garis" onClick={() => setAmount(Math.round(left / 2))}>Setengah</Button><Button size="sm" look="garis" onClick={() => setAmount(left)}>Lunas</Button><Button type="submit" size="sm" busy={busy} disabled={!amount} className="ml-auto">Simpan pembayaran</Button></div>
        </form>
      )}
      {mode === "tugas" && (
        <form className="mt-5 grid gap-3 rounded-2xl border-2 border-bleu-200 p-4" onSubmit={(e) => { e.preventDefault(); go(() => assignOrderTask({ orderId: o.id, title: job, detail: o.items.map((i) => `${i.qty} ${i.name}`).join(", "), assigneeId: who, dueAt: ms(o.due_at) - HOUR / 2 }), () => setMode("")); }}>
          <Field label="Tugas"><Input value={job} onChange={(e) => setJob(e.target.value)} maxLength={120} required /></Field>
          <Field label="Dikerjakan oleh" hint="Tenggatnya setengah jam sebelum pesanan diambil."><Select value={who} onChange={(e) => setWho(e.target.value)} required><option value="">Pilih anggota</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.title})</option>)}</Select></Field>
          <Button type="submit" busy={busy} className="justify-self-end">Bagikan tugas</Button>
        </form>
      )}
      {mode === "langsung" && (
        <div className="mt-5 grid gap-3 rounded-2xl border-2 border-beurre bg-beurre-50 p-4">
          <p className="font-semibold">Etalase masih kurang {short.map((i) => `${i.missing + i.coming} ${i.name}`).join(", ")}</p>
          <p className="leading-snug text-mute">Cara yang dianjurkan: selesaikan panggangannya di Fournée supaya jadwal dan stoknya cocok. Bila rotinya memang sudah jadi di luar jadwal, bahan akan langsung dipotong menurut resep.</p>
          <div className="flex flex-wrap justify-end gap-2">{me.can("fournee.lihat") && <Button look="garis" onClick={() => router.push("/dapur/fournee")}>Buka Fournée</Button>}<Button busy={busy} onClick={() => go(() => setOrderStatus(o.id, "siap", true), () => setMode(""))}>Dibuat langsung, tandai siap</Button></div>
        </div>
      )}
      {mode === "batal" && (
        <div className="mt-5 grid gap-3 rounded-2xl border-2 border-rose-100 bg-rose-50 p-4">
          <p className="font-semibold">Batalkan pesanan {o.code}?</p>
          <p className="leading-snug text-mute">{o.status === "siap" ? "Roti yang sudah disisihkan kembali ke etalase." : "Roti yang sudah dijadwalkan tetap ada di Fournée. Batalkan terpisah bila tidak diperlukan."}</p>
          {o.paid > 0 && <Switch on={refund} onChange={setRefund} label={`Kembalikan ${rupiah(o.paid)}`} hint="Dicatat sebagai uang keluar di Caisse." />}
          <Button look="bahaya" className="justify-self-end bg-framboise text-white hover:bg-framboise-600" busy={busy} onClick={() => go(() => cancelOrder(o.id, refund && o.paid > 0), onClose)}>Ya, batalkan</Button>
        </div>
      )}
    </Dialog>
  );
}

type Draft = { customer: string; phone: string; note: string; dueAt: number | null; items: { productId: string; qty: number }[] };
function OrderForm({ order, draft, items, fee, onClose, onSaved }: { order?: Order; draft?: Draft; items: SellItem[]; fee: number; onClose: () => void; onSaved: (id: string) => void }) {
  const { busy, go } = useAct();
  const [cart, setCart] = useState<Cart>(() => Object.fromEntries((order ? order.items.filter((i) => i.productId && !i.surplus).map((i) => [i.productId!, i.qty]) : (draft?.items ?? []).map((i) => [i.productId, i.qty])) as [string, number][]));
  const [f, setF] = useState({ customer: order?.customer ?? draft?.customer ?? "", phone: order?.phone ?? draft?.phone ?? "", method: order?.method ?? ("ambil" as "ambil" | "antar"), address: order?.address ?? "", note: order?.note ?? draft?.note ?? "", due: toLocalInput(order ? order.due_at : (draft?.dueAt ?? Math.ceil((Date.now() + 24 * HOUR) / HOUR) * HOUR)) });
  const usable = useMemo(() => (order ? items.filter((i) => !i.lotId) : items), [items, order]);
  const kept = order?.items.filter((i) => i.surplus) ?? [];
  const total = cartTotal(usable, cart) + (f.method === "antar" ? fee : 0) + kept.reduce((a, i) => a + i.price * i.qty, 0);
  const lines = cartLines(usable, cart);
  return (
    <Dialog open wide onClose={onClose} tone="#c22852" title={order ? `Ubah ${order.code}` : "Pesanan baru"} sub={draft ? "Diisi dari chat. Periksa lagi sebelum menyimpan." : "Pilih roti, lalu tentukan kapan diambil."}
      foot={<><p className="mr-auto text-lg font-semibold">Total <span className="angka">{rupiah(total)}</span></p><Button busy={busy} disabled={!lines.length && !kept.length} onClick={() => { const due = fromLocalInput(f.due); go(() => saveOrder({ ...f, id: order?.id, dueAt: due ?? 0, source: draft ? "chat" : "manual", items: lines.map((l) => ({ productId: l.productId, lotId: l.lotId, qty: l.qty })) }), (d) => onSaved(d.id)); }}>Simpan pesanan</Button></>}>
      <div className="grid gap-6 sm:grid-cols-[1fr_1.15fr]">
        <div className="grid content-start gap-4">
          <Field label="Nama pemesan"><Input value={f.customer} maxLength={60} onChange={(e) => setF({ ...f, customer: e.target.value })} /></Field>
          <Field label="WhatsApp"><Input inputMode="tel" value={f.phone} maxLength={20} placeholder="08" onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Kapan diambil atau diantar"><Input type="datetime-local" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field>
          <div><p className="mb-1.5 font-semibold">Cara serah terima</p><div className="grid grid-cols-2 gap-2">{(["ambil", "antar"] as const).map((m) => <button key={m} type="button" aria-pressed={f.method === m} onClick={() => setF({ ...f, method: m })} className={cx("flex min-h-12 items-center justify-center gap-2 rounded-xl border-[1.5px] font-semibold", f.method === m ? "border-bleu bg-bleu-50 text-bleu-600" : "border-line-deep")}>{m === "ambil" ? <ShoppingBag size={19} /> : <Bike size={20} />}{m === "ambil" ? "Diambil" : `Diantar${fee ? ` +${rupiah(fee)}` : ""}`}</button>)}</div></div>
          {f.method === "antar" && <Field label="Alamat"><Area value={f.address} maxLength={200} rows={2} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>}
          <Field label="Catatan"><Area value={f.note} maxLength={400} rows={2} placeholder="Misalnya tulisan di kue" onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        </div>
        <div>
          {kept.length > 0 && <p className="mb-3 rounded-xl bg-beurre-50 px-4 py-3 leading-snug">{kept.map((k) => `${k.qty} ${k.name}`).join(", ")} dari roti hemat tetap disisihkan dan tidak bisa diubah di sini.</p>}
          <ProductPick items={usable} cart={cart} setCart={setCart} />
        </div>
      </div>
    </Dialog>
  );
}

function Till({ items, onClose }: { items: SellItem[]; onClose: () => void }) {
  const { busy, go } = useAct();
  const [cart, setCart] = useState<Cart>({});
  const [cash, setCash] = useState(0);
  const [done, setDone] = useState<{ code: string; total: number; cash: number } | null>(null);
  const stock = useMemo(() => [...items].sort((a, b) => Number(!!b.stock) - Number(!!a.stock)), [items]);
  const total = cartTotal(stock, cart), lines = cartLines(stock, cart);
  if (done) return (
    <Dialog open onClose={onClose} tone="#157069" title="Terbayar" foot={<><Button look="garis" onClick={onClose}>Tutup</Button><Button onClick={() => { setDone(null); setCart({}); setCash(0); }}>Pembeli berikutnya</Button></>}>
      <div className="grid justify-items-center gap-1 py-6 text-center"><p className="text-mute">Kembalian</p><p className="judul angka text-5xl">{rupiah(Math.max(0, done.cash - done.total))}</p><p className="mt-3 text-mute">{done.code}, total {rupiah(done.total)}. Stok etalase dan Caisse sudah diperbarui.</p></div>
    </Dialog>
  );
  return (
    <Dialog open wide onClose={onClose} tone="#157069" title="Kasir" sub="Untuk pembeli yang datang langsung. Hanya roti yang ada di etalase."
      foot={<div className="grid w-full gap-3 sm:grid-cols-[1fr_auto] sm:items-end"><div className="grid gap-1"><p className="flex justify-between text-lg font-semibold sm:justify-start sm:gap-3">Total <span className="angka">{rupiah(total)}</span></p><div className="flex flex-wrap items-center gap-2"><NumberInput prefix="Rp" aria-label="Uang diterima" placeholder="Uang diterima" value={cash} onChange={setCash} className="!w-52" /><Button size="sm" look="garis" onClick={() => setCash(total)}>Pas</Button>{[50_000, 100_000].filter((n) => n > total).map((n) => <Button key={n} size="sm" look="garis" onClick={() => setCash(n)}>{n / 1000} rb</Button>)}</div></div><Button size="lg" busy={busy} disabled={!lines.length || (cash > 0 && cash < total)} onClick={() => go(() => sellNow({ items: lines.map((l) => ({ productId: l.productId, lotId: l.lotId, qty: l.qty })) }), (d) => setDone({ ...d, cash: cash || d.total }))}>Terima uang</Button></div>}>
      <ProductPick items={stock} cart={cart} setCart={setCart} stockOnly />
    </Dialog>
  );
}

function Paste({ onClose, onDraft }: { onClose: () => void; onDraft: (d: Draft) => void }) {
  const { busy, go } = useAct();
  const [t, setT] = useState("");
  return (
    <Dialog open onClose={onClose} tone="#c22852" title="Tempel chat pesanan" sub="Nama, nomor, roti, jumlah, dan jam ambil dibacakan ke formulir. Kamu tetap yang memutuskan." foot={<><Button look="garis" onClick={() => setT("Halo kak, saya Rini 081234567890. Mau pesan croissant 12 sama brioche gula aren 6 buat besok jam 9 pagi ya. Tolong dipisah dua kotak.")}>Isi contoh</Button><Button busy={busy} disabled={t.trim().length < 8} onClick={() => go(() => readChat(t), (d) => onDraft(d))}>Baca chat</Button></>}>
      <Field label="Isi chat"><Area rows={8} value={t} maxLength={4000} onChange={(e) => setT(e.target.value)} placeholder="Tempel percakapan WhatsApp di sini" /></Field>
      <p className="mt-3 text-mute">Teks ini dikirim ke layanan AI untuk dibaca. Hapus bagian yang tidak perlu, misalnya alamat rumah.</p>
    </Dialog>
  );
}
