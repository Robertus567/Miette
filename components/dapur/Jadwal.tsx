"use client";
import { ArrowRight, CalendarPlus, Flame, Hand, MessageCircle, RefreshCw, Snowflake, Timer, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { cx, num, waLink } from "@/lib/core/format";
import { whyTime } from "@/lib/core/oven";
import { DAY, HOUR, MIN, clock, duration, fromLocalInput, minuteOfDay, ms, relDay, startOfDay, toLocalInput, when, whenIn } from "@/lib/core/time";
import type { Advice, Batch, MemberLite, Oven } from "@/lib/server/queries";
import type { Move, Suggestion } from "@/lib/server/services/oven";
import { addExtraBatch, batchCancel, batchDone, batchMove, batchStep, previewSlot, scheduleSuggested, useNewPlan as applyNewPlan } from "@/lib/actions/kitchen";
import { TigaJam } from "@/components/TigaJam";
import { Badge, Button, Dialog, Empty, Field, Img, Input, NumberInput, Segment, Select, Stepper, Switch, useAct, useNow, type Tone } from "@/components/ui";
import { useMe } from "./ctx";
import { Kop, Section } from "./Kop";

const STATE: Record<Batch["status"], { label: string; tone: Tone; bg: string; line: string }> = {
  rencana: { label: "Belum mulai", tone: "biru", bg: "#dce6fb", line: "#2f4fb5" },
  aduk: { label: "Sedang disiapkan", tone: "kuning", bg: "#ffefc0", line: "#d79a10" },
  panggang: { label: "Di dalam oven", tone: "bara", bg: "#ffd5c4", line: "#dd4f27" },
  selesai: { label: "Selesai", tone: "hijau", bg: "#d7ebcf", line: "#5e9b4e" },
};
const first = (n: string | null) => n?.split(" ")[0] ?? "belum ditentukan";
const mmss = (t: number) => { const s = Math.max(0, Math.round(Math.abs(t) / 1000)); const h = Math.floor(s / 3600); return `${h ? `${h}.` : ""}${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}.${String(s % 60).padStart(2, "0")}`; };
type Item = { id: string; name: string; tray: number; bakes: boolean; recipe: boolean };

const Kabari = ({ name, phone, text }: { name: string; phone: string; text: string }) => phone ? <a href={waLink(phone, text)} target="_blank" rel="noopener" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-pistache-50 px-3.5 font-semibold text-pistache-700 hover:bg-pistache-100"><MessageCircle size={18} />Kabari {name}</a> : <span className="text-mute">{name} belum punya nomor WhatsApp</span>;

export function Jadwal({ now0, batches, ovens, members, products, hours, need, replan, advice, shopName, openId }: { now0: number; batches: Batch[]; ovens: Oven[]; members: MemberLite[]; products: Item[]; hours: [string, string]; need: Suggestion[]; replan: Move[]; advice: Advice[]; shopName: string; openId: string | null }) {
  const me = useMe();
  const router = useRouter();
  const edit = me.can("fournee.kelola");
  const now = useNow(1000, now0) || now0;
  const [day, setDay] = useState(0);
  const [open, setOpen] = useState<string | null>(openId);
  const [extra, setExtra] = useState<{ id?: string; qty?: number } | null>(null);
  const [plan, setPlan] = useState(false);
  const [who, setWho] = useState("");
  const [view, setView] = useState<"daftar" | "oven">("daftar");
  const { busy, go } = useAct();
  useEffect(() => { if (openId) { setOpen(openId); const b = batches.find((x) => x.id === openId); if (b) setDay(Math.min(6, Math.max(0, Math.round((startOfDay(b.prep_start) - startOfDay(now0)) / DAY)))); } }, [openId]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = batches.filter((b) => b.status === "aduk" || b.status === "panggang" || (b.status === "rencana" && ms(b.prep_start) < now + 2 * HOUR));
  const sel = batches.find((b) => b.id === open) ?? null;
  const t0 = startOfDay(now0) + day * DAY;
  const list = batches.filter((b) => ms(b.ready_at) > t0 && ms(b.prep_start) < t0 + DAY).sort((a, b) => ms(a.prep_start) - ms(b.prep_start));
  const close = () => { setOpen(null); if (openId) router.replace("/dapur/jadwal", { scroll: false }); };
  const bakes = (id: string) => products.find((p) => p.id === id)?.bakes ?? true;
  return (
    <>
      <Kop k="fournee" note={live.length ? `${live.length} roti perlu dikerjakan dalam 2 jam ini` : "Tidak ada yang mendesak"}>{edit && <><Button look="garis" onClick={() => setPlan(true)}>Saran isi etalase</Button><Button onClick={() => setExtra({})}><CalendarPlus size={20} />Tambah jadwal</Button></>}</Kop>

      {replan.length > 0 && edit && (
        <section className="mb-6 rounded-[22px] border-2 border-framboise/30 bg-rose-50 p-5 @2xl:p-6">
          <h2 className="judul judul-3 flex items-center gap-2"><RefreshCw size={22} />{replan.length} jadwal perlu diatur ulang</h2>
          <p className="mt-1 max-w-[62ch] text-mute">Jam mulainya sudah lewat atau ovennya bertabrakan. Miette sudah mencarikan jam baru. Periksa dulu sebelum dipakai.</p>
          <ul className="mt-4 grid gap-2">
            {replan.map((m, i) => (
              <li key={`${m.id}${i}`} className="rounded-2xl bg-white px-4 py-3 leading-snug">
                <p className="font-semibold">{m.after.qty} {m.name} <span className="font-normal text-mute">{m.why === "lewat" ? "jam mulainya terlewat" : "ovennya bertabrakan"}</span></p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1" suppressHydrationWarning><span className="text-mute line-through">Mulai {when(m.before.start, now0)}, siap {clock(m.before.ready)}</span><ArrowRight size={17} className="shrink-0" /><b className="font-semibold">Mulai {when(m.after.prepStart, now0)}, siap {clock(m.after.readyAt)}{m.after.oven && `, ${m.after.oven}`}</b></p>
                {m.buyers.length > 0 && <div className="mt-2 flex flex-wrap items-center gap-2"><Badge tone="merah"><TriangleAlert size={15} />Lewat jam ambil</Badge>{m.buyers.map((b) => <Kabari key={b.code} name={b.customer} phone={b.phone} text={`Halo ${b.customer}, ${m.name} untuk pesanan ${b.code} di ${shopName} baru siap ${whenIn(m.after.readyAt)}. Mohon maaf, apakah berkenan diambil jam itu?`} />)}</div>}
              </li>
            ))}
          </ul>
          <Button className="mt-4" busy={busy} onClick={() => go(() => applyNewPlan())}>Pakai jadwal baru</Button>
        </section>
      )}

      {need.length > 0 && (
        <section className="mb-7 rounded-[22px] border-2 border-beurre bg-beurre-50 p-5 @2xl:p-6">
          <h2 className="judul judul-3">Saran jadwal untuk pesanan</h2>
          <p className="mt-1 max-w-[62ch] text-mute">Jamnya dihitung mundur dari jam ambil pembeli, sesuai waktu tiap menu dan oven yang kosong.</p>
          <ul className="mt-4 grid gap-2.5 @3xl:grid-cols-2">
            {need.map((n, i) => {
              const why = whyTime(n, bakes(n.productId));
              return (
                <li key={`${n.key}${i}`} className="flex flex-col gap-2.5 rounded-2xl bg-white p-4 leading-snug">
                  <p><b className="text-lg font-semibold">{n.qty} {n.name}</b><span className="block text-mute" suppressHydrationWarning>Untuk {n.orders.map((o) => o.customer).join(", ")}, diambil {whenIn(n.due ?? n.dueAt, now0)}</span></p>
                  <TigaJam start={n.prepStart} bake={n.ovenId ? n.bakeStart : null} ready={n.readyAt} now={now0} />
                  <p className="text-mute">{n.oven && `${n.oven}, ${n.trays} loyang. `}{why}</p>
                  {n.late && <div className="flex flex-wrap items-center gap-2"><Badge tone="merah"><TriangleAlert size={15} />Terlambat {duration((n.readyAt - n.dueAt) / MIN)}</Badge>{n.orders.map((o) => <Kabari key={o.id} name={o.customer} phone={o.phone} text={`Halo ${o.customer}, ${n.name} untuk pesanan ${o.code} di ${shopName} baru siap ${whenIn(n.readyAt)}. Mohon maaf, apakah berkenan diambil jam itu?`} />)}</div>}
                </li>
              );
            })}
          </ul>
          {edit && <div className="mt-4 flex flex-wrap items-end gap-3"><Field label="Dikerjakan oleh" className="min-w-52"><Select value={who} onChange={(e) => setWho(e.target.value)}><option value="">Tentukan nanti</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field><Button busy={busy} onClick={() => go(() => scheduleSuggested([...new Set(need.map((n) => n.key))], who || null))}>Pakai saran ini</Button></div>}
        </section>
      )}

      {live.length > 0 && (
        <Section title="Kerjakan sekarang" className="mb-8">
          <div className="grid gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">{live.map((b) => <LiveCard key={b.id} b={b} now={now} edit={edit} onOpen={() => setOpen(b.id)} />)}</div>
        </Section>
      )}

      <Section title="Jadwal seminggu" right={<Segment label="Bentuk jadwal" tone="#b23a16" value={view} onChange={setView} options={[{ value: "daftar", label: "Daftar" }, { value: "oven", label: "Per oven" }]} />}>
        <div className="gulir-x mb-3 flex gap-1.5">{Array.from({ length: 7 }, (_, i) => { const t = startOfDay(now0) + i * DAY; const n = batches.filter((b) => ms(b.ready_at) > t && ms(b.prep_start) < t + DAY).length; return <button key={i} type="button" aria-pressed={day === i} onClick={() => setDay(i)} className={cx("min-h-12 shrink-0 rounded-xl px-4 py-1.5 text-left leading-tight font-semibold", day === i ? "bg-braise-700 text-white" : "bg-white text-ink hover:bg-braise-50")}>{relDay(t, now0)}<span className={cx("block text-[0.94rem] font-medium", day === i ? "text-white/85" : "text-mute")}>{n ? `${n} jadwal` : "Kosong"}</span></button>; })}</div>
        {view === "oven" ? (ovens.length ? <><p className="mb-2 text-mute">Warna muda berarti menyiapkan adonan, warna pekat berarti di dalam oven.</p><Gantt key={day} t0={t0} now={now} ovens={ovens} list={batches.filter((b) => b.oven_id && ms(b.bake_end) > t0 && ms(b.prep_start) < t0 + DAY)} hours={hours} onOpen={setOpen} /></> : <Empty img="/stasiun/fournee.webp?v=2" title="Belum ada oven">Tambahkan oven di Pengaturan supaya jadwal bisa dihitung.</Empty>)
          : list.length > 0 ? (
          <ul className="kartu divide-y divide-line overflow-hidden">
            {list.map((b) => (
              <li key={b.id}><button type="button" onClick={() => setOpen(b.id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 text-left hover:bg-bleu-50">
                <Img src={b.image} size={48} className="size-12 rounded-xl bg-bleu-50 object-contain" />
                <span className="min-w-40 flex-1 leading-snug"><b className="font-semibold">{b.good_qty ?? b.qty} {b.name}</b><span className="block text-mute">Dikerjakan {first(b.assignee)}</span></span>
                <span className="angka flex flex-wrap gap-x-3 leading-snug" suppressHydrationWarning><span><span className="text-mute">Mulai </span>{ms(b.prep_start) < t0 ? when(b.prep_start, now0) : clock(b.prep_start)}</span>{b.oven && <span><span className="text-mute">Oven </span>{clock(b.bake_start)}</span>}<span><span className="text-mute">Siap </span>{clock(b.ready_at)}</span></span>
                <Badge tone={STATE[b.status].tone}>{STATE[b.status].label}</Badge>
              </button></li>
            ))}
          </ul>
        ) : <p className="rounded-2xl border-2 border-dashed border-line-deep px-5 py-8 text-center text-mute">Belum ada jadwal di hari ini. Saran muncul sendiri saat ada pesanan masuk.</p>}
      </Section>
      {sel && <BatchDialog key={sel.id} b={sel} ovens={ovens} members={members} edit={edit} onClose={close} now={now} />}
      {extra && <Extra products={products} members={members} init={extra} now0={now0} onClose={() => setExtra(null)} />}
      <Dialog open={plan} onClose={() => setPlan(false)} wide tone="#c23f1c" title="Saran isi etalase" sub="Berapa roti yang sebaiknya dibuat besok, dari penjualan 14 hari terakhir.">
        {advice.length ? <ul className="grid gap-2.5">{advice.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line p-3"><Img src={a.image} size={60} className="size-15 shrink-0 object-contain" /><span className="min-w-44 flex-1 leading-snug"><b className="font-semibold">{a.name}</b><span className="block text-mute">Rata-rata laku {num(a.sold)} sehari{Math.round(a.left) >= 1 ? `, sisa ${num(a.left)}` : ", hampir tidak bersisa"}</span></span><span className="whitespace-nowrap"><b className="judul angka text-2xl font-normal">{a.advice}</b> buah</span><Button size="sm" look="lembut" onClick={() => { setPlan(false); setExtra({ id: a.id, qty: a.advice }); }}>Jadwalkan</Button></li>))}</ul> : <Empty img="/stasiun/vitrine.webp?v=2" title="Data belum cukup">Setelah ada roti yang terjual, sarannya muncul di sini.</Empty>}
      </Dialog>
    </>
  );
}

function LiveCard({ b, now, edit, onOpen }: { b: Batch; now: number; edit: boolean; onOpen: () => void }) {
  const { busy, go } = useAct();
  const cold = !b.oven_id;
  const goal = b.status === "rencana" ? ms(b.prep_start) : b.status === "aduk" ? ms(b.bake_start) : ms(b.bake_end);
  const from = b.status === "panggang" ? ms(b.bake_start) : b.status === "aduk" ? ms(b.prep_start) : goal - 2 * HOUR;
  const left = goal - now, over = left < 0;
  const pct = Math.min(100, Math.max(0, ((now - from) / Math.max(1, goal - from)) * 100));
  const label = b.status === "rencana" ? "Mulai" : b.status === "panggang" ? "Angkat" : cold ? "Selesai" : "Masuk oven";
  const st = STATE[b.status];
  return (
    <article className="kartu flex flex-col overflow-hidden" style={over ? { borderColor: st.line } : undefined}>
      <button type="button" onClick={onOpen} className="flex flex-1 items-center gap-3 p-4 text-left">
        <Img src={b.image} size={76} className="size-[4.6rem] shrink-0 rounded-2xl object-contain" />
        <span className="min-w-0 flex-1 leading-snug"><b className="block font-semibold">{b.qty} {b.name}</b><span className="block text-mute">{b.oven ? `${b.oven}, ${b.bake_temp}°C` : "Tanpa oven"}{b.assignee && `, ${first(b.assignee)}`}</span><span className="mt-1.5 inline-block"><Badge tone={st.tone}>{st.label}</Badge></span></span>
      </button>
      <div className="px-4 pb-2" suppressHydrationWarning>
        <div className="flex items-baseline justify-between gap-2"><span className="text-mute">{label} {clock(goal)}</span><span className={cx("judul angka text-2xl", over && "text-framboise-600")} suppressHydrationWarning>{over ? "Lewat " : ""}{mmss(left)}</span></div>
        <div className="mt-1 h-2.5 overflow-hidden rounded-md bg-line"><div className="h-full rounded-md" style={{ width: `${pct}%`, background: st.line }} suppressHydrationWarning /></div>
      </div>
      {edit && <div className="p-3 pt-2">
        {b.status === "rencana" && <Button className="w-full" look="mentega" busy={busy} onClick={() => go(() => batchStep(b.id, "aduk"))}><Hand size={19} />Mulai buat</Button>}
        {b.status === "aduk" && !cold && <Button className="w-full" busy={busy} onClick={() => go(() => batchStep(b.id, "panggang"))}><Flame size={19} />Masukkan ke oven</Button>}
        {(b.status === "panggang" || (b.status === "aduk" && cold)) && <Button className="w-full" look={over ? "utama" : "lembut"} onClick={onOpen}><Timer size={19} />{cold ? "Sudah jadi" : "Angkat dari oven"}</Button>}
      </div>}
    </article>
  );
}

function Gantt({ t0, now, ovens, list, hours, onOpen }: { t0: number; now: number; ovens: Oven[]; list: Batch[]; hours: [string, string]; onOpen: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const m = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
  const from = Math.max(0, Math.floor(Math.min(m(hours[0]), ...list.map((b) => (ms(b.bake_start) >= t0 ? (ms(b.bake_start) - t0) / MIN : 1440))) / 60) - 1), to = Math.min(24, Math.ceil(m(hours[1]) / 60) + 1);
  const W = 92, x = (t: number) => ((t - t0) / HOUR - from) * W, full = (to - from) * W;
  const isToday = now >= t0 && now < t0 + DAY;
  useEffect(() => {
    const at = isToday ? now : list.length ? Math.min(...list.map((b) => Math.max(t0, ms(b.prep_start)))) : t0 + m(hours[0]) * MIN;
    box.current?.scrollTo({ left: Math.max(0, x(at) - 90) });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Adonan yang waktunya bertumpuk ditaruh pada baris berbeda.
  const rows = useMemo(() => ovens.map((o) => {
    const lanes: number[] = [];
    const items = list.filter((b) => b.oven_id === o.id).sort((a, b) => ms(a.prep_start) - ms(b.prep_start)).map((b) => {
      const s = Math.min(ms(b.prep_start), ms(b.bake_start));
      let l = lanes.findIndex((e) => e <= s);
      if (l < 0) l = lanes.push(0) - 1;
      lanes[l] = Math.max(ms(b.bake_end), s + 1.9 * HOUR);
      return { b, l };
    });
    return { o, items, n: Math.max(1, lanes.length) };
  }), [ovens, list]);
  const H = 58;
  return (
    <div className="kartu flex overflow-hidden">
      <div className="z-10 w-[6.6rem] shrink-0 border-r border-line bg-white @2xl:w-36">
        <div className="h-10 border-b border-line" />
        {rows.map(({ o, n }) => <div key={o.id} className="flex flex-col justify-center border-b border-line px-3 leading-tight last:border-0 @2xl:px-4" style={{ height: n * H + 14 }}><b className="font-semibold">{o.name}</b><span className="text-mute">{o.trays} loyang</span></div>)}
      </div>
      <div ref={box} className="gulir relative min-w-0 flex-1 overflow-x-auto" tabIndex={0} aria-label="Garis waktu oven">
        <div className="relative" style={{ width: full }}>
          <div className="flex h-10 border-b border-line">{Array.from({ length: to - from }, (_, i) => <span key={i} className="angka shrink-0 border-l border-line pt-2 pl-2 text-[0.98rem] text-mute" style={{ width: W }}>{String(from + i).padStart(2, "0")}.00</span>)}</div>
          {rows.map(({ o, items, n }) => (
            <div key={o.id} className="relative border-b border-line last:border-0" style={{ height: n * H + 14, backgroundImage: `repeating-linear-gradient(to right, var(--color-line) 0 1px, transparent 1px ${W}px)` }}>
              {items.map(({ b, l }) => {
                const s = STATE[b.status], a = Math.max(0, x(ms(b.prep_start))), c = x(ms(b.bake_start)), d = Math.max(c + 10, x(ms(b.bake_end)));
                return (
                  <button key={b.id} type="button" onClick={() => onOpen(b.id)} title={`${b.qty} ${b.name}, oven ${clock(b.bake_start)} sampai ${clock(b.bake_end)}`} className="absolute flex h-[50px] items-center rounded-[10px] text-left outline-offset-0 hover:z-10 hover:brightness-[.97]" style={{ top: 10 + l * H, left: a, width: Math.max(d - a, 40), background: s.bg }}>
                    <span className="absolute inset-y-0 rounded-[10px]" style={{ left: Math.max(0, c - a), width: Math.max(10, d - c), background: s.line }} />
                    <span className="pointer-events-none sticky left-2 z-10 ml-2 max-w-[11rem] rounded-md px-1.5 py-0.5 leading-tight whitespace-nowrap" style={{ background: s.bg }}><b className="block truncate text-[0.98rem] font-semibold">{b.qty} {b.name}</b><span className="angka block text-[0.92rem]">{clock(b.bake_start)}</span></span>
                  </button>
                );
              })}
            </div>
          ))}
          {isToday && minuteOfDay(now) / 60 > from && <span className="pointer-events-none absolute inset-y-0 w-0.5 bg-framboise" style={{ left: x(now) }} suppressHydrationWarning><span className="angka absolute top-1 left-1 rounded-md bg-framboise px-1.5 text-[0.95rem] font-semibold text-white" suppressHydrationWarning>{clock(now)}</span></span>}
        </div>
      </div>
    </div>
  );
}

function BatchDialog({ b, ovens, members, edit, onClose, now }: { b: Batch; ovens: Oven[]; members: MemberLite[]; edit: boolean; onClose: () => void; now: number }) {
  const { busy, go } = useAct();
  const [good, setGood] = useState(b.qty);
  const cold = !b.oven_id;
  const [f, setF] = useState({ oven: b.oven_id ?? "", start: toLocalInput(b.prep_start), qty: b.qty, who: b.assignee_id ?? "" });
  const [drop, setDrop] = useState(false);
  const [change, setChange] = useState(false);
  const [restore, setRestore] = useState(true);
  const movable = b.status === "rencana" || b.status === "aduk";
  const finishing = b.status === "panggang" || (b.status === "aduk" && cold);
  const early = b.status === "panggang" && now < ms(b.bake_end) - MIN;
  const start = fromLocalInput(f.start) ?? ms(b.prep_start), bake = start + b.prep_min * MIN, ready = bake + b.bake_min * MIN + (ms(b.ready_at) - ms(b.bake_end));
  return (
    <Dialog open onClose={onClose} wide tone="#c23f1c" title={`${b.good_qty ?? b.qty} ${b.name}`} sub={cold ? "Tidak memakai oven" : `${b.oven}, ${b.trays} loyang, ${b.bake_temp}°C selama ${b.bake_min} menit`}
      foot={edit && b.status !== "selesai" ? change ? <><Button look="garis" className="mr-auto" onClick={() => setChange(false)}>Kembali</Button><Button busy={busy} onClick={() => go(() => batchMove(b.id, cold ? null : f.oven, start, f.qty, f.who || null), onClose)}>Simpan perubahan</Button></> : <>
        <Button look="bahaya" className="mr-auto" onClick={() => setDrop(!drop)}>Batalkan jadwal</Button>
        {movable && <Button look="garis" onClick={() => setChange(true)}>Ubah</Button>}
        {b.status === "rencana" && <Button look="mentega" busy={busy} onClick={() => go(() => batchStep(b.id, "aduk"), onClose)}><Hand size={19} />Mulai buat</Button>}
        {b.status === "aduk" && !cold && <Button busy={busy} onClick={() => go(() => batchStep(b.id, "panggang"), onClose)}><Flame size={19} />Masukkan ke oven</Button>}
        {finishing && <Button busy={busy} onClick={() => go(() => batchDone(b.id, good), onClose)}>Simpan ke etalase</Button>}
      </> : undefined}>
      <TigaJam start={change ? start : ms(b.prep_start)} bake={cold ? null : change ? bake : ms(b.bake_start)} ready={change ? ready : ms(b.ready_at)} now={now} />
      {change ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Mulai menyiapkan" hint="Jam oven dan jam siap mengikuti sendiri."><Input type="datetime-local" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
          {!cold && <Field label="Oven"><Select value={f.oven} onChange={(e) => setF({ ...f, oven: e.target.value })}>{ovens.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.trays} loyang)</option>)}</Select></Field>}
          <Field label="Jumlah" hint={b.status === "aduk" ? "Adonan sudah dibuat, jumlahnya tetap." : cold ? undefined : `Satu loyang berisi ${b.pcs_per_tray}.`}><NumberInput value={f.qty} min={1} max={500} disabled={b.status === "aduk"} onChange={(n) => setF({ ...f, qty: Math.round(n) })} unit="buah" /></Field>
          <Field label="Dikerjakan oleh"><Select value={f.who} onChange={(e) => setF({ ...f, who: e.target.value })}><option value="">Belum ditentukan</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
        </div>
      ) : <>
        {b.overnight && b.status !== "selesai" && <p className="mt-4 flex gap-2.5 rounded-xl bg-bleu-50 px-4 py-3 leading-snug"><Snowflake size={20} className="mt-0.5 shrink-0" />Adonan dibuat malam sebelumnya, disimpan di kulkas, lalu dipanggang paginya.</p>}
        <p className="mt-4 text-mute">Dikerjakan oleh {b.assignee ?? "siapa pun yang bertugas"}.{b.due_at && ` Untuk pesanan yang diambil ${whenIn(b.due_at, now)}.`}{b.good_qty !== null && ` ${b.good_qty} dari ${b.qty} layak jual.`}</p>
        {finishing && edit && (
          <div className="mt-4 rounded-2xl border-2 border-beurre bg-beurre-50 p-4">
            {early && <p className="mb-3 font-medium">Masih {duration((ms(b.bake_end) - now) / MIN)} sebelum waktunya diangkat.</p>}
            <div className="flex flex-wrap items-center justify-between gap-3"><span><b className="block font-semibold">Berapa yang layak jual?</b><span className="text-mute">Sisanya dicatat sebagai gagal.</span></span><Stepper label="roti layak jual" value={good} max={b.qty} onChange={setGood} /></div>
          </div>
        )}
      </>}
      {drop && !change && (
        <div className="mt-5 grid gap-3 rounded-2xl bg-rose-50 p-4">
          <p className="font-semibold">Batalkan jadwal ini?</p>
          {b.status === "aduk" && <Switch on={restore} onChange={setRestore} label="Bahannya masih bisa dipakai" hint="Nyalakan bila belum dicampur. Bahannya dikembalikan ke Stok Bahan." />}
          {b.status === "panggang" && <p className="text-mute">Roti di dalam oven dicatat sebagai gagal.</p>}
          <Button className="justify-self-end !bg-framboise !text-white" busy={busy} onClick={() => go(() => batchCancel(b.id, restore), onClose)}>Ya, batalkan</Button>
        </div>
      )}
    </Dialog>
  );
}

function Extra({ products, members, init, now0, onClose }: { products: Item[]; members: MemberLite[]; init: { id?: string; qty?: number }; now0: number; onClose: () => void }) {
  const { busy, go } = useAct();
  const p0 = products.find((x) => x.id === init.id) ?? products[0];
  const [f, setF] = useState({ product: p0?.id ?? "", qty: init.qty ?? p0?.tray ?? 12, ready: toLocalInput(init.id ? startOfDay(now0) + DAY + 9 * HOUR : Math.ceil((now0 + 5 * HOUR) / (30 * MIN)) * 30 * MIN), who: "" });
  const [plan, setPlan] = useState<Suggestion[] | null>(null);
  const p = products.find((x) => x.id === f.product);
  const change = (x: Partial<typeof f>) => { setF({ ...f, ...x }); setPlan(null); };
  const ready = fromLocalInput(f.ready) ?? 0;
  if (!products.length) return <Dialog open onClose={onClose} title="Belum ada menu"><p className="text-mute">Tambahkan menu dan resepnya di Etalase & Menu lebih dulu.</p></Dialog>;
  return (
    <Dialog open onClose={onClose} tone="#c23f1c" title="Tambah jadwal" sub="Untuk mengisi etalase, di luar pesanan. Isi kapan rotinya harus siap, lalu Miette mencarikan jam mulainya."
      foot={plan ? <><Button look="garis" className="mr-auto" onClick={() => setPlan(null)}>Ubah lagi</Button><Button busy={busy} onClick={() => go(() => addExtraBatch(f.product, f.qty, ready, f.who || null), onClose)}>Masukkan ke jadwal</Button></> : <Button busy={busy} disabled={!ready || !f.qty} onClick={() => go(() => previewSlot(f.product, f.qty, ready), setPlan)}>Carikan jam</Button>}>
      {!plan ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Menu" className="sm:col-span-2"><Select value={f.product} onChange={(e) => change({ product: e.target.value, qty: products.find((x) => x.id === e.target.value)?.tray ?? 12 })}>{products.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
          <Field label="Jumlah" hint={p?.bakes ? `Satu loyang berisi ${p.tray}.` : "Menu ini tidak memakai oven."}><NumberInput value={f.qty} max={500} onChange={(n) => change({ qty: Math.round(n) })} unit="buah" /></Field>
          <Field label="Harus siap kapan"><Input type="datetime-local" value={f.ready} onChange={(e) => change({ ready: e.target.value })} /></Field>
          <Field label="Dikerjakan oleh" className="sm:col-span-2"><Select value={f.who} onChange={(e) => change({ who: e.target.value })}><option value="">Tentukan nanti</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
          {p && !p.recipe && <p className="rounded-xl bg-beurre-50 px-4 py-3 leading-snug sm:col-span-2">Resep {p.name} masih kosong, jadi stok bahan tidak akan berkurang saat dibuat.</p>}
        </div>
      ) : (
        <ul className="grid gap-3">{plan.map((l, i) => <li key={i} className="grid gap-2.5 rounded-2xl border border-line p-4 leading-snug"><b className="text-lg font-semibold">{l.qty} {l.name}{l.oven && <span className="font-normal text-mute"> di {l.oven}</span>}</b><TigaJam start={l.prepStart} bake={l.ovenId ? l.bakeStart : null} ready={l.readyAt} now={now0} />{l.late ? <p className="font-semibold text-framboise-600">Tidak sempat selesai sebelum jam yang kamu minta. Ini yang paling cepat.</p> : whyTime(l, p?.bakes) && <p className="text-mute">{whyTime(l, p?.bakes)}</p>}</li>)}</ul>
      )}
    </Dialog>
  );
}
