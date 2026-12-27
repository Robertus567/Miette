import { ArrowRight, CircleCheck } from "lucide-react";
import Link from "next/link";
import { cx, qtyUnit, rupiahShort } from "@/lib/core/format";
import { clock, DAY, longDate, MIN, ms, relDay, startOfDay } from "@/lib/core/time";
import type { Session } from "@/lib/server/auth";
import { getToday } from "@/lib/server/queries";
import { can } from "@/lib/core/perms";
import { Kop, Section } from "./Kop";

type Row = { at: number; title: string; sub: string; href: string; ink: string; late: boolean; tag: string };
const greet = (now: number) => {
  const h = Number(clock(now).slice(0, 2));
  return h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam";
};

export async function HariIni({ s }: { s: Session }) {
  const now = Date.now();
  const d = await getToday(s);
  const endOf = startOfDay(now) + 1.5 * DAY;
  const see = (p: Parameters<typeof can>[1]) => can(s, p);
  const rows: Row[] = [
    ...d.batches.map((b): Row => {
      const at = ms(b.status === "rencana" ? b.prep_start : b.status === "aduk" ? b.bake_start : b.bake_end);
      const tag = b.status === "rencana" ? "Mulai buat" : b.status === "panggang" ? "Angkat dari oven" : b.oven ? "Masuk oven" : "Selesaikan";
      return { at, tag, title: `${b.qty} ${b.name}`, sub: [b.oven ?? "Tanpa oven", b.assignee && `oleh ${b.assignee.split(" ")[0]}`].filter(Boolean).join(", "), href: `/dapur/jadwal?jadwal=${b.id}`, ink: "#c23f1c", late: at < now - 5 * MIN };
    }),
    ...d.orders.map((o): Row => ({ at: ms(o.due_at), tag: "Diambil", title: `Pesanan ${o.customer}`, sub: o.items.map((i) => `${i.qty} ${i.name}`).join(", "), href: `/dapur/pesanan?pesanan=${o.id}`, ink: "#c22852", late: ms(o.due_at) < now })),
    ...d.tasks.filter((t) => t.due_at).map((t): Row => ({ at: ms(t.due_at!), tag: "Tugasmu", title: t.title, sub: t.detail, href: "/dapur/tim", ink: "#6a4fc0", late: ms(t.due_at!) < now })),
  ].filter((r) => r.at < endOf).sort((a, b) => a.at - b.at);
  const fresh = d.orders.filter((o) => o.status === "baru"), missing = d.orders.some((o) => o.items.some((i) => i.missing));
  const pcs = (l: { qty: number }[]) => l.reduce((a, x) => a + x.qty, 0);
  const mind = [
    fresh.length > 0 && { href: "/dapur/pesanan", ink: "#c22852", t: `${fresh.length} pesanan baru belum diterima`, s: fresh.slice(0, 3).map((o) => o.customer).join(", ") },
    d.replan > 0 && { href: "/dapur/jadwal", ink: "#c23f1c", t: `${d.replan} jadwal perlu diatur ulang`, s: "Jam mulainya terlewat atau ovennya bertabrakan." },
    missing && see("fournee.kelola") && { href: "/dapur/jadwal", ink: "#c23f1c", t: "Ada pesanan yang belum dijadwalkan", s: "Saran jamnya sudah siap di Jadwal Produksi." },
    d.stopped.length > 0 && see("sisa.kelola") && { href: "/dapur/roti-sisa", ink: "#8c4a5c", t: `${pcs(d.stopped)} roti berhenti dijual`, s: `${d.stopped.slice(0, 3).map((l) => `${l.qty} ${l.name}`).join(", ")}. Donasikan atau olah lagi.` },
    d.low.length > 0 && { href: "/dapur/stok", ink: "#3f7a34", t: `${d.low.length} bahan perlu dibeli`, s: d.low.slice(0, 3).map((i) => `${i.name} ${i.stock > 0.001 ? `sisa ${qtyUnit(i.stock, i.unit)}` : "habis"}`).join(", ") },
  ].filter((x) => x !== false);
  const facts = [
    { l: "Pesanan berjalan", v: String(d.orders.length), show: see("comptoir.lihat"), href: "/dapur/pesanan" },
    { l: "Roti di etalase", v: String(d.shelf), show: see("vitrine.lihat"), href: "/dapur/etalase" },
    { l: "Sedang didiskon", v: String(d.cheap), show: see("sisa.kelola"), href: "/dapur/roti-sisa" },
    { l: "Uang masuk hari ini", v: rupiahShort(d.money?.masuk ?? 0), show: !!d.money, href: "/dapur/keuangan" },
    { l: "Tugasmu", v: String(d.tasks.length), show: !s.isOwner, href: "/dapur/tim" },
  ].filter((f) => f.show).slice(0, 4);
  return (
    <>
      <Kop k="bonjour" note={`${greet(now)}, ${s.name.split(" ")[0]}. ${longDate(now)}.`} />
      {mind.length > 0 && (
        <Section title="Perlu dilihat" className="mb-8">
          <ul className="grid gap-2.5 @3xl:grid-cols-2">
            {mind.map((m) => (
              <li key={m.t}><Link href={m.href} className="kartu group flex h-full items-center gap-3 overflow-hidden pr-4 hover:border-bleu-400"><span className="w-2 self-stretch" style={{ background: m.ink }} /><span className="min-w-0 flex-1 py-3.5"><span className="block font-semibold leading-snug">{m.t}</span><span className="block leading-snug text-mute">{m.s}</span></span><ArrowRight size={20} className="shrink-0 text-mute group-hover:text-bleu" /></Link></li>
            ))}
          </ul>
        </Section>
      )}
      <div className="grid items-start gap-8 @4xl:grid-cols-[1.7fr_1fr]">
        <Section title="Urutan kerja" sub="Dari sekarang sampai besok siang.">
          {rows.length ? (
            <ol className="relative grid gap-2.5 before:absolute before:top-3 before:bottom-3 before:left-[4.62rem] before:w-[3px] before:rounded before:bg-line">
              {rows.slice(0, 12).map((r, i) => {
                const newDay = i > 0 && relDay(r.at, now) !== relDay(rows[i - 1].at, now);
                return (
                  <li key={`${r.href}${r.tag}${i}`}>
                    {newDay && <p className="mt-2 mb-2 ml-[5.9rem] font-semibold text-mute">{relDay(r.at, now)}</p>}
                    <Link href={r.href} className="group grid grid-cols-[3.7rem_auto_minmax(0,1fr)] items-start gap-x-3">
                      <span className={cx("angka pt-3 text-right font-semibold", r.late && "text-framboise-600")}>{clock(r.at)}</span>
                      <span className="z-10 mt-[1.05rem] size-4 rounded-[5px] border-[3px] border-milk" style={{ background: r.ink }} />
                      <span className="kartu block px-4 py-3 transition-colors group-hover:border-bleu-400">
                        <span className="flex flex-wrap items-center gap-x-2 font-semibold leading-snug"><span style={{ color: r.ink }}>{r.tag}</span>{r.late && <span className="rounded-md bg-rose-50 px-2 text-framboise-600">Terlewat</span>}</span>
                        <span className="block font-semibold leading-snug">{r.title}</span>
                        {r.sub && <span className="line-clamp-2 leading-snug text-mute">{r.sub}</span>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="kartu flex items-center gap-4 p-5"><CircleCheck size={34} className="shrink-0 text-pistache" /><p>Belum ada yang harus dikerjakan. Pesanan dan jadwal yang masuk akan berurutan di sini.</p></div>
          )}
        </Section>
        {facts.length > 0 && <Section title="Sekilas toko">
          <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-1">{facts.map((f) => (
            <Link key={f.l} href={f.href} className="kartu px-4 py-3.5 transition-colors hover:border-bleu-400 @4xl:flex @4xl:items-center @4xl:justify-between @4xl:gap-3">
              <span className="block leading-snug text-mute">{f.l}</span>
              <span className="judul angka block text-[1.7rem]">{f.v}</span>
            </Link>
          ))}</div>
        </Section>}
      </div>
    </>
  );
}
