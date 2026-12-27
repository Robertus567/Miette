"use client";
import { ArrowDownLeft, ArrowUpRight, Download, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { cx, rupiah, rupiahShort } from "@/lib/core/format";
import { DAY, addDays, clock, dayKey, fromLocalInput, ms, relDay, shortDate, startOfDay, toLocalInput } from "@/lib/core/time";
import type { Trx } from "@/lib/server/queries";
import { addTransaction, deleteTransaction } from "@/lib/actions/shop";
import { Button, Confirm, Dialog, Empty, Field, IconButton, Input, NumberInput, Segment, useAct } from "@/components/ui";
import { useMe } from "./ctx";
import { Kop, Section } from "./Kop";

const IN = "#157069", OUT = "#e08a5b";
const KIND = { masuk: ["Penjualan", "Titip jual", "Modal", "Lainnya"], keluar: ["Bahan baku", "Gaji", "Listrik dan gas", "Sewa", "Kemasan", "Peralatan", "Transportasi", "Lainnya"] };

export function Caisse({ trx, unpaid, now }: { trx: Trx[]; unpaid: { n: number; total: number }; now: number }) {
  const me = useMe();
  const edit = me.can("caisse.kelola");
  const [range, setRange] = useState<"7" | "30" | "90">("30");
  const [kind, setKind] = useState<"semua" | "masuk" | "keluar">("semua");
  const [add, setAdd] = useState(false);
  const [more, setMore] = useState(40);
  const [gone, setGone] = useState<Trx | null>(null);
  const { busy, go } = useAct();
  const n = Number(range), t0 = startOfDay(now) - (n - 1) * DAY;
  const { list, inn, out, prevProfit, cats } = useMemo(() => {
    const list = trx.filter((t) => ms(t.at) >= t0), prev = trx.filter((t) => ms(t.at) >= t0 - n * DAY && ms(t.at) < t0);
    const tot = (l: Trx[], k: string) => l.reduce((a, t) => a + (t.kind === k ? t.amount : 0), 0);
    const m = new Map<string, number>();
    for (const t of list) if (t.kind === "keluar") m.set(t.category, (m.get(t.category) ?? 0) + t.amount);
    return { list, inn: tot(list, "masuk"), out: tot(list, "keluar"), prevProfit: prev.length ? tot(prev, "masuk") - tot(prev, "keluar") : null, cats: [...m].sort((a, b) => b[1] - a[1]) };
  }, [trx, t0, n]);
  const profit = inn - out, shown = list.filter((t) => kind === "semua" || t.kind === kind);
  const csv = () => {
    const cell = (v: string | number) => { const s = String(v); return `"${(/^[=+\-@\t]/.test(s) && typeof v === "string" ? `'${s}` : s).replace(/"/g, '""')}"`; };
    const rows = [["Tanggal", "Jam", "Jenis", "Kategori", "Catatan", "Jumlah"], ...shown.map((t) => [dayKey(t.at), clock(t.at), t.kind === "masuk" ? "Masuk" : "Keluar", t.category, t.note, t.amount])];
    const url = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `caisse-${dayKey(now)}.csv`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const days = [...new Set(shown.slice(0, more).map((t) => dayKey(t.at)))];
  return (
    <>
      <Kop k="caisse" note="Pesanan, kasir, dan belanja bahan tercatat sendiri"><Button look="garis" onClick={csv} disabled={!shown.length}><Download size={19} />Unduh CSV</Button>{edit && <Button onClick={() => setAdd(true)}><Plus size={20} />Catat uang</Button>}</Kop>
      <Segment label="Rentang" tone="#157069" value={range} onChange={setRange} options={[{ value: "7", label: "7 hari" }, { value: "30", label: "30 hari" }, { value: "90", label: "90 hari" }]} />
      <div className="mt-4 grid gap-3 @2xl:grid-cols-[1.35fr_1fr_1fr]">
        <div className="rounded-[22px] bg-[#157069] p-5 text-white"><p>{profit >= 0 ? "Sisa bersih" : "Kurang"}</p><p className="judul angka text-[clamp(1.9rem,1.5rem+1.6vw,2.7rem)]">{rupiah(Math.abs(profit))}</p>{prevProfit !== null && <p className="mt-1">{profit >= prevProfit ? "Naik" : "Turun"} {rupiahShort(Math.abs(profit - prevProfit))} dari {n} hari sebelumnya</p>}</div>
        <div className="kartu p-5"><p className="flex items-center gap-2 text-mute"><ArrowDownLeft size={20} color={IN} />Uang masuk</p><p className="judul angka mt-1 text-2xl">{rupiah(inn)}</p></div>
        <div className="kartu p-5"><p className="flex items-center gap-2 text-mute"><ArrowUpRight size={20} color="#b4562a" />Uang keluar</p><p className="judul angka mt-1 text-2xl">{rupiah(out)}</p></div>
      </div>
      {unpaid.n > 0 && <p className="mt-3 rounded-2xl bg-beurre-50 px-5 py-3.5"><b className="angka font-semibold">{rupiah(unpaid.total)}</b> dari {unpaid.n} pesanan belum dibayar. {me.can("comptoir.lihat") && <Link href="/dapur/comptoir" className="font-semibold text-bleu underline underline-offset-4">Lihat di Comptoir</Link>}</p>}
      <Section title="Arus harian" className="mt-7"><Flow list={list} n={n} now={now} /></Section>
      {cats.length > 0 && <Section title="Uang keluar untuk apa" className="mt-7"><ul className="kartu grid gap-3 p-5">{cats.slice(0, 7).map(([c, v]) => <li key={c}><div className="flex justify-between gap-3"><span>{c}</span><b className="angka font-semibold">{rupiah(v)}</b></div><div className="mt-1 h-2.5 rounded bg-milk"><div className="h-full rounded" style={{ width: `${(v / cats[0][1]) * 100}%`, background: OUT }} /></div></li>)}</ul></Section>}
      <Section title="Catatan" className="mt-7" right={<Segment label="Jenis" tone="#157069" value={kind} onChange={setKind} options={[{ value: "semua", label: "Semua" }, { value: "masuk", label: "Masuk" }, { value: "keluar", label: "Keluar" }]} />}>
        {days.map((d) => (
          <div key={d} className="mb-4"><h3 className="mb-1.5 font-semibold text-mute">{relDay(`${d}T12:00:00+07:00`, now)}</h3>
            <ul className="kartu divide-y divide-line overflow-hidden">{shown.slice(0, more).filter((t) => dayKey(t.at) === d).map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-4 py-3 @2xl:px-5"><span className={cx("grid size-10 shrink-0 place-items-center rounded-xl", t.kind === "masuk" ? "bg-[#e0f1ef] text-[#157069]" : "bg-croute-50 text-[#a5481d]")}>{t.kind === "masuk" ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}</span><span className="min-w-0 flex-1 leading-snug"><b className="font-semibold">{t.category}</b>{t.note && <span className="block text-mute">{t.note}</span>}</span><span className="angka shrink-0 text-right font-semibold">{t.kind === "masuk" ? "+" : "-"}{rupiah(t.amount)}<span className="block font-normal text-mute">{clock(t.at)}</span></span>{edit && !t.auto && <IconButton label="Hapus catatan" onClick={() => setGone(t)}><Trash2 size={18} /></IconButton>}</li>))}</ul></div>
        ))}
        {shown.length > more && <Button look="garis" className="w-full" onClick={() => setMore(more + 60)}>Tampilkan lebih banyak</Button>}
        {!shown.length && <Empty img="/stasiun/caisse.webp" title="Belum ada catatan">Pembayaran pesanan dan belanja bahan akan muncul di sini dengan sendirinya.</Empty>}
      </Section>
      {add && <Add now={now} onClose={() => setAdd(false)} />}
      <Confirm open={!!gone} onClose={() => setGone(null)} busy={busy} yes="Hapus" title="Hapus catatan ini?" onYes={() => gone && go(() => deleteTransaction(gone.id), () => setGone(null))}>{gone && `${gone.category}, ${rupiah(gone.amount)}.`}</Confirm>
    </>
  );
}

function Flow({ list, n, now }: { list: Trx[]; n: number; now: number }) {
  // Rentang panjang dikelompokkan per minggu supaya batangnya tetap terbaca.
  const step = n > 31 ? 7 : 1, count = Math.ceil(n / step), last = dayKey(now);
  const bars = Array.from({ length: count }, (_, i) => { const end = addDays(last, -(count - 1 - i) * step), start = addDays(end, 1 - step); return { start, end, a: 0, b: 0 }; });
  for (const t of list) { const d = dayKey(t.at), b = bars.find((x) => d >= x.start && d <= x.end); if (b) b[t.kind === "masuk" ? "a" : "b"] += t.amount; }
  const top = Math.max(1, ...bars.map((b) => Math.max(b.a, b.b)));
  const [on, setOn] = useState<number | null>(null);
  const cur = on !== null ? bars[on] : null, sd = (d: string) => shortDate(`${d}T12:00:00+07:00`);
  return (
    <div className="kartu p-5">
      <div className="mb-4 flex min-h-7 flex-wrap items-center justify-between gap-x-5 gap-y-1"><p className="flex gap-5"><span className="flex items-center gap-2"><i className="size-4 rounded-[5px]" style={{ background: IN }} />Masuk</span><span className="flex items-center gap-2"><i className="size-4 rounded-[5px]" style={{ background: OUT }} />Keluar</span></p>
        <p className="angka text-mute">{cur ? <><b className="font-semibold text-ink">{cur.start === cur.end ? sd(cur.end) : `${sd(cur.start)} sampai ${sd(cur.end)}`}</b>: masuk {rupiah(cur.a)}, keluar {rupiah(cur.b)}</> : `Tertinggi ${rupiahShort(top)}`}</p></div>
      <div className="flex h-48 items-end gap-[2px] border-b border-line-deep @2xl:gap-1" onMouseLeave={() => setOn(null)}>{bars.map((b, i) => <button key={b.end} type="button" aria-label={`${sd(b.end)}, masuk ${rupiah(b.a)}, keluar ${rupiah(b.b)}`} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onClick={() => setOn(i)} className={cx("flex h-full min-w-0 flex-1 items-end justify-center gap-[1px] rounded-t-md px-px", on === i && "bg-bleu-50")}><span className="w-1/2 max-w-5 rounded-t-[4px]" style={{ height: `${(b.a / top) * 100}%`, background: IN }} /><span className="w-1/2 max-w-5 rounded-t-[4px]" style={{ height: `${(b.b / top) * 100}%`, background: OUT }} /></button>)}</div>
      <div className="mt-2 flex justify-between text-mute"><span>{sd(bars[0].start)}</span><span>{sd(last)}</span></div>
    </div>
  );
}

function Add({ now, onClose }: { now: number; onClose: () => void }) {
  const { busy, go } = useAct();
  const [f, setF] = useState({ kind: "keluar" as "masuk" | "keluar", category: "Listrik dan gas", amount: 0, note: "", at: toLocalInput(now) });
  return (
    <Dialog open onClose={onClose} tone="#157069" title="Catat uang" sub="Untuk hal di luar pesanan dan belanja bahan." foot={<Button busy={busy} disabled={!f.amount} onClick={() => go(() => addTransaction({ ...f, at: fromLocalInput(f.at) ?? NaN }), onClose)}>Simpan</Button>}>
      <Segment full label="Jenis" tone="#157069" value={f.kind} onChange={(kind) => setF({ ...f, kind, category: kind === "masuk" ? "Titip jual" : "Listrik dan gas" })} options={[{ value: "keluar", label: "Uang keluar" }, { value: "masuk", label: "Uang masuk" }]} />
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Jumlah" className="sm:col-span-2"><NumberInput prefix="Rp" value={f.amount} max={1_000_000_000} autoFocus onChange={(amount) => setF({ ...f, amount })} /></Field>
        <div className="sm:col-span-2"><p className="mb-1.5 font-semibold">Kategori</p><div className="flex flex-wrap gap-1.5">{KIND[f.kind].map((c) => <button key={c} type="button" aria-pressed={f.category === c} onClick={() => setF({ ...f, category: c })} className={cx("min-h-10 rounded-[10px] px-3.5 font-medium", f.category === c ? "bg-[#157069] text-white" : "bg-milk hover:bg-bleu-50")}>{c}</button>)}</div></div>
        <Field label="Catatan"><Input value={f.note} maxLength={160} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        <Field label="Tanggal"><Input type="datetime-local" value={f.at} onChange={(e) => setF({ ...f, at: e.target.value })} /></Field>
      </div>
    </Dialog>
  );
}
