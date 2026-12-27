"use client";
import { AlarmClock, CalendarPlus, Flame, Hand, Moon, Timer, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { cx } from "@/lib/core/format";
import { DAY, HOUR, MIN, clock, duration, fromLocalInput, minuteOfDay, ms, relDay, startOfDay, toLocalInput, when } from "@/lib/core/time";
import type { Batch, MemberLite, Oven } from "@/lib/server/queries";
import type { Suggestion } from "@/lib/server/services/oven";
import { addExtraBatch, batchCancel, batchDone, batchMove, batchStep, previewSlot, scheduleSuggested } from "@/lib/actions/kitchen";
import { Badge, Button, Dialog, Empty, Field, Img, Input, NumberInput, Select, Stepper, Switch, useAct, useNow, type Tone } from "@/components/ui";
import { useMe } from "./ctx";
import { Kop, Section } from "./Kop";

const STATE: Record<Batch["status"], { label: string; tone: Tone; bg: string; line: string }> = {
  rencana: { label: "Direncanakan", tone: "biru", bg: "#dce6fb", line: "#2f4fb5" },
  aduk: { label: "Diaduk dan istirahat", tone: "kuning", bg: "#ffefc0", line: "#d79a10" },
  panggang: { label: "Di dalam oven", tone: "bara", bg: "#ffd5c4", line: "#dd4f27" },
  selesai: { label: "Selesai", tone: "hijau", bg: "#d7ebcf", line: "#5e9b4e" },
};
const first = (n: string | null) => n?.split(" ")[0] ?? "Belum ada";
const mmss = (t: number) => { const s = Math.max(0, Math.round(Math.abs(t) / 1000)); const h = Math.floor(s / 3600); return `${h ? `${h}.` : ""}${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}.${String(s % 60).padStart(2, "0")}`; };

export function Fournee({ now0, batches, ovens, members, products, hours, need, openId }: { now0: number; batches: Batch[]; ovens: Oven[]; members: MemberLite[]; products: { id: string; name: string; tray: number; recipe: boolean }[]; hours: [string, string]; need: Suggestion[]; openId: string | null }) {
  const me = useMe();
  const router = useRouter();
  const edit = me.can("fournee.kelola");
  const now = useNow(1000, now0) || now0;
  const [day, setDay] = useState(0);
  const [open, setOpen] = useState<string | null>(openId);
  const [extra, setExtra] = useState(false);
  const [who, setWho] = useState("");
  const { busy, go } = useAct();
  useEffect(() => { if (openId) { setOpen(openId); const b = batches.find((x) => x.id === openId); if (b) setDay(Math.min(6, Math.max(0, Math.round((startOfDay(b.bake_start) - startOfDay(now0)) / DAY)))); } }, [openId]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = batches.filter((b) => b.status === "aduk" || b.status === "panggang" || (b.status === "rencana" && ms(b.prep_start) < now + 2 * HOUR));
  const sel = batches.find((b) => b.id === open) ?? null;
  const t0 = startOfDay(now0) + day * DAY;
  const today = batches.filter((b) => ms(b.bake_end) > t0 && ms(b.bake_start) < t0 + DAY);
  const late = need.filter((n) => n.late);
  const close = () => { setOpen(null); if (openId) router.replace("/dapur/fournee", { scroll: false }); };
  return (
    <>
      <Kop k="fournee" note={live.length ? `${live.length} adonan perlu perhatian dalam 2 jam ini` : "Oven sedang tenang"}>{edit && <Button onClick={() => setExtra(true)}><CalendarPlus size={20} />Panggang tambahan</Button>}</Kop>

      {need.length > 0 && (
        <section className="mb-7 overflow-hidden rounded-[22px] border-2 border-beurre bg-beurre-50">
          <div className="p-5 @2xl:p-6">
            <h2 className="judul judul-3">Pesanan butuh {need.length} kali panggang</h2>
            <p className="mt-1 max-w-[62ch] text-mute">Dihitung mundur dari jam ambil. Pesanan roti yang sama pada hari yang sama digabung menjadi satu adonan.</p>
            <ul className="mt-4 grid gap-2">
              {need.map((n, i) => (
                <li key={`${n.key}${i}`} className="grid items-center gap-x-4 gap-y-1 rounded-2xl bg-white px-4 py-3 @2xl:grid-cols-[1.2fr_1fr_1fr_auto]">
                  <span className="leading-snug"><b className="angka font-semibold">{n.qty} {n.name}</b><span className="block text-mute">{n.orders} pesanan, {n.trays} loyang</span></span>
                  <span className="leading-snug"><span className="text-mute">Mulai aduk </span><span className="angka font-semibold @2xl:block" suppressHydrationWarning>{when(n.prepStart, now0)}</span></span>
                  <span className="leading-snug"><span className="text-mute">{n.oven} </span><span className="angka font-semibold @2xl:block">{clock(n.bakeStart)} sampai {clock(n.bakeEnd)}</span></span>
                  <span className="flex flex-wrap gap-1.5">{n.overnight && <Badge tone="abu"><Moon size={15} />Istirahat semalam</Badge>}{n.late && <Badge tone="merah"><TriangleAlert size={15} />Terlambat {duration((n.readyAt - n.dueAt) / MIN)}</Badge>}</span>
                </li>
              ))}
            </ul>
            {late.length > 0 && <p className="mt-3 leading-snug font-medium text-framboise-600">{late.length} adonan tidak sempat selesai sebelum jam ambil. Kabari pembelinya, atau jadwalkan dan antar menyusul.</p>}
            {edit && <div className="mt-4 flex flex-wrap items-end gap-3"><Field label="Dikerjakan oleh" className="min-w-52"><Select value={who} onChange={(e) => setWho(e.target.value)}><option value="">Belum ditentukan</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field><Button busy={busy} onClick={() => go(() => scheduleSuggested([...new Set(need.map((n) => n.key))], who || null))}>Masukkan semua ke jadwal</Button></div>}
          </div>
        </section>
      )}

      {live.length > 0 && (
        <Section title="Sedang berjalan" className="mb-8">
          <div className="grid gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">{live.map((b) => <LiveCard key={b.id} b={b} now={now} edit={edit} onOpen={() => setOpen(b.id)} />)}</div>
        </Section>
      )}

      <Section title="Jadwal oven" sub="Balok muda adalah waktu mengaduk dan istirahat. Balok pekat adalah waktu di dalam oven.">
        <div className="gulir-x mb-3 flex gap-1.5">{Array.from({ length: 7 }, (_, i) => { const t = startOfDay(now0) + i * DAY; const n = batches.filter((b) => ms(b.bake_start) >= t && ms(b.bake_start) < t + DAY).length; return <button key={i} type="button" aria-pressed={day === i} onClick={() => setDay(i)} className={cx("min-h-12 shrink-0 rounded-xl px-4 text-left leading-tight font-semibold", day === i ? "bg-braise-700 text-white" : "bg-white text-ink hover:bg-braise-50")}>{relDay(t, now0)}<span className={cx("block text-[0.94rem] font-medium", day === i ? "text-white/85" : "text-mute")}>{n ? `${n} panggang` : "Kosong"}</span></button>; })}</div>
        {ovens.length ? <Gantt key={day} t0={t0} now={now} ovens={ovens} list={batches.filter((b) => ms(b.bake_end) > t0 && ms(b.prep_start) < t0 + DAY)} hours={hours} onOpen={setOpen} /> : <Empty img="/stasiun/fournee.webp" title="Belum ada oven">Tambahkan oven di Pengaturan supaya jadwal bisa dihitung.</Empty>}
        {today.length > 0 && (
          <ul className="kartu mt-4 divide-y divide-line overflow-hidden">
            {today.map((b) => (
              <li key={b.id}><button type="button" onClick={() => setOpen(b.id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-bleu-50">
                <Img src={b.image} size={48} className="size-12 rounded-xl bg-bleu-50 object-contain" />
                <span className="min-w-40 flex-1 leading-snug"><b className="font-semibold">{b.good_qty ?? b.qty} {b.name}</b><span className="block text-mute">{b.oven}, {first(b.assignee)}</span></span>
                <span className="angka leading-snug"><span className="text-mute">Aduk {clock(b.prep_start)}, </span>oven {clock(b.bake_start)} sampai {clock(b.bake_end)}</span>
                <Badge tone={STATE[b.status].tone}>{STATE[b.status].label}</Badge>
              </button></li>
            ))}
          </ul>
        )}
      </Section>
      {sel && <BatchDialog key={sel.id} b={sel} ovens={ovens} members={members} edit={edit} onClose={close} now={now} />}
      {extra && <Extra products={products} members={members} onClose={() => setExtra(false)} />}
    </>
  );
}

function LiveCard({ b, now, edit, onOpen }: { b: Batch; now: number; edit: boolean; onOpen: () => void }) {
  const { busy, go } = useAct();
  const proofEnd = ms(b.bake_start);
  const goal = b.status === "rencana" ? ms(b.prep_start) : b.status === "aduk" ? proofEnd : ms(b.bake_end);
  const from = b.status === "panggang" ? ms(b.bake_start) : b.status === "aduk" ? ms(b.prep_start) : goal - 2 * HOUR;
  const left = goal - now, over = left < 0;
  const pct = Math.min(100, Math.max(0, ((now - from) / Math.max(1, goal - from)) * 100));
  const label = b.status === "rencana" ? "Mulai aduk" : b.status === "aduk" ? "Masuk oven" : "Angkat";
  const st = STATE[b.status];
  return (
    <article className="kartu flex flex-col overflow-hidden" style={over ? { borderColor: st.line } : undefined}>
      <button type="button" onClick={onOpen} className="flex flex-1 items-center gap-3 p-4 text-left">
        <Img src={b.image} size={76} className="size-[4.6rem] shrink-0 rounded-2xl object-contain" />
        <span className="min-w-0 flex-1 leading-snug"><b className="block font-semibold">{b.qty} {b.name}</b><span className="block text-mute">{b.oven}, {b.bake_temp}°C, {first(b.assignee)}</span><span className="mt-1.5 inline-block"><Badge tone={st.tone}>{st.label}</Badge></span></span>
      </button>
      <div className="px-4 pb-2" suppressHydrationWarning>
        <div className="flex items-baseline justify-between gap-2"><span className="text-mute">{label} {clock(goal)}</span><span className={cx("judul angka text-2xl", over && "text-framboise-600")} suppressHydrationWarning>{over ? "+" : ""}{mmss(left)}</span></div>
        <div className="mt-1 h-2.5 overflow-hidden rounded-md bg-line"><div className="h-full rounded-md" style={{ width: `${pct}%`, background: st.line }} suppressHydrationWarning /></div>
      </div>
      {edit && <div className="p-3 pt-2">
        {b.status === "rencana" && <Button className="w-full" look="mentega" busy={busy} onClick={() => go(() => batchStep(b.id, "aduk"))}><Hand size={19} />Mulai aduk</Button>}
        {b.status === "aduk" && <Button className="w-full" busy={busy} onClick={() => go(() => batchStep(b.id, "panggang"))}><Flame size={19} />Masukkan ke oven</Button>}
        {b.status === "panggang" && <Button className="w-full" look={over ? "utama" : "lembut"} onClick={onOpen}><Timer size={19} />Angkat dari oven</Button>}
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
  const [f, setF] = useState({ oven: b.oven_id, start: toLocalInput(b.bake_start), qty: b.qty, who: b.assignee_id ?? "" });
  const [drop, setDrop] = useState(false);
  const [restore, setRestore] = useState(true);
  const movable = b.status === "rencana" || b.status === "aduk";
  const early = b.status === "panggang" && now < ms(b.bake_end) - MIN;
  const steps = [["Mulai aduk", b.prep_start], ["Masuk oven", b.bake_start], ["Angkat", b.bake_end], ["Dingin, siap jual", b.ready_at]] as const;
  return (
    <Dialog open onClose={onClose} wide tone="#c23f1c" title={`${b.qty} ${b.name}`} sub={`${b.oven}, ${b.trays} loyang, ${b.bake_temp}°C selama ${b.bake_min} menit`}
      foot={edit && b.status !== "selesai" ? <>
        <Button look="bahaya" className="mr-auto" onClick={() => setDrop(!drop)}>Batalkan jadwal</Button>
        {movable && <Button look="garis" busy={busy} onClick={() => go(() => batchMove(b.id, f.oven, fromLocalInput(f.start) ?? 0, f.qty, f.who || null), onClose)}>Simpan perubahan</Button>}
        {b.status === "rencana" && <Button look="mentega" busy={busy} onClick={() => go(() => batchStep(b.id, "aduk"), onClose)}><Hand size={19} />Mulai aduk</Button>}
        {b.status === "aduk" && <Button busy={busy} onClick={() => go(() => batchStep(b.id, "panggang"), onClose)}><Flame size={19} />Masukkan ke oven</Button>}
        {b.status === "panggang" && <Button busy={busy} onClick={() => go(() => batchDone(b.id, good), onClose)}>Angkat dan masukkan Vitrine</Button>}
      </> : undefined}>
      <ol className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">{steps.map(([l, t], i) => <li key={l} className="rounded-2xl px-3.5 py-3" style={{ background: ["#ffefc0", "#ffd5c4", "#ffe3d8", "#d7ebcf"][i] }}><span className="block leading-snug">{l}</span><b className="judul angka text-2xl">{clock(t)}</b><span className="block text-[0.98rem]" suppressHydrationWarning>{relDay(t)}</span></li>)}</ol>
      {b.overnight && b.status !== "selesai" && <p className="mb-4 rounded-xl bg-bleu-50 px-4 py-3 leading-snug">Adonan ini dibuat malam sebelumnya lalu diistirahatkan di kulkas, supaya bisa langsung dipanggang pagi hari.</p>}
      {b.status === "panggang" && edit && (
        <div className="rounded-2xl border-2 border-beurre bg-beurre-50 p-4">
          {early && <p className="mb-3 font-medium"><AlarmClock size={18} className="mr-1.5 inline" />Masih {duration((ms(b.bake_end) - now) / MIN)} sebelum waktunya.</p>}
          <div className="flex flex-wrap items-center justify-between gap-3"><span><b className="block font-semibold">Berapa yang layak jual?</b><span className="text-mute">Sisanya dicatat sebagai gagal panggang.</span></span><Stepper label="roti layak jual" value={good} max={b.qty} onChange={setGood} /></div>
        </div>
      )}
      {movable && edit && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Oven"><Select value={f.oven} onChange={(e) => setF({ ...f, oven: e.target.value })}>{ovens.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.trays} loyang)</option>)}</Select></Field>
          <Field label="Masuk oven"><Input type="datetime-local" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
          <Field label="Jumlah" hint={b.status === "aduk" ? "Adonan sudah dibuat, jumlahnya tetap." : `Satu loyang berisi ${b.pcs_per_tray}.`}><NumberInput value={f.qty} min={1} max={500} disabled={b.status === "aduk"} onChange={(n) => setF({ ...f, qty: Math.round(n) })} unit="buah" /></Field>
          <Field label="Dikerjakan oleh"><Select value={f.who} onChange={(e) => setF({ ...f, who: e.target.value })}><option value="">Belum ditentukan</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
        </div>
      )}
      {(b.status === "selesai" || !edit) && <p className="text-mute">Dikerjakan oleh {b.assignee ?? "siapa pun yang bertugas"}.{b.good_qty !== null && ` ${b.good_qty} dari ${b.qty} layak jual.`}</p>}
      {drop && (
        <div className="mt-5 grid gap-3 rounded-2xl bg-rose-50 p-4">
          <p className="font-semibold">Batalkan panggangan ini?</p>
          {b.status === "aduk" && <Switch on={restore} onChange={setRestore} label="Bahan masih bisa dipakai" hint="Nyalakan bila adonan belum benar-benar dicampur. Bahannya dikembalikan ke rak." />}
          {b.status === "panggang" && <p className="text-mute">Roti di dalam oven akan dicatat sebagai gagal panggang.</p>}
          <Button className="justify-self-end !bg-framboise !text-white" busy={busy} onClick={() => go(() => batchCancel(b.id, restore), onClose)}>Ya, batalkan</Button>
        </div>
      )}
    </Dialog>
  );
}

function Extra({ products, members, onClose }: { products: { id: string; name: string; tray: number; recipe: boolean }[]; members: MemberLite[]; onClose: () => void }) {
  const { busy, go } = useAct();
  const [f, setF] = useState({ product: products[0]?.id ?? "", qty: products[0]?.tray ?? 12, ready: toLocalInput(Math.ceil((Date.now() + 5 * HOUR) / (30 * MIN)) * 30 * MIN), who: "" });
  const [plan, setPlan] = useState<Suggestion[] | null>(null);
  const p = products.find((x) => x.id === f.product);
  const change = (x: Partial<typeof f>) => { setF({ ...f, ...x }); setPlan(null); };
  const ready = fromLocalInput(f.ready) ?? 0;
  if (!products.length) return <Dialog open onClose={onClose} title="Belum ada produk"><p className="text-mute">Tambahkan produk dan resepnya di Vitrine lebih dulu.</p></Dialog>;
  return (
    <Dialog open onClose={onClose} tone="#c23f1c" title="Panggang tambahan" sub="Untuk mengisi etalase. Miette mencarikan celah oven yang kosong."
      foot={plan ? <><Button look="garis" onClick={() => setPlan(null)}>Ubah lagi</Button><Button busy={busy} onClick={() => go(() => addExtraBatch(f.product, f.qty, ready, f.who || null), onClose)}>Masukkan jadwal</Button></> : <Button busy={busy} disabled={!ready || !f.qty} onClick={() => go(() => previewSlot(f.product, f.qty, ready), setPlan)}>Carikan celah</Button>}>
      {!plan ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Produk" className="sm:col-span-2"><Select value={f.product} onChange={(e) => change({ product: e.target.value, qty: products.find((x) => x.id === e.target.value)?.tray ?? 12 })}>{products.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
          <Field label="Jumlah" hint={`Satu loyang berisi ${p?.tray}.`}><NumberInput value={f.qty} max={500} onChange={(n) => change({ qty: Math.round(n) })} unit="buah" /></Field>
          <Field label="Siap jual paling lambat"><Input type="datetime-local" value={f.ready} onChange={(e) => change({ ready: e.target.value })} /></Field>
          <Field label="Dikerjakan oleh" className="sm:col-span-2"><Select value={f.who} onChange={(e) => change({ who: e.target.value })}><option value="">Belum ditentukan</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
          {p && !p.recipe && <p className="rounded-xl bg-beurre-50 px-4 py-3 leading-snug sm:col-span-2">Resep {p.name} masih kosong, jadi stok bahan tidak akan berkurang saat diaduk.</p>}
        </div>
      ) : (
        <ul className="grid gap-2">{plan.map((l, i) => <li key={i} className="rounded-2xl bg-braise-50 p-4 leading-snug"><b className="text-lg font-semibold">{l.qty} {l.name}</b> di {l.oven}<span className="mt-1 block">Aduk {when(l.prepStart).toLowerCase()}, masuk oven {clock(l.bakeStart)}, siap jual {when(l.readyAt).toLowerCase()}.</span>{l.late && <span className="mt-1 block font-semibold text-framboise-600">Tidak ada celah sebelum jam yang kamu minta. Ini yang paling cepat.</span>}</li>)}</ul>
      )}
    </Dialog>
  );
}
