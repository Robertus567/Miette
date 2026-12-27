"use client";
import { ChefHat, HeartHandshake, Tag, Trash2 } from "lucide-react";
import { useState } from "react";
import { cx, num, rupiah } from "@/lib/core/format";
import { discounted } from "@/lib/core/freshness";
import { ago, clock, duration, ms, relDay, relIn } from "@/lib/core/time";
import type { Advice, Leftover, RescueSum } from "@/lib/server/queries";
import { rescueLot, setDiscount } from "@/lib/actions/kitchen";
import { Badge, Button, Dialog, Empty, Field, Img, Input, Segment, Stepper, useAct } from "@/components/ui";
import { Kop, Section } from "./Kop";
import { FRESH } from "./Vitrine";

type Log = { id: string; name: string; qty: number; action: string; note: string; at: string };
const ACT: Record<string, string> = { diskon: "Terjual hemat", donasi: "Didonasikan", olah: "Diolah ulang", buang: "Terbuang", gagal: "Gagal panggang" };

export function Derniere({ list, advice, log, sums, close, slug }: { list: Leftover[]; advice: Advice[]; log: Log[]; sums: RescueSum[]; close: string; slug: string | null }) {
  const [tab, setTab] = useState<"sisa" | "besok" | "riwayat">("sisa");
  const [open, setOpen] = useState<string | null>(null);
  const n = (a: string) => sums.find((s) => s.action === a)?.n ?? 0;
  const saved = n("diskon") + n("donasi") + n("olah"), lost = n("buang") + n("gagal"), value = sums.find((s) => s.action === "diskon")?.value ?? 0;
  const urgent = list.filter((l) => l.state === "segera" || l.state === "lewat" || l.discount_pct > 0), rest = list.filter((l) => !urgent.includes(l));
  const sel = list.find((l) => l.id === open) ?? null;
  const pct = saved + lost ? Math.round((saved / (saved + lost)) * 100) : 0;
  return (
    <>
      <Kop k="sisa" note="Roti terakhir juga dibuat dari tepung dan waktu yang sama" />
      <div className="mb-6 grid gap-5 rounded-[22px] bg-[#f8ebee] p-5 @2xl:grid-cols-[1.2fr_1fr] @2xl:items-center @2xl:p-6">
        <div><p className="text-mute">Tiga puluh hari terakhir</p><p className="judul mt-1 text-[clamp(1.6rem,1.3rem+1.4vw,2.2rem)]">{saved + lost ? `${saved} roti selamat dari ${saved + lost}` : "Belum ada yang tercatat"}</p><div className="mt-3 flex h-4 overflow-hidden rounded-md bg-white"><span style={{ width: `${pct}%` }} className="bg-[#8c4a5c]" /></div></div>
        <ul className="grid grid-cols-2 gap-x-5 gap-y-2">{[["Uang kembali", rupiah(value)], ["Didonasikan", `${n("donasi")} roti`], ["Diolah ulang", `${n("olah")} roti`], ["Terbuang", `${lost} roti`]].map(([a, b]) => <li key={a} className="leading-snug"><span className="block text-mute">{a}</span><b className="angka text-lg font-semibold">{b}</b></li>)}</ul>
      </div>
      <Segment label="Bagian Dernière Miette" tone="#8c4a5c" value={tab} onChange={setTab} options={[{ value: "sisa", label: "Perlu diselamatkan", count: urgent.length }, { value: "besok", label: "Panggang besok" }, { value: "riwayat", label: "Riwayat" }]} />
      {tab === "sisa" && (
        <div className="mt-4 grid gap-7">
          {urgent.length ? <div className="grid gap-3 @3xl:grid-cols-2">{urgent.map((l) => <LotCard key={l.id} l={l} onOpen={() => setOpen(l.id)} />)}</div> : <Empty img="/stasiun/sisa.webp" title="Tidak ada yang mendesak">Roti yang tersisa 30% umur segarnya akan muncul di sini, lengkap dengan saran diskonnya.</Empty>}
          {rest.length > 0 && <Section title="Masih segar" sub={`Toko tutup pukul ${close.replace(":", ".")}. Roti ini boleh didiskon lebih awal bila sepi.`}><ul className="kartu divide-y divide-line overflow-hidden">{rest.map((l) => <li key={l.id} className="flex flex-wrap items-center gap-3 px-4 py-3"><Img src={l.image} size={48} className="size-12 object-contain" /><span className="min-w-40 flex-1 leading-snug"><b className="font-semibold">{l.qty} {l.name}</b><span className="block text-mute" suppressHydrationWarning>Segar sampai {relIn(l.best_until)} {clock(l.best_until)}</span></span><Badge tone={FRESH[l.state].tone}>{FRESH[l.state].label}</Badge><Button size="sm" look="garis" onClick={() => setOpen(l.id)}>Tangani</Button></li>)}</ul></Section>}
          {slug && list.some((l) => l.discount_pct > 0) && <p className="text-mute">Penawaran hemat tampil di bagian Dernière Miette pada <a className="font-semibold text-bleu underline underline-offset-4" href={`/toko/${slug}`} target="_blank" rel="noopener">website toko</a>.</p>}
        </div>
      )}
      {tab === "besok" && (
        <div className="mt-4">
          <p className="mb-4 max-w-[68ch] text-mute">Rata-rata 14 hari terakhir. Saran jumlahnya mengikuti roti yang benar-benar terjual, ditambah cadangan 10% kecuali bila sisanya sudah sering banyak.</p>
          {advice.length ? <ul className="grid gap-3 @3xl:grid-cols-2">{advice.map((a) => { const top = Math.max(a.made, a.advice, a.sold, 1); return (
            <li key={a.id} className="kartu flex gap-4 p-4"><Img src={a.image} size={76} className="size-19 shrink-0 object-contain" /><div className="min-w-0 flex-1"><div className="flex items-baseline justify-between gap-2"><b className="font-semibold">{a.name}</b><span className="whitespace-nowrap"><span className="judul angka text-2xl">{a.advice}</span> buah</span></div>
              <dl className="mt-1 grid gap-1">{([["Dibuat", a.made, "#bfd0f6"], ["Terjual", a.sold, "#5e9b4e"], ["Sisa", a.left, "#c98b9b"]] as const).map(([l, v, c]) => <div key={l} className="grid grid-cols-[4.2rem_1fr_3rem] items-center gap-2"><dt className="text-mute">{l}</dt><dd className="h-2.5 rounded bg-milk"><span className="block h-full rounded" style={{ width: `${(v / top) * 100}%`, background: c }} /></dd><dd className="angka text-right">{num(v, 1)}</dd></div>)}</dl></div></li>); })}</ul> : <Empty img="/stasiun/sisa.webp" title="Data belum cukup">Setelah ada roti yang terjual, saran jumlah panggang muncul di sini.</Empty>}
        </div>
      )}
      {tab === "riwayat" && (log.length ? <ul className="kartu mt-4 divide-y divide-line overflow-hidden">{log.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3"><span className="min-w-44 flex-1 leading-snug"><b className="font-semibold">{r.qty} {r.name}</b>{r.note && <span className="block text-mute">{r.note}</span>}</span><Badge tone={r.action === "buang" || r.action === "gagal" ? "merah" : r.action === "diskon" ? "kuning" : "hijau"}>{ACT[r.action]}</Badge><span className="w-28 text-right text-mute" suppressHydrationWarning>{ago(r.at)}</span></li>)}</ul> : <p className="mt-4 text-mute">Belum ada catatan.</p>)}
      {sel && <Handle key={sel.id} l={sel} onClose={() => setOpen(null)} />}
    </>
  );
}

function LotCard({ l, onOpen }: { l: Leftover; onOpen: () => void }) {
  const { busy, go } = useAct();
  const left = ms(l.best_until) - Date.now();
  return (
    <article className="kartu flex flex-col p-4">
      <div className="flex gap-3.5"><Img src={l.image} size={88} className="size-22 shrink-0 object-contain" /><div className="min-w-0 flex-1 leading-snug"><p className="text-lg font-semibold">{l.qty} {l.name}</p><p className="text-mute" suppressHydrationWarning>{left > 0 ? `Segar ${duration(left / 60_000)} lagi` : "Sudah lewat batas segar"}</p><p className="angka mt-1">{l.discount_pct ? <><b className="font-semibold text-framboise-600">{rupiah(discounted(l.price, l.discount_pct))}</b> <s className="text-mute">{rupiah(l.price)}</s></> : rupiah(l.price)}</p></div>{l.discount_pct > 0 ? <Badge tone="kuning" className="self-start">-{l.discount_pct}%</Badge> : <Badge tone={FRESH[l.state].tone} className="self-start">{FRESH[l.state].label}</Badge>}</div>
      <div className="mt-3 flex flex-wrap gap-2">{l.state !== "lewat" && !l.discount_pct && l.suggest > 0 && <Button size="sm" look="mentega" className="flex-1" busy={busy} onClick={() => go(() => setDiscount(l.id, l.suggest))}><Tag size={18} />Diskon {l.suggest}%</Button>}{l.discount_pct > 0 && <Button size="sm" look="garis" className="flex-1" busy={busy} onClick={() => go(() => setDiscount(l.id, 0))}>Cabut diskon</Button>}<Button size="sm" look="lembut" className="flex-1" onClick={onOpen}>Pilihan lain</Button></div>
    </article>
  );
}

function Handle({ l, onClose }: { l: Leftover; onClose: () => void }) {
  const { busy, go } = useAct();
  const past = l.state === "lewat";
  const [act, setAct] = useState<"diskon" | "donasi" | "olah" | "buang">(past ? "olah" : "diskon");
  const [qty, setQty] = useState(l.qty);
  const [pct, setPct] = useState(l.discount_pct || l.suggest || 20);
  const [note, setNote] = useState("");
  const opts = [{ k: "diskon", t: "Jual hemat", d: "Tampil di website", I: Tag, off: past }, { k: "donasi", t: "Donasikan", d: "Panti, pos ronda, tetangga", I: HeartHandshake, off: past }, { k: "olah", t: "Olah ulang", d: "Puding roti, remah panggang", I: ChefHat, off: false }, { k: "buang", t: "Buang", d: "Catat supaya tahu ruginya", I: Trash2, off: false }] as const;
  const price = discounted(l.price, pct);
  return (
    <Dialog open onClose={onClose} tone="#8c4a5c" title={`${l.qty} ${l.name}`} sub={past ? "Sudah lewat batas segar. Tidak bisa dijual atau didonasikan." : `Segar sampai ${relIn(l.best_until)} ${clock(l.best_until)}.`}
      foot={<Button busy={busy} disabled={act !== "diskon" && !qty} onClick={() => go(() => (act === "diskon" ? setDiscount(l.id, pct) : rescueLot(l.id, qty, act, note)), onClose)}>{act === "diskon" ? "Pasang penawaran" : "Catat"}</Button>}>
      <div className="grid grid-cols-2 gap-2">{opts.map(({ k, t, d, I, off }) => <button key={k} type="button" disabled={off} aria-pressed={act === k} onClick={() => setAct(k)} className={cx("rounded-2xl border-[1.5px] p-3.5 text-left leading-snug disabled:opacity-40", act === k ? "border-[#8c4a5c] bg-[#f8ebee]" : "border-line-deep")}><I size={22} className="mb-1.5" /><b className="block font-semibold">{t}</b><span className="text-mute">{d}</span></button>)}</div>
      {act === "diskon" ? (
        <div className="mt-5"><label className="block"><span className="flex justify-between font-semibold"><span>Diskon</span><span className="angka">{pct}%</span></span><input type="range" className="geser" min={5} max={90} step={5} value={pct} style={{ "--isi": `${((pct - 5) / 85) * 100}%` } as React.CSSProperties} onChange={(e) => setPct(Number(e.target.value))} /></label><p className="judul angka mt-2 text-3xl">{rupiah(price)} <s className="text-xl text-mute">{rupiah(l.price)}</s></p><p className={cx("mt-1", price < l.material ? "font-semibold text-framboise-600" : "text-mute")}>{price < l.material ? `Di bawah modal bahannya, ${rupiah(l.material)}.` : `Modal bahannya ${rupiah(l.material)}, jadi masih tertutup.`}</p></div>
      ) : (
        <div className="mt-5 grid gap-4"><div className="flex items-center justify-between gap-3"><b className="font-semibold">Jumlah</b><Stepper label="roti" min={1} max={l.qty} value={qty} onChange={setQty} /></div><Field label="Catatan"><Input value={note} maxLength={160} onChange={(e) => setNote(e.target.value)} placeholder={act === "donasi" ? "Untuk siapa" : act === "olah" ? "Diolah menjadi apa" : "Alasannya"} /></Field></div>
      )}
    </Dialog>
  );
}
