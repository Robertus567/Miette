import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Awning } from "@/components/brand";
import { Intip } from "@/components/publik/Intip";
import { Kios } from "@/components/publik/Kios";
import { Try } from "@/components/publik/Try";
import { Img, LinkButton } from "@/components/ui";
import { artSrc } from "@/lib/core/art";
import { rupiah } from "@/lib/core/format";
import { DEFAULT_RULE, discountSteps, sellLifeHours } from "@/lib/core/freshness";
import { planLoads } from "@/lib/core/oven";
import { BLOCKS } from "@/lib/core/site";
import { anchor, station, stationImg, type StationKey } from "@/lib/core/stations";
import { atClock, clock, HOUR, startOfDay } from "@/lib/core/time";
import { demoMenu, menuCost } from "@/lib/server/seed";

const ALUR: { jam: string; k: StationKey; t: string; d: string }[] = [
  { jam: "20.10", k: "enseigne", t: "Dewi memesan dari HP", d: "Dua belas croissant lewat website toko, diambil besok jam 09.00." },
  { jam: "20.12", k: "comptoir", t: "Laras menerima pesanannya", d: "Notifikasi berbunyi di HP Laras. Satu ketukan, dan pesanannya diproses." },
  { jam: "20.13", k: "fournee", t: "Jadwalnya tersusun", d: "Supaya siap jam 09.00, adonan mulai dibuat jam 06.12 dan masuk oven jam 08.12." },
  { jam: "06.12", k: "garde", t: "Bagas mulai membuat adonan", d: "Tepung, mentega, dan susu di catatan stok langsung berkurang sesuai resep." },
  { jam: "08.30", k: "vitrine", t: "Croissant keluar dari oven", d: "Dua belas disimpan untuk Dewi. Bila ada lebihnya, langsung bisa dibeli di website." },
  { jam: "09.00", k: "caisse", t: "Dewi mengambil dan membayar", d: "Uangnya masuk ke Keuangan tanpa dicatat dua kali." },
];

/** Sore menjelang jam 16.00: dua roti Ratna di antara roti lain. Jamnya dari penjadwal yang dipakai aplikasi. */
function soreRatna() {
  const [brioche, kukis] = demoMenu(["brioche", "kukis"]), day = startOfDay(Date.UTC(2027, 0, 5)), due = atClock(day, "16:00");
  const other = [{ ovenId: "a", start: atClock(day, "13:20"), end: atClock(day, "13:52"), name: "Roti tawar" }, { ovenId: "b", start: atClock(day, "14:05"), end: atClock(day, "14:29"), name: "Roti sobek" }];
  const loads = planLoads([{ m: brioche, qty: 6 }, { m: kukis, qty: 10 }].map(({ m, qty }) => ({ key: m.key, productId: m.key, qty, dueAt: due, spec: m.spec })), [{ id: "a", name: "Oven besar", trays: 4 }, { id: "b", name: "Oven kecil", trays: 2 }], other, { open: "04:00", close: "21:00", now: day - 6 * HOUR });
  const rows = [...other.map((o) => ({ ...o, mine: false })), ...loads.map((l) => ({ ovenId: l.ovenId, start: l.bakeStart, end: l.bakeEnd, name: l.productId === "brioche" ? "6 Brioche" : "10 Kukis", mine: true }))];
  const from = atClock(day, "13:00"), to = atClock(day, "16:15"), at = (t: number) => `${((t - from) / (to - from)) * 100}%`;
  return { rows: rows.sort((a, b) => a.start - b.start).map((r) => ({ name: r.name, mine: r.mine, oven: r.ovenId === "a" ? "Oven besar" : "Oven kecil", left: at(r.start), width: `${((r.end - r.start) / (to - from)) * 100}%`, time: `${clock(r.start)} sampai ${clock(r.end)}` })), due: at(due) };
}
const Fitur = ({ k, dark }: { k: StationKey; dark?: boolean }) => <Link href={`/fitur#${anchor(k)}`} className={`mt-4 inline-flex min-h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline ${dark ? "text-beurre" : "text-bleu-600"}`}>Lihat fitur {station(k).name}<ArrowRight size={19} /></Link>;

export default function Page() {
  const items = demoMenu(["croissant", "baguette", "tart", "macaron", "kue"]).map((m) => ({ key: m.key, name: m.name, art: m.art, price: m.price, cost: menuCost(m) }));
  const [b] = demoMenu(["brioche"]), sore = soreRatna();
  const steps = discountSteps({ baked: 0, best: b.spec.shelf * HOUR, sell: sellLifeHours(b.spec.shelf) * HOUR }, b.price, menuCost(b).perPiece.materials, DEFAULT_RULE), last = steps[steps.length - 1];
  const harga: [string, number, number][] = [["Baru matang", b.price, 0], ["Mulai kurang segar", steps[0].price, steps[0].pct], ["Menjelang berhenti dijual", last.price, last.pct]];
  return (
    <>
      <Awning h={38} className="bg-beurre" />
      <Kios items={items}>
        <h1 className="judul text-[clamp(2.2rem,1.3rem+3.2vw,3.7rem)] leading-[1.1]">Kelola pesanan, oven, stok, dan untung bakery di satu aplikasi</h1>
        <p className="mt-5 max-w-[42ch] text-[1.2rem] leading-relaxed">Miette membantu bakery kecil mencatat pesanan, menentukan jam memanggang, menghitung harga jual, dan membuat website toko.</p>
        <div className="mt-7 flex flex-wrap gap-3"><Try className="max-sm:w-full" /><LinkButton href="/daftar" size="lg" look="garis" className="max-sm:w-full">Daftar gratis</LinkButton></div>
      </Kios>

      <section className="wadah py-16 lg:py-24">
        <h2 className="judul judul-2 max-w-[19ch]">Tiga masalah bakery yang dibantu Miette</h2>
        <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-12">
          <article className="grid content-between gap-8 rounded-[26px] bg-rose-50 p-6 sm:p-8 lg:col-span-5">
            <div className="grid gap-2.5" aria-hidden="true">
              <p className="max-w-[17rem] rounded-2xl rounded-bl-md bg-white px-4 py-3 leading-snug">Kak, brioche 6 sama kukis 10 buat besok jam 4 sore ya. Ratna</p>
              <div className="ml-auto w-full max-w-[17rem] rounded-2xl border-l-[6px] border-framboise bg-white px-4 py-3"><p className="flex flex-wrap justify-between gap-x-3 font-semibold"><span>Pesanan Ratna</span><span className="angka">Besok 16.00</span></p><p className="mt-1 leading-snug">6 Brioche Gula Aren<br />10 Kukis Cokelat Garam</p></div>
            </div>
            <div><h3 className="judul judul-3">Pesanan di chat sering terlewat</h3><p className="mt-2">Tempel chat pembeli, lalu Miette mengisi nama, roti, jumlah, dan jam ambilnya. Kamu tinggal memeriksa.</p><Fitur k="comptoir" /></div>
          </article>
          <article className="grid content-between gap-8 rounded-[26px] bg-bleu p-6 text-white sm:p-8 lg:col-span-7">
            <div className="rounded-2xl bg-white p-4 text-ink sm:p-5">
              <p className="mb-3 font-semibold">Isi oven besok sore</p>
              <ul className="relative grid gap-2.5">{sore.rows.map((r) => <li key={r.name} className="grid gap-x-3 gap-y-1 sm:grid-cols-[8.6rem_1fr] sm:items-center"><span className="flex flex-wrap items-baseline gap-x-2 leading-tight sm:block"><b className={r.mine ? "font-semibold" : "font-medium text-mute"}>{r.name}</b><span className="block text-mute">{r.oven}</span></span><span className="relative block h-11 overflow-hidden rounded-lg bg-bleu-50"><span className="absolute inset-y-1 rounded-md" style={{ left: r.left, width: r.width, background: r.mine ? "#dd4f27" : "#cfc6bb" }} /><span className="absolute inset-y-0 w-[3px] bg-ink" style={{ left: sore.due }} /><span className="angka absolute inset-y-0 left-2.5 flex items-center">{r.mine && r.time}</span></span></li>)}</ul>
              <ul className="mt-3.5 flex flex-wrap gap-x-5 gap-y-1">{[["#dd4f27", "Pesanan Ratna"], ["#cfc6bb", "Roti lain"], ["#1b2550", "Diambil 16.00"]].map(([c, t]) => <li key={c} className="flex items-center gap-2"><span className="size-4 rounded-[5px]" style={{ background: c }} />{t}</li>)}</ul>
            </div>
            <div><h3 className="judul judul-3">Jadwal oven sering bentrok</h3><p className="mt-2 max-w-[58ch] text-[#e3eafd]">Miette menghitung mundur dari jam ambil dan mencari oven yang sedang kosong. Bila waktunya tidak cukup, kamu tahu sebelum menerima pesanan.</p><Fitur k="fournee" dark /></div>
          </article>
          <article className="grid grid-cols-[minmax(0,1fr)] items-center gap-x-10 gap-y-6 rounded-[26px] bg-beurre-100 p-6 sm:p-8 md:grid-cols-[1fr_1.2fr] lg:col-span-12">
            <div><h3 className="judul judul-3">Roti sisa sering terbuang</h3><p className="mt-2 max-w-[52ch]">Harga roti turun sendiri sedikit demi sedikit sebelum batas segarnya, dan tidak pernah di bawah modal bahan. Yang belum laku bisa didonasikan selagi masih enak dimakan.</p><Fitur k="sisa" /></div>
            <ol className="grid gap-2 sm:grid-cols-3 sm:gap-4 sm:text-center">{harga.map(([w, h, d]) => <li key={w} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-white p-3 sm:flex-col sm:gap-1 sm:p-4"><Img src={artSrc("brioche")} size={104} className="h-16 w-16 shrink-0 object-contain sm:h-24 sm:w-auto" /><div className="min-w-0 flex-1"><p className="leading-snug text-mute">{w}</p><p className="judul angka mt-0.5 text-[1.4rem]">{rupiah(h)}</p></div><p className={d ? "font-semibold text-framboise-600" : "text-mute"}>{d ? `Hemat ${d}%` : "Harga penuh"}</p></li>)}</ol>
          </article>
        </div>
      </section>

      <section className="bg-bleu pb-16 lg:pb-24">
        <Awning h={46} a="#ffd56b" b="#f8faff" />
        <div className="wadah pt-12 lg:pt-16">
          <div className="mb-8 grid items-end gap-4 text-white lg:grid-cols-[1.1fr_1fr] lg:gap-10"><h2 className="judul judul-2 max-w-[20ch]">Coba dapur 3D-nya, ketuk benda untuk melihat fiturnya</h2><p className="max-w-[54ch] text-[1.12rem] text-[#e3eafd]">Setiap benda membuka satu fitur. Lebih suka tampilan biasa? Di dalam aplikasi kamu bisa pindah ke 2D kapan saja.</p></div>
          <Intip />
          <p className="mt-6 max-w-[70ch] text-[1.08rem] text-[#e3eafd]">Tombol coba membuka toko contoh yang sudah berjalan tiga minggu. Pesan roti dari websitenya, lalu lihat pesanannya masuk ke dapur.</p>
        </div>
      </section>

      <section className="wadah py-16 lg:py-24">
        <h2 className="judul judul-2 max-w-[22ch]">Perjalanan satu pesanan, dari website sampai diambil</h2>
        <ol className="mt-10 grid gap-x-6 gap-y-9 md:grid-cols-2 lg:grid-cols-3">
          {ALUR.map((a) => { const s = station(a.k); return (
            <li key={a.jam} className="grid grid-cols-[6.2rem_minmax(0,1fr)] gap-4 border-t-[3px] pt-5" style={{ borderColor: s.ink }}>
              <Img src={stationImg(a.k)} size={100} className="aspect-square w-full rounded-2xl object-contain" style={{ background: s.tint }} />
              <div><p className="angka flex flex-wrap items-baseline gap-x-2.5"><span className="judul text-[1.5rem]" style={{ color: s.ink }}>{a.jam}</span><span className="text-mute">{s.name}</span></p><h3 className="mt-0.5 text-[1.15rem] leading-snug font-bold">{a.t}</h3><p className="mt-1 leading-snug text-mute">{a.d}</p></div>
            </li>); })}
        </ol>
      </section>

      <section className="overflow-hidden bg-[#dcebfb]">
        <div className="wadah grid grid-cols-[minmax(0,1fr)] items-center gap-10 py-16 lg:grid-cols-[0.8fr_1.2fr] lg:py-24">
          <div><h2 className="judul judul-2">Website toko dengan stok yang selalu sesuai</h2><p className="mt-4 max-w-[46ch] text-[1.12rem]">Susun halamannya dari {Object.keys(BLOCKS).length} jenis bagian dan ketik teksnya langsung di tempatnya. Roti yang tersedia, jam keluar oven, dan harga hemat berubah sendiri mengikuti isi dapurmu.</p><div className="mt-6 flex flex-wrap gap-3"><LinkButton href="/toko/kenanga" size="lg">Buka website contoh</LinkButton></div></div>
          <div className="relative pb-10 pl-2 sm:pr-24">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/cuplikan/toko-pc.webp?v=2" width={1280} height={820} alt="Website Kenanga Boulangerie di komputer" loading="lazy" decoding="async" className="w-full rounded-2xl shadow-lapis" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/cuplikan/toko-hp.webp?v=2" width={390} height={850} alt="Website yang sama di HP" loading="lazy" decoding="async" className="absolute right-0 bottom-0 w-[27%] rounded-[clamp(12px,2vw,24px)] border-[5px] border-ink shadow-lapis" />
          </div>
        </div>
      </section>

      <section className="bg-beurre-50">
        <div className="wadah grid items-center gap-8 py-14 md:grid-cols-[auto_1fr] lg:py-20">
          <Img src="/orang/baker.webp" alt="Baker Miette" size={260} className="mx-auto h-60 w-auto object-contain" />
          <div><h2 className="judul judul-2 max-w-[18ch]">Coba Miette untuk bakery-mu</h2><p className="mt-3 max-w-[52ch] text-[1.12rem]">Mulai dengan satu menu dan satu pesanan. Bagian lain bisa diisi sambil jalan.</p><div className="mt-6 flex flex-wrap gap-3"><LinkButton href="/daftar" size="lg" className="max-sm:w-full">Buka toko gratis</LinkButton><Try look="garis" className="max-sm:w-full">Lihat toko contoh dulu</Try></div></div>
        </div>
      </section>
    </>
  );
}
