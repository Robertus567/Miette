import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Refresh } from "@/components/site/Refresh";
import { themeVars } from "@/components/site/theme";
import { rupiah, waLink } from "@/lib/core/format";
import { clock, relIn } from "@/lib/core/time";
import { publicStore } from "@/lib/server/store";
import { trackOrder } from "@/lib/server/queries";

export const metadata: Metadata = { title: { absolute: "Lacak pesanan" }, robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ slug: string; kode: string }> }) {
  const { slug, kode } = await params;
  const s = await publicStore(slug), o = s && (await trackOrder(s.shopId, kode));
  if (!s || !o) notFound();
  const { shop } = s.data;
  // Tahap ini dibaca dari jadwal oven, bukan ditebak dari waktu.
  const steps = [
    { t: "Pesanan masuk", d: "Toko sudah menerima daftar rotimu.", ok: true },
    { t: "Diterima toko", d: "Jam oven untuk rotimu sudah dihitung.", ok: ["diproses", "siap", "selesai"].includes(o.status) },
    { t: "Dipanggang", d: "Adonan masuk oven sesuai jam ambilmu.", ok: o.baking || ["siap", "selesai"].includes(o.status) },
    { t: o.method === "antar" ? "Siap diantar" : "Siap diambil", d: o.method === "antar" ? "Roti sudah dikemas untuk perjalanan." : "Roti sudah dikemas di meja depan.", ok: ["siap", "selesai"].includes(o.status) },
  ];
  const at = steps.reduce((a, x, i) => (x.ok ? i : a), 0);
  return (
    <div className="situs @container min-h-dvh bg-(--soft) text-(--ink)" style={themeVars(s.doc)}>
      <Refresh every={20_000} />
      <main className="s-wadah max-w-[46rem]! py-8 @3xl:py-14">
        <Link href={`/toko/${slug}`} className="inline-block py-1 font-semibold underline underline-offset-4">{shop.name}</Link>
        <h1 className="s-judul s-h2 mt-4">{o.status === "batal" ? "Pesanan ini dibatalkan" : o.status === "selesai" ? "Selamat menikmati" : o.status === "siap" ? "Rotimu sudah siap" : `Halo ${o.customer}, rotimu sedang diurus`}</h1>
        <p className="mt-2 text-[1.12rem]">Kode {o.code}. {o.method === "antar" ? "Diantar" : "Diambil"} {relIn(o.due_at)} pukul {clock(o.due_at)}.</p>
        {o.status !== "batal" && <ol className="mt-7 rounded-(--r) bg-white p-6 @2xl:p-8">{steps.map((x, i) => <li key={x.t} className="relative flex gap-4 pb-7 last:pb-0"><span className={`absolute top-9 bottom-0 left-[1.15rem] w-[3px] ${i === steps.length - 1 ? "hidden" : ""} ${i < at ? "bg-(--brand)" : "bg-(--line)"}`} /><span className={`s-judul relative z-10 grid size-10 shrink-0 place-items-center rounded-(--rs) ${x.ok ? "bg-(--brand) text-(--onbrand)" : "border-2 border-(--line) bg-white"}`}>{i + 1}</span><div className={x.ok ? "" : "text-(--mutedink)"}><p className="text-[1.15rem] font-semibold">{x.t}{i === at && o.status !== "selesai" && <span className="ml-2 rounded-md bg-(--soft) px-2 py-0.5 text-base">Sekarang</span>}</p><p>{x.d}</p></div></li>)}</ol>}
        <div className="mt-4 rounded-(--r) bg-white p-6 @2xl:p-8"><ul className="grid gap-2">{o.items.map((i, n) => <li key={n} className="flex justify-between gap-4"><span>{i.qty} {i.name}</span><span className="tabular-nums">{rupiah(i.qty * i.price)}</span></li>)}</ul><p className="mt-4 flex justify-between border-t border-(--line) pt-4 text-[1.15rem] font-semibold"><span>Total</span><span className="tabular-nums">{rupiah(o.total)}</span></p><p className="mt-1 text-(--mutedink)">{o.paid >= o.total ? "Sudah lunas." : o.paid > 0 ? `Sudah dibayar ${rupiah(o.paid)}, kurang ${rupiah(o.total - o.paid)}.` : "Dibayar langsung ke toko."}</p></div>
        <div className="mt-6 flex flex-wrap gap-3">{shop.phone && <a className="s-btn" target="_blank" rel="noopener" href={waLink(shop.phone, `Halo ${shop.name}, saya mau menanyakan pesanan ${o.code}.`)}>Tanya toko</a>}<Link href={`/toko/${slug}`} className="s-btn border-2 border-(--brand) bg-white! text-(--brand)!">Kembali ke toko</Link></div>
      </main>
    </div>
  );
}
