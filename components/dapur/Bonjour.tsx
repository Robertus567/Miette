import { ArrowRight, CircleCheck } from "lucide-react";
import Link from "next/link";
import { cx, qtyUnit, rupiah, rupiahShort } from "@/lib/core/format";
import { clock, dayShort, longDate, ms, relDay, startOfDay, weekday, DAY } from "@/lib/core/time";
import type { Session } from "@/lib/server/auth";
import { getToday } from "@/lib/server/queries";
import { can } from "@/lib/core/perms";
import { Kop, Section } from "./Kop";

type Row = { at: number; title: string; sub: string; href: string; ink: string; late: boolean; tag: string };
const greet = (now: number) => {
  const h = Number(clock(now).slice(0, 2));
  return h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam";
};

export async function Bonjour({ s }: { s: Session }) {
  const now = Date.now();
  const d = await getToday(s);
  const endOf = startOfDay(now) + 1.5 * DAY;
  const rows: Row[] = [
    ...d.batches.map((b): Row => {
      const at = ms(b.status === "rencana" ? b.prep_start : b.status === "aduk" ? b.bake_start : b.bake_end);
      return { at, tag: b.status === "rencana" ? "Mulai aduk" : b.status === "aduk" ? "Masuk oven" : "Angkat dari oven", title: `${b.qty} ${b.name}`, sub: `${b.oven}${b.assignee ? `, oleh ${b.assignee.split(" ")[0]}` : ""}`, href: `/dapur/fournee?jadwal=${b.id}`, ink: "#c23f1c", late: at < now - 5 * 60_000 };
    }),
    ...d.orders.map((o): Row => ({ at: ms(o.due_at), tag: o.method === "antar" ? "Diantar" : "Diambil", title: `Pesanan ${o.customer}`, sub: o.items.map((i) => `${i.qty} ${i.name}`).join(", "), href: `/dapur/comptoir?pesanan=${o.id}`, ink: "#c22852", late: ms(o.due_at) < now })),
    ...d.tasks.filter((t) => t.due_at).map((t): Row => ({ at: ms(t.due_at!), tag: "Tenggat tugas", title: t.title, sub: t.detail || "Tugasmu", href: "/dapur/brigade", ink: "#6a4fc0", late: ms(t.due_at!) < now })),
  ].filter((r) => r.at < endOf).sort((a, b) => a.at - b.at);
  const max = Math.max(1, ...d.days.map((x) => x.n));
  const mind = [
    ...(d.low.length ? [{ href: "/dapur/garde-manger", ink: "#3f7a34", t: `${d.low.length} bahan perlu dibeli`, s: d.low.slice(0, 3).map((i) => `${i.name} ${i.stock > 0.001 ? `sisa ${qtyUnit(i.stock, i.unit)}` : "habis"}`).join(", ") }] : []),
    ...(d.urgent.length ? [{ href: "/dapur/derniere-miette", ink: "#8c4a5c", t: `${d.urgent.reduce((a, l) => a + l.qty, 0)} roti mendekati batas segar`, s: d.urgent.slice(0, 3).map((l) => `${l.qty} ${l.name}`).join(", ") }] : []),
    ...(d.orders.some((o) => o.items.some((i) => i.missing)) && can(s, "fournee.kelola") ? [{ href: "/dapur/fournee", ink: "#c23f1c", t: "Ada pesanan yang belum masuk jadwal oven", s: "Buka Fournée untuk menjadwalkannya sekaligus." }] : []),
    ...(d.orders.some((o) => o.status === "baru") ? [{ href: "/dapur/comptoir", ink: "#c22852", t: `${d.orders.filter((o) => o.status === "baru").length} pesanan baru menunggu diterima`, s: d.orders.filter((o) => o.status === "baru").slice(0, 3).map((o) => o.customer).join(", ") }] : []),
  ];
  const facts = [
    { l: "Pesanan berjalan", v: String(d.orders.length), show: can(s, "comptoir.lihat"), href: "/dapur/comptoir" },
    { l: "Uang masuk hari ini", v: rupiahShort(d.money?.masuk ?? 0), show: !!d.money, href: "/dapur/caisse" },
    { l: "Roti di etalase", v: String(d.shelf), show: can(s, "vitrine.lihat"), href: "/dapur/vitrine" },
    { l: "Roti selamat, 30 hari", v: String(d.saved), show: can(s, "sisa.kelola"), href: "/dapur/derniere-miette" },
    { l: "Tugasmu", v: String(d.tasks.length), show: !s.isOwner, href: "/dapur/brigade" },
  ].filter((f) => f.show);
  return (
    <>
      <Kop k="bonjour" note={`${greet(now)}, ${s.name.split(" ")[0]}. ${longDate(now)}.`} />
      <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        {facts.map((f) => (
          <Link key={f.l} href={f.href} className="kartu px-4 py-3.5 transition-colors hover:border-bleu-400 @3xl:px-5">
            <span className="block leading-snug text-mute">{f.l}</span>
            <span className="judul angka mt-1 block text-[clamp(1.6rem,1.2rem+1.6vw,2.2rem)]">{f.v}</span>
          </Link>
        ))}
      </div>
      <div className="mt-7 grid items-start gap-7 @4xl:grid-cols-[1.35fr_1fr]">
        <Section title="Garis waktu" sub="Semua yang harus terjadi sampai besok siang, urut jam.">
          {rows.length ? (
            <ol className="relative grid gap-2.5 before:absolute before:top-3 before:bottom-3 before:left-[4.62rem] before:w-[3px] before:rounded before:bg-line">
              {rows.slice(0, 14).map((r, i) => {
                const newDay = i > 0 && relDay(r.at, now) !== relDay(rows[i - 1].at, now);
                return (
                  <li key={`${r.href}${r.tag}${i}`}>
                    {newDay && <p className="mt-2 mb-2 ml-[5.9rem] font-semibold text-mute">{relDay(r.at, now)}</p>}
                    <Link href={r.href} className="group grid grid-cols-[3.7rem_auto_1fr] items-start gap-x-3">
                      <span className={cx("angka pt-3 text-right font-semibold", r.late && "text-framboise-600")}>{clock(r.at)}</span>
                      <span className="z-10 mt-[1.05rem] size-4 rounded-[5px] border-[3px] border-milk" style={{ background: r.ink }} />
                      <span className="kartu block px-4 py-3 transition-colors group-hover:border-bleu-400">
                        <span className="flex flex-wrap items-center gap-x-2 font-semibold leading-snug"><span style={{ color: r.ink }}>{r.tag}</span>{r.late && <span className="rounded-md bg-rose-50 px-2 text-framboise-600">Terlewat</span>}</span>
                        <span className="block font-semibold leading-snug">{r.title}</span>
                        <span className="line-clamp-2 leading-snug text-mute">{r.sub}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="kartu flex items-center gap-4 p-5"><CircleCheck size={34} className="shrink-0 text-pistache" /><p>Belum ada yang menunggu. Saat pesanan atau jadwal oven masuk, urutannya muncul di sini.</p></div>
          )}
        </Section>
        <div className="grid gap-7">
          <Section title="Perlu dilihat">
            {mind.length ? (
              <ul className="grid gap-2.5">
                {mind.map((m) => (
                  <li key={m.href + m.t}><Link href={m.href} className="kartu group flex items-center gap-3 overflow-hidden pr-4 hover:border-bleu-400"><span className="w-2 self-stretch" style={{ background: m.ink }} /><span className="min-w-0 flex-1 py-3.5"><span className="block font-semibold leading-snug">{m.t}</span><span className="block leading-snug text-mute">{m.s}</span></span><ArrowRight size={20} className="shrink-0 text-mute group-hover:text-bleu" /></Link></li>
                ))}
              </ul>
            ) : <p className="kartu p-5">Bahan aman, roti segar, dan semua pesanan sudah terjadwal.</p>}
          </Section>
          {d.money && (
            <Section title="Tujuh hari terakhir" sub={`Uang masuk ${rupiah(d.days.reduce((a, x) => a + x.n, 0))}`}>
              <div className="kartu grid h-52 grid-cols-7 items-end gap-2 px-4 pt-5 pb-3">
                {d.days.map((x, i) => (
                  <div key={x.d} className="flex h-full flex-col items-center justify-end gap-1.5" title={`${relDay(x.d, now)}: ${rupiah(x.n)}`}>
                    <span className="angka text-[0.92rem] whitespace-nowrap text-mute">{x.n ? rupiahShort(x.n).replace("Rp", "") : "0"}</span>
                    <span className={cx("w-full max-w-10 rounded-t-lg", i === 6 ? "bg-beurre-400" : "bg-bleu-200")} style={{ height: `${Math.max(3, (x.n / max) * 68)}%` }} />
                    <span className="text-[0.98rem] font-medium">{dayShort(weekday(ms(`${x.d}T12:00:00+07:00`)))}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}
        </div>
      </div>
    </>
  );
}
