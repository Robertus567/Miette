"use client";
import { Banknote, ClipboardPaste, MessageCircle, Pencil, Plus, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Hours } from "@/lib/core/hours";
import { cx, rupiah, waLink } from "@/lib/core/format";
import type { ChatDraft } from "@/lib/core/parseChat";
import { HOUR, ago, ms, relDay, clock, when, whenIn } from "@/lib/core/time";
import type { MemberLite, MyCash, Order, SellItem } from "@/lib/server/queries";
import { assignOrderTask, cancelOrder, payOrder, setOrderStatus } from "@/lib/actions/orders";
import { Badge, Button, Confirm, Dialog, Empty, Field, Img, Input, Segment, Select, Switch, useAct, type Tone } from "@/components/ui";
import { Bayar, type Cara } from "./Bayar";
import { useMe } from "./ctx";
import { Kasir } from "./Kasir";
import { Kop } from "./Kop";
import { PesananForm, TempelChat } from "./PesananForm";

const STEP = { baru: "Baru", diproses: "Diproses", siap: "Siap diambil", selesai: "Selesai", batal: "Batal" } as const;
const TONE: Record<Order["status"], Tone> = { baru: "kuning", diproses: "biru", siap: "hijau", selesai: "abu", batal: "merah" };
const SOURCE = { website: "website", chat: "chat", manual: "catatan toko", kasir: "kasir" } as const;
const NEXT: Partial<Record<Order["status"], { to: "diproses" | "siap" | "selesai"; label: string }>> = { baru: { to: "diproses", label: "Terima pesanan" }, diproses: { to: "siap", label: "Roti siap diambil" }, siap: { to: "selesai", label: "Sudah diambil pembeli" } };

function readiness(o: Order): { tone: Tone; text: string } | null {
  if (!["baru", "diproses"].includes(o.status)) return null;
  const it = o.items.filter((i) => !i.surplus && i.productId);
  const n = (k: "missing" | "late" | "coming") => it.reduce((a, i) => a + i[k], 0);
  if (n("missing")) return { tone: "merah", text: `${n("missing")} roti belum dijadwalkan` };
  if (n("late")) return { tone: "merah", text: `${n("late")} roti selesai terlambat` };
  if (n("coming")) return { tone: "bara", text: `${n("coming")} roti sedang dibuat` };
  return it.length ? { tone: "hijau", text: "Roti lengkap di etalase" } : null;
}

export function Pesanan({ active, past, items, members, hours, shopName, cash, openId }: { active: Order[]; past: Order[]; items: SellItem[]; members: MemberLite[]; hours: Hours; shopName: string; cash: MyCash | null; openId: string | null }) {
  const me = useMe();
  const router = useRouter();
  const [tab, setTab] = useState<"baru" | "diproses" | "siap" | "riwayat">(active.some((o) => o.status === "baru") ? "baru" : "diproses");
  const [open, setOpen] = useState<string | null>(openId);
  const [form, setForm] = useState<{ order?: Order; draft?: ChatDraft } | null>(null);
  const [till, setTill] = useState(false);
  const [paste, setPaste] = useState(false);
  useEffect(() => { if (openId) setOpen(openId); }, [openId]);
  const detail = [...active, ...past].find((o) => o.id === open) ?? null;
  const close = () => { setOpen(null); if (openId) router.replace("/dapur/pesanan", { scroll: false }); };
  const cols = (["baru", "diproses", "siap"] as const).map((s) => ({ s, list: active.filter((o) => o.status === s) }));
  return (
    <>
      <Kop k="comptoir" note={active.length ? `${active.length} pesanan berjalan` : "Belum ada pesanan berjalan"}>
        {me.can("comptoir.bayar") && <Button look="mentega" onClick={() => setTill(true)}><Banknote size={20} />Kasir</Button>}
        {me.can("comptoir.kelola") && <><Button look="garis" onClick={() => setPaste(true)}><ClipboardPaste size={20} />Tempel chat</Button><Button onClick={() => setForm({})}><Plus size={20} />Pesanan baru</Button></>}
      </Kop>
      {cash && cash.n > 0 && <p className="mb-4 rounded-2xl bg-[#e5f5f3] px-5 py-3 leading-snug">Uang yang kamu terima hari ini: <b className="angka font-semibold whitespace-nowrap">tunai {rupiah(cash.tunai)}</b>, <span className="angka whitespace-nowrap">QRIS {rupiah(cash.qris)}</span>, <span className="angka whitespace-nowrap">transfer {rupiah(cash.transfer)}</span>.</p>}
      <div className="@4xl:hidden"><Segment full label="Tahap pesanan" tone="#c22852" value={tab} onChange={setTab} options={[...cols.map((c) => ({ value: c.s, label: c.s === "siap" ? "Siap" : STEP[c.s], count: c.list.length })), { value: "riwayat" as const, label: "Riwayat" }]} /></div>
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
              <span className="min-w-[11rem] flex-1 leading-snug"><b className="font-semibold">{o.customer}</b><span className="line-clamp-2 text-mute">{o.items.map((i) => `${i.qty} ${i.name}`).join(", ")}</span></span>
              <span className="text-mute" suppressHydrationWarning>{ago(o.completed_at ?? o.created_at)}</span><Badge tone={TONE[o.status]}>{STEP[o.status]}</Badge>{o.status !== "batal" && o.paid < o.total && <Badge tone="kuning">Belum lunas</Badge>}<span className="angka w-28 text-right font-semibold">{rupiah(o.total)}</span>
            </button></li>
          ))}
        </ul>
      ) : <div className="mt-4"><Empty img="/stasiun/comptoir.webp?v=2" title="Belum ada riwayat">Pesanan yang selesai atau batal tersimpan di sini.</Empty></div>}

      {detail && <Detail key={detail.id} o={detail} onClose={close} members={members} shopName={shopName} onEdit={(o) => { close(); setForm({ order: o }); }} />}
      {form && <PesananForm key={form.order?.id ?? "baru"} order={form.order} draft={form.draft} items={items} hours={hours} shopName={shopName} onClose={() => setForm(null)} onSaved={(id) => { setForm(null); setTab("diproses"); setOpen(id); }} />}
      {till && <Kasir items={items} onClose={() => setTill(false)} />}
      {paste && <TempelChat onClose={() => setPaste(false)} onDraft={(d) => { setPaste(false); setForm({ draft: d }); }} />}
    </>
  );
}

const paidTone = (o: Order): Tone => (o.paid >= o.total ? "hijau" : "kuning");
const paidText = (o: Order) => (o.paid >= o.total ? "Lunas" : o.paid ? `Kurang ${rupiah(o.total - o.paid)}` : `Belum bayar ${rupiah(o.total)}`);

function Card({ o, onOpen, canMove }: { o: Order; onOpen: () => void; canMove: boolean }) {
  const { busy, go } = useAct();
  const r = readiness(o), next = NEXT[o.status], late = ms(o.due_at) < Date.now();
  // Langkah yang masih perlu keputusan (roti kurang, belum lunas) dibuka dulu rinciannya.
  const ask = (next?.to === "siap" && r && r.tone !== "hijau") || (next?.to === "selesai" && o.paid < o.total);
  return (
    <article className="kartu overflow-hidden">
      <button type="button" onClick={onOpen} className="block w-full px-4 pt-3.5 pb-3 text-left hover:bg-bleu-50">
        <span className="flex items-start justify-between gap-3"><span className="min-w-0"><span className="block truncate text-lg font-semibold leading-snug">{o.customer}</span><span className="block text-mute">{o.code}, dari {SOURCE[o.source]}</span></span><span suppressHydrationWarning className={cx("angka shrink-0 rounded-xl px-2.5 py-1 text-right leading-tight font-semibold", late ? "bg-rose-50 text-framboise-600" : "bg-bleu-50")}><span className="block text-[1.2rem]">{clock(o.due_at)}</span><span className="block text-[0.95rem] font-medium">{late ? "Terlewat" : relDay(o.due_at)}</span></span></span>
        <span className="mt-2 block border-t border-dashed border-line-deep pt-2 leading-snug">{o.items.slice(0, 4).map((i) => <span key={i.id} className="flex gap-2"><b className="angka w-8 shrink-0 font-semibold">{i.qty}</b><span className="min-w-0">{i.name}{i.surplus && " (hemat)"}</span></span>)}{o.items.length > 4 && <span className="text-mute">dan {o.items.length - 4} lainnya</span>}</span>
        <span className="mt-2.5 flex flex-wrap items-center gap-1.5">{r && <Badge tone={r.tone}>{r.text}</Badge>}<Badge tone={paidTone(o)}>{paidText(o)}</Badge></span>
      </button>
      {canMove && next && <div className="border-t border-line p-2"><Button look="lembut" size="sm" busy={busy} className="w-full" onClick={() => (ask ? onOpen() : go(() => setOrderStatus(o.id, next.to)))}>{next.label}</Button></div>}
    </article>
  );
}

function Detail({ o, onClose, members, shopName, onEdit }: { o: Order; onClose: () => void; members: MemberLite[]; shopName: string; onEdit: (o: Order) => void }) {
  const me = useMe();
  const router = useRouter();
  const { busy, go } = useAct();
  const [mode, setMode] = useState<"" | "bayar" | "tugas" | "batal" | "langsung">("");
  const [amount, setAmount] = useState(0);
  const [how, setHow] = useState<Cara>("tunai");
  const [got, setGot] = useState<{ full: boolean; back: number } | null>(null);
  const [leave, setLeave] = useState(false);
  const [refund, setRefund] = useState(true);
  const [who, setWho] = useState("");
  const [job, setJob] = useState("");
  const left = o.total - o.paid, next = NEXT[o.status], live = ["baru", "diproses", "siap"].includes(o.status), move = me.can("comptoir.kelola"), take = me.can("comptoir.bayar");
  const r = readiness(o);
  const short = o.items.filter((i) => !i.surplus && i.productId && i.missing + i.coming + i.late > 0);
  const text = o.status === "siap" ? `Halo ${o.customer}, pesanan ${o.code} di ${shopName} sudah siap. Bisa diambil ${whenIn(o.due_at)}. Terima kasih.` : `Halo ${o.customer}, ini dari ${shopName} soal pesanan ${o.code}.`;
  const paying = mode === "bayar" && left > 0, unsaved = paying && amount > 0;
  const close = () => (unsaved ? setLeave(true) : onClose());
  const step = () => {
    if (!next) return;
    if (next.to === "siap" && short.length) return setMode("langsung");
    if (next.to === "selesai" && left > 0 && take && mode !== "bayar") { setAmount(0); return setMode("bayar"); }
    go(() => setOrderStatus(o.id, next.to), () => { setMode(""); if (next.to === "selesai") onClose(); });
  };
  const foot = paying ? <>
    <Button look="garis" className="mr-auto" onClick={() => { setMode(""); setAmount(0); }}>Kembali</Button>
    {o.status === "siap" && move && !amount && <Button look="garis" busy={busy} onClick={() => go(() => setOrderStatus(o.id, "selesai"), onClose)}>Serahkan, tagih nanti</Button>}
    <Button busy={busy} disabled={!amount} onClick={() => go(() => payOrder(o.id, amount, how), (d) => { setGot(d); setMode(""); setAmount(0); })}>{amount >= left ? "Simpan, lunas" : "Simpan uang muka"}</Button>
  </> : live && move ? <>
    <Button look="bahaya" onClick={() => setMode(mode === "batal" ? "" : "batal")} className="mr-auto">Batalkan</Button>
    {o.status === "siap" && <Button look="garis" busy={busy} onClick={() => go(() => setOrderStatus(o.id, "diproses"))}>Belum siap</Button>}
    {next && <Button busy={busy} onClick={step}>{next.label}</Button>}
  </> : undefined;
  return (
    <Dialog open onClose={close} tone="#c22852" title={paying ? `Pembayaran ${o.customer}` : o.customer} sub={`${o.code}, dari ${SOURCE[o.source]}, ${ago(o.created_at)}`} wide={!paying} foot={foot}>
      {paying ? (
        <>
          {o.status === "siap" && <p className="mb-4 rounded-xl bg-beurre-50 px-4 py-3 leading-snug">Pesanan ini belum lunas. Terima dulu uangnya, atau serahkan sekarang dan tagih nanti.</p>}
          {o.paid > 0 && <p className="mb-3 text-mute">Total {rupiah(o.total)}, sudah dibayar {rupiah(o.paid)}.</p>}
          <Bayar bill={left} amount={amount} onAmount={setAmount} method={how} onMethod={setHow} partial />
          {unsaved && <p className="mt-3 font-medium text-beurre-700">Belum disimpan. Tekan tombol simpan di bawah.</p>}
        </>
      ) : <>
        {got && <div role="status" className="mb-5 rounded-2xl bg-pistache-50 p-4 text-pistache-700"><b className="font-semibold">{got.full ? "Pembayaran tersimpan, sudah lunas." : "Uang muka tersimpan."}</b>{got.back > 0 && <p className="judul angka text-3xl">Kembalian {rupiah(got.back)}</p>}</div>}
        <div className="grid gap-5 sm:grid-cols-[1.35fr_1fr]">
          <div>
            <div className="mb-3 flex flex-wrap gap-1.5"><Badge tone={TONE[o.status]}>{STEP[o.status]}</Badge>{r && <Badge tone={r.tone}>{r.text}</Badge>}</div>
            <ul className="grid gap-2">
              {o.items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 rounded-2xl border border-line p-2.5">
                  {i.productId ? <Img src={i.image} size={56} className="size-14 shrink-0 rounded-xl bg-bleu-50 object-contain" /> : <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-beurre-50 text-beurre-700"><Pencil size={22} /></span>}
                  <div className="min-w-0 flex-1 leading-snug"><p className="font-semibold">{i.qty} {i.name}</p>{i.note && <p className="text-mute">{i.note}</p>}{!i.productId ? <p className="text-mute">Pesanan khusus</p> : i.surplus ? <p className="text-mute">Roti hemat, sudah disisihkan</p> : live && o.status !== "siap" && <p className="text-mute">{[i.shelf && `${i.shelf} di etalase`, i.coming && `${i.coming} sedang dibuat`, i.late && `${i.late} selesai terlambat`, i.missing && `${i.missing} belum dijadwalkan`].filter(Boolean).join(", ")}</p>}</div>
                  <span className="angka shrink-0 font-semibold">{rupiah(i.price * i.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 grid gap-1 rounded-2xl bg-milk p-4">
              <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd className="angka">{rupiah(o.total)}</dd></div>
              {o.paid > 0 && <div className="flex justify-between"><dt className="text-mute">Sudah dibayar</dt><dd className="angka">{rupiah(o.paid)}</dd></div>}
              {left > 0 ? <div className="flex justify-between font-semibold text-framboise-600"><dt>{o.paid ? "Sisa tagihan" : "Belum dibayar"}</dt><dd className="angka">{rupiah(left)}</dd></div> : <div className="font-semibold text-pistache-700">Lunas</div>}
            </dl>
          </div>
          <div className="grid content-start gap-3">
            <div className="rounded-2xl bg-rose-50 p-4"><p className="text-mute">Diambil</p><p className="judul text-2xl" suppressHydrationWarning>{when(o.due_at)}</p></div>
            {o.note && <div className="rounded-2xl border border-line p-4"><p className="text-mute">Catatan pembeli</p><p className="leading-snug">{o.note}</p></div>}
            {o.status !== "batal" && left > 0 && take && <Button look="mentega" onClick={() => { setGot(null); setAmount(0); setMode("bayar"); }}><Banknote size={20} />Terima pembayaran</Button>}
            {o.phone && <a href={waLink(o.phone, text)} target="_blank" rel="noopener" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-pistache-50 px-4 text-center font-semibold text-pistache-700 hover:bg-pistache-100"><MessageCircle size={20} />WhatsApp {o.phone}</a>}
            {["baru", "diproses"].includes(o.status) && move && <Button look="garis" onClick={() => onEdit(o)}><Pencil size={19} />Ubah pesanan</Button>}
            {live && me.can("brigade.atur") && <Button look="garis" onClick={() => { setJob(`Siapkan pesanan ${o.customer}`); setMode(mode === "tugas" ? "" : "tugas"); }}><UserPlus size={20} />Bagi tugas</Button>}
            {o.tasks.length > 0 && <ul className="rounded-2xl border border-line p-4 leading-snug">{o.tasks.map((t, i) => <li key={i}>{t.title}<span className="text-mute">, {t.name?.split(" ")[0] ?? "belum ada yang mengerjakan"}, {t.status === "beres" ? "beres" : t.status === "jalan" ? "dikerjakan" : "menunggu"}</span></li>)}</ul>}
          </div>
        </div>
      </>}
      {mode === "tugas" && (
        <form className="mt-5 grid gap-3 rounded-2xl border-2 border-bleu-200 p-4" onSubmit={(e) => { e.preventDefault(); go(() => assignOrderTask({ orderId: o.id, title: job, detail: o.items.map((i) => `${i.qty} ${i.name}`).join(", "), assigneeId: who, dueAt: ms(o.due_at) - HOUR / 2 }), () => setMode("")); }}>
          <Field label="Tugas"><Input value={job} onChange={(e) => setJob(e.target.value)} maxLength={120} required /></Field>
          <Field label="Dikerjakan oleh" hint="Tenggatnya setengah jam sebelum pesanan diambil."><Select value={who} onChange={(e) => setWho(e.target.value)} required><option value="">Pilih anggota</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.title})</option>)}</Select></Field>
          <Button type="submit" busy={busy} className="justify-self-end">Bagikan tugas</Button>
        </form>
      )}
      {mode === "langsung" && short.length > 0 && (
        <div className="mt-5 grid gap-3 rounded-2xl border-2 border-beurre bg-beurre-50 p-4">
          <p className="font-semibold">Di etalase masih kurang {short.map((i) => `${i.missing + i.coming + i.late} ${i.name}`).join(", ")}</p>
          <p className="leading-snug text-mute">Selesaikan dulu di Jadwal Produksi supaya stoknya cocok. Bila rotinya memang sudah jadi, pilih “Rotinya sudah jadi” dan bahan dipotong sesuai resep.</p>
          <div className="flex flex-wrap justify-end gap-2">{me.can("fournee.lihat") && <Button look="garis" onClick={() => router.push("/dapur/jadwal")}>Buka Jadwal Produksi</Button>}<Button busy={busy} onClick={() => go(() => setOrderStatus(o.id, "siap", true), () => setMode(""))}>Rotinya sudah jadi</Button></div>
        </div>
      )}
      {mode === "batal" && (
        <div className="mt-5 grid gap-3 rounded-2xl border-2 border-rose-100 bg-rose-50 p-4">
          <p className="font-semibold">Batalkan pesanan {o.code}?</p>
          <p className="leading-snug text-mute">{o.status === "siap" ? "Roti yang sudah disisihkan kembali ke etalase." : "Jadwal membuat rotinya tidak ikut terhapus. Batalkan juga di Jadwal Produksi bila tidak diperlukan."}</p>
          {o.paid > 0 && (take ? <Switch on={refund} onChange={setRefund} label={`Kembalikan uang ${rupiah(o.paid)}`} hint="Dicatat sebagai uang keluar di Keuangan." /> : <p className="leading-snug">Uang {rupiah(o.paid)} yang sudah dibayar perlu dikembalikan oleh orang yang memegang kasir.</p>)}
          <Button look="bahaya" className="justify-self-end !bg-framboise !text-white" busy={busy} onClick={() => go(() => cancelOrder(o.id, take && refund && o.paid > 0), onClose)}>Ya, batalkan</Button>
        </div>
      )}
      <Confirm open={leave} onClose={() => setLeave(false)} yes="Tutup tanpa simpan" title="Pembayaran belum disimpan" onYes={onClose}>Uang {rupiah(amount)} yang kamu ketik belum tercatat. Kembali dan tekan simpan bila uangnya sudah diterima.</Confirm>
    </Dialog>
  );
}
