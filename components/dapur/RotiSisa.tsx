"use client";
import { ChefHat, HeartHandshake, Tag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cx, rupiah } from "@/lib/core/format";
import { discounted } from "@/lib/core/freshness";
import { ago, clock, duration, ms, whenIn } from "@/lib/core/time";
import type { Lot, RescueSum } from "@/lib/server/queries";
import { rescueLot, setDiscount } from "@/lib/actions/kitchen";
import { Badge, Button, Dialog, Empty, Field, Img, Input, Segment, Stepper, useAct, useNow } from "@/components/ui";
import { useMe } from "./ctx";
import { FRESH, LotPrice, lotState } from "./Etalase";
import { Kop, Section } from "./Kop";

type Log = { id: string; name: string; qty: number; action: string; note: string; at: string };
export type DiscRule = { auto: boolean; start: number; from: number; to: number };
const ACT: Record<string, string> = { diskon: "Terjual hemat", donasi: "Didonasikan", olah: "Diolah lagi", buang: "Dibuang", gagal: "Gagal dibuat" };

export function RotiSisa({ list, log, sums, rule, slug, now0 }: { list: Lot[]; log: Log[]; sums: RescueSum[]; rule: DiscRule; slug: string | null; now0: number }) {
  const me = useMe();
  const now = useNow(20_000, now0) || now0;
  const [tab, setTab] = useState<"roti" | "riwayat">("roti");
  const [open, setOpen] = useState<string | null>(null);
  const n = (a: string) => sums.find((s) => s.action === a)?.n ?? 0;
  const saved = n("diskon") + n("donasi") + n("olah"), lost = n("buang") + n("gagal"), value = sums.find((s) => s.action === "diskon")?.value ?? 0;
  const of = (l: Lot) => lotState(l, now).state;
  const stop = list.filter((l) => ["simpan", "lewat"].includes(of(l))), cheap = list.filter((l) => of(l) === "hemat"), rest = list.filter((l) => !stop.includes(l) && !cheap.includes(l));
  const sel = list.find((l) => l.id === open) ?? null;
  return (
    <>
      <Kop k="sisa" note={stop.length ? `${stop.reduce((a, l) => a + l.qty, 0)} roti menunggu keputusanmu` : cheap.length ? `${cheap.reduce((a, l) => a + l.qty, 0)} roti sedang dijual hemat` : "Semua roti masih segar"} />
      <p className="mb-5 rounded-2xl bg-[#f8ebee] px-5 py-4 leading-snug">{rule.auto ? <>Diskon berjalan sendiri: mulai {rule.from}% saat sisa umur roti {rule.start}%, lalu naik sedikit demi sedikit sampai {rule.to}%.</> : "Diskon otomatis sedang mati. Kamu memasang diskonnya sendiri."}{me.isOwner && <> <Link href="/dapur/pengaturan?bagian=diskon" className="font-semibold whitespace-nowrap text-bleu underline underline-offset-4">Ubah aturan</Link></>}</p>
      <Segment label="Bagian Roti Sisa" tone="#8c4a5c" value={tab} onChange={setTab} options={[{ value: "roti", label: "Roti sekarang", count: stop.length + cheap.length }, { value: "riwayat", label: "Riwayat" }]} />
      {tab === "roti" ? (
        <div className="mt-4 grid gap-7">
          {stop.length > 0 && <Section title="Berhenti dijual" sub="Donasikan selagi masih segar, atau olah lagi."><div className="grid gap-3 @3xl:grid-cols-2">{stop.map((l) => <LotCard key={l.id} l={l} now={now} onOpen={() => setOpen(l.id)} />)}</div></Section>}
          {cheap.length > 0 && <Section title="Dijual hemat" sub={slug ? <>Tampil di Kasir dan di <a className="font-semibold text-bleu underline underline-offset-4" href={`/toko/${slug}`} target="_blank" rel="noopener">website toko</a>.</> : "Tampil di Kasir. Website toko belum terbit."}><div className="grid gap-3 @3xl:grid-cols-2">{cheap.map((l) => <LotCard key={l.id} l={l} now={now} onOpen={() => setOpen(l.id)} />)}</div></Section>}
          {!stop.length && !cheap.length && <Empty img="/stasiun/sisa.webp?v=2" title="Tidak ada yang mendesak">Roti yang mulai berumur akan muncul di sini, lengkap dengan harga hematnya.</Empty>}
          {rest.length > 0 && <Section title="Masih segar" sub="Boleh didiskon lebih awal bila toko sepi."><ul className="kartu divide-y divide-line overflow-hidden">{rest.map((l) => <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3"><Img src={l.image} size={48} className="size-12 object-contain" /><span className="min-w-40 flex-1 leading-snug"><b className="font-semibold">{l.qty} {l.name}</b><span className="block text-mute" suppressHydrationWarning>{l.next ? `Mulai hemat ${whenIn(l.next.at, now)}` : `Dijual sampai ${whenIn(l.sell_until, now)}`}</span></span><Button size="sm" look="garis" onClick={() => setOpen(l.id)}>Atur</Button></li>)}</ul></Section>}
        </div>
      ) : (
        <div className="mt-4">
          <div className="mb-4 grid gap-3 @2xl:grid-cols-3">{([["Laku atau terpakai", `${saved} roti`, `${n("diskon")} dijual hemat, ${n("donasi")} didonasikan, ${n("olah")} diolah`], ["Uang yang kembali", rupiah(value), "Dari roti hemat"], ["Terbuang", `${lost} roti`, `${n("buang")} dibuang, ${n("gagal")} gagal dibuat`]]).map(([a, b, c]) => <div key={a} className="kartu p-4 leading-snug"><p className="text-mute">{a}</p><p className="judul angka text-2xl">{b}</p><p className="text-mute">{c}</p></div>)}</div>
          <p className="mb-2 text-mute">Angka di atas untuk 30 hari terakhir.</p>
          {log.length ? <ul className="kartu divide-y divide-line overflow-hidden">{log.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3"><span className="min-w-44 flex-1 leading-snug"><b className="font-semibold">{r.qty} {r.name}</b>{r.note && <span className="block text-mute">{r.note}</span>}</span><Badge tone={r.action === "buang" || r.action === "gagal" ? "merah" : r.action === "diskon" ? "kuning" : "hijau"}>{ACT[r.action]}</Badge><span className="w-28 text-right text-mute" suppressHydrationWarning>{ago(r.at)}</span></li>)}</ul> : <p className="text-mute">Belum ada catatan.</p>}
        </div>
      )}
      {sel && <Handle key={sel.id} l={sel} now={now} auto={rule.auto} onClose={() => setOpen(null)} />}
    </>
  );
}

function LotCard({ l, now, onOpen }: { l: Lot; now: number; onOpen: () => void }) {
  const s = lotState(l, now), left = (ms(l.best_until) - now) / 60_000;
  return (
    <article className="kartu flex flex-col p-4">
      <div className="flex gap-3.5"><Img src={l.image} size={88} className="size-16 shrink-0 object-contain sm:size-22" /><div className="min-w-0 flex-1 leading-snug"><p className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 text-lg font-semibold"><span>{l.qty} {l.name}</span>{l.discount_pct > 0 && s.state === "hemat" ? <Badge tone="kuning">-{l.discount_pct}%</Badge> : <Badge tone={FRESH[s.state].tone}>{FRESH[s.state].label}</Badge>}</p>
        {s.state === "hemat" ? <><p className="angka mt-0.5 text-lg"><LotPrice l={l} /></p><p className="text-mute" suppressHydrationWarning>{l.next && ms(l.next.at) > now ? `Turun ke ${rupiah(l.next.price)} ${whenIn(l.next.at, now)}` : `Dijual sampai ${whenIn(l.sell_until, now)}`}</p>{l.manual && <p className="text-mute">Diskon kamu atur sendiri</p>}</> : <p className="text-mute" suppressHydrationWarning>{left > 0 ? `Masih segar ${duration(left)} lagi, sampai ${clock(l.best_until)}` : "Sudah lewat batas segar"}</p>}
        {l.reserved > 0 && <p className="text-mute">{l.reserved} disisihkan untuk pesanan</p>}</div></div>
      <Button size="sm" look="lembut" className="mt-3" onClick={onOpen}>{s.state === "hemat" ? "Atur" : "Tentukan"}</Button>
    </article>
  );
}

function Handle({ l, now, auto, onClose }: { l: Lot; now: number; auto: boolean; onClose: () => void }) {
  const { busy, go } = useAct();
  const { state } = lotState(l, now);
  const gone = state === "lewat", stop = gone || state === "simpan";
  const [act, setAct] = useState<"diskon" | "donasi" | "olah" | "buang">(gone ? "olah" : stop ? "donasi" : "diskon");
  const [qty, setQty] = useState(l.qty);
  const [pct, setPct] = useState(l.discount_pct || 20);
  const [note, setNote] = useState("");
  const opts = [{ k: "diskon", t: "Jual hemat", d: "Atur sendiri diskonnya", I: Tag, off: stop }, { k: "donasi", t: "Donasikan", d: "Panti, tetangga, pos ronda", I: HeartHandshake, off: gone }, { k: "olah", t: "Olah lagi", d: "Puding roti, tepung roti", I: ChefHat, off: false }, { k: "buang", t: "Buang", d: "Dicatat supaya tahu ruginya", I: Trash2, off: false }] as const;
  const price = discounted(l.price, pct);
  return (
    <Dialog open onClose={onClose} tone="#8c4a5c" title={`${l.qty} ${l.name}`} sub={gone ? "Sudah lewat batas segar, jadi tidak bisa dijual atau didonasikan." : stop ? `Berhenti dijual, tetapi masih segar sampai ${whenIn(l.best_until, now)}.` : `Dijual sampai ${whenIn(l.sell_until, now)}, segar sampai ${whenIn(l.best_until, now)}.`}
      foot={act === "diskon" ? <>{l.manual && <Button look="garis" className="mr-auto" busy={busy} onClick={() => go(() => setDiscount(l.id, null), onClose)}>{auto ? "Kembali otomatis" : "Lepas diskon"}</Button>}{!l.manual && l.discount_pct > 0 && <Button look="garis" className="mr-auto" busy={busy} onClick={() => go(() => setDiscount(l.id, 0), onClose)}>Jangan didiskon</Button>}<Button busy={busy} onClick={() => go(() => setDiscount(l.id, pct), onClose)}>Pakai diskon {pct}%</Button></> : <Button busy={busy} disabled={!qty} onClick={() => go(() => rescueLot(l.id, qty, act, note), onClose)}>Simpan</Button>}>
      <div className="grid grid-cols-2 gap-2">{opts.map(({ k, t, d, I, off }) => <button key={k} type="button" disabled={off} aria-pressed={act === k} onClick={() => setAct(k)} className={cx("rounded-2xl border-[1.5px] p-3.5 text-left leading-snug disabled:opacity-40", act === k ? "border-[#8c4a5c] bg-[#f8ebee]" : "border-line-deep")}><I size={22} className="mb-1.5" /><b className="block font-semibold">{t}</b><span className="text-mute">{d}</span></button>)}</div>
      {act === "diskon" ? (
        <div className="mt-5"><label className="block"><span className="flex justify-between font-semibold"><span>Diskon</span><span className="angka">{pct}%</span></span><input type="range" className="geser" min={5} max={90} step={5} value={pct} style={{ "--isi": `${((pct - 5) / 85) * 100}%` } as React.CSSProperties} onChange={(e) => setPct(Number(e.target.value))} /></label><p className="judul angka mt-2 text-3xl">{rupiah(price)} <s className="text-xl text-mute">{rupiah(l.price)}</s></p><p className={cx("mt-1", price < l.material ? "font-semibold text-framboise-600" : "text-mute")}>{l.material > 0 ? price < l.material ? `Di bawah modal bahannya, ${rupiah(l.material)}.` : `Modal bahannya ${rupiah(l.material)}, jadi masih tertutup.` : "Resepnya belum diisi, jadi modal bahannya belum diketahui."}</p></div>
      ) : (
        <div className="mt-5 grid gap-4"><div className="flex items-center justify-between gap-3"><b className="font-semibold">Berapa roti</b><Stepper label="roti" min={1} max={l.qty} value={qty} onChange={setQty} /></div>{l.reserved > 0 && qty > l.qty - l.reserved && <p className="rounded-xl bg-beurre-50 px-4 py-3 leading-snug">{l.reserved} roti ini sudah disisihkan untuk pesanan. Bila tetap diambil, pesanannya perlu dibuatkan lagi.</p>}<Field label="Catatan"><Input value={note} maxLength={160} onChange={(e) => setNote(e.target.value)} placeholder={act === "donasi" ? "Untuk siapa" : act === "olah" ? "Diolah menjadi apa" : "Alasannya"} /></Field></div>
      )}
    </Dialog>
  );
}
