import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Awning } from "@/components/brand";
import { Intip } from "@/components/publik/Intip";
import { Kios } from "@/components/publik/Kios";
import { Try } from "@/components/publik/Try";
import { LinkButton } from "@/components/ui";
import { artSrc } from "@/lib/core/art";
import { station, stationImg, type StationKey } from "@/lib/core/stations";
import { demoMenu, menuCost } from "@/lib/server/seed";

const ALUR: { jam: string; k: StationKey; t: string; d: string }[] = [
  { jam: "20.10", k: "enseigne", t: "Dewi memesan dari HP", d: "Dua belas croissant lewat website toko, diambil besok jam 09.00." },
  { jam: "20.12", k: "comptoir", t: "Lonceng toko berbunyi", d: "Laras menerima pesanan. Miette tahu etalase besok pagi masih kosong." },
  { jam: "20.13", k: "fournee", t: "Oven menemukan jamnya", d: "Panggang 08.12, istirahat 06.57, aduk 06.12. Dihitung mundur dari jam ambil." },
  { jam: "06.12", k: "garde", t: "Bagas mulai mengaduk", d: "Tepung dan mentega berkurang sesuai resep, dari kemasan yang paling cepat kedaluwarsa." },
  { jam: "08.45", k: "vitrine", t: "Croissant masuk etalase", d: "Dua belas disisihkan untuk Dewi, sisanya langsung tampil di website." },
  { jam: "09.00", k: "caisse", t: "Pesanan diambil", d: "Pembayaran dicatat sekali, dan pembukuan hari itu sudah lengkap." },
];

export default function Page() {
  const items = demoMenu(["croissant", "baguette", "tart", "macaron", "kue"]).map((m) => ({ key: m.key, name: m.name, art: m.art, price: m.price, cost: menuCost(m) }));
  return (
    <>
      <Awning h={38} className="bg-beurre" />
      <Kios items={items}>
        <h1 className="judul text-[clamp(2.35rem,1.35rem+3.6vw,4.1rem)] leading-[1.07]">Untung bakery sering hilang sebesar remah.</h1>
        <p className="mt-5 max-w-[42ch] text-[1.2rem] leading-relaxed">Miette mencatat pesanan, jam oven, bahan, dan harga jual di satu dapur. Setiap gram dan setiap roti sisa ikut dihitung.</p>
        <div className="mt-7 flex flex-wrap gap-3"><Try className="max-sm:w-full" /><LinkButton href="/daftar" size="lg" look="garis" className="max-sm:w-full">Daftar gratis</LinkButton></div>
      </Kios>

      <section className="wadah py-16 lg:py-24">
        <h2 className="judul judul-2 max-w-[19ch]">Tiga tempat uang bakery biasanya tercecer</h2>
        <div className="mt-10 grid gap-5 lg:grid-cols-12">
          <article className="grid content-between gap-8 rounded-[26px] bg-rose-50 p-6 sm:p-8 lg:col-span-5">
            <div className="grid gap-2.5" aria-hidden="true">
              <p className="max-w-[17rem] rounded-2xl rounded-bl-md bg-white px-4 py-3 leading-snug">Kak, brioche 6 sama kukis 10 buat besok jam 4 sore ya. Ratna</p>
              <div className="ml-auto w-full max-w-[17rem] rounded-2xl border-l-[6px] border-framboise bg-white px-4 py-3"><p className="flex justify-between font-semibold"><span>Ratna</span><span className="angka">Besok 16.00</span></p><p className="mt-1 leading-snug">6 Brioche Gula Aren<br />10 Kukis Cokelat Garam</p></div>
            </div>
            <div><h3 className="judul judul-3">Pesanan tenggelam di chat</h3><p className="mt-2">Tempel chat pembeli ke Comptoir. Nama, jumlah, dan jam ambil terisi sendiri, lalu kamu tinggal memeriksa.</p></div>
          </article>
          <article className="grid content-between gap-8 rounded-[26px] bg-bleu p-6 text-white sm:p-8 lg:col-span-7">
            <div className="angka overflow-hidden rounded-2xl bg-white p-4 text-ink" aria-hidden="true">
              <div className="mb-2 grid grid-cols-5 text-mute">{["05", "06", "07", "08", "09"].map((h) => <span key={h}>{h}.00</span>)}</div>
              {[["Oven Dek", [[1, 31, "Baguette", "#c4762f"], [35, 32, "Croissant", "#dd4f27"], [70, 26, "Pain", "#c4762f"]]], ["Oven Kecil", [[12, 32, "Sobek", "#8a4b14"], [48, 30, "Brioche", "#c4762f"]]]].map(([n, l]) => <div key={n as string} className="mt-2"><p className="mb-1 font-semibold">{n as string}</p><div className="relative h-11 rounded-lg bg-bleu-50">{(l as [number, number, string, string][]).map(([x, w, t, c]) => <span key={t} className="absolute inset-y-1 flex items-center overflow-hidden rounded-md px-1.5 text-base font-semibold text-white sm:px-2" style={{ left: `${x}%`, width: `${w}%`, background: c }}>{t}</span>)}</div></div>)}
            </div>
            <div><h3 className="judul judul-3">Oven penuh di jam yang salah</h3><p className="mt-2 max-w-[58ch] text-[#e3eafd]">Fournée menghitung mundur dari jam ambil dan mencari celah oven yang kosong. Bila tidak mungkin sempat, kamu tahu sebelum menyanggupi pesanan.</p></div>
          </article>
          <article className="grid items-center gap-x-10 gap-y-6 rounded-[26px] bg-beurre-100 p-6 sm:p-8 md:grid-cols-[1fr_1.1fr] lg:col-span-12">
            <div><h3 className="judul judul-3">Roti sore berakhir di tempat sampah</h3><p className="mt-2 max-w-[52ch]">Dernière Miette menyarankan potongan harga menurut umur roti, tidak pernah di bawah modal bahan. Yang tidak laku bisa dicatat sebagai donasi atau diolah ulang.</p><Link href="/fitur#sisa" className="mt-4 inline-flex min-h-11 items-center gap-2 font-semibold text-bleu-600 underline-offset-4 hover:underline">Coba hitungannya<ArrowRight size={19} /></Link></div>
            <ol className="grid gap-2 sm:grid-cols-3 sm:gap-4 sm:text-center">{[["Pagi", "Rp18.000", ""], ["Sore", "Rp13.500", "25%"], ["Menjelang tutup", "Rp9.900", "45%"]].map(([w, h, d]) => <li key={w} className="flex items-center gap-4 rounded-2xl bg-white p-3 sm:block sm:p-4">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={artSrc("brioche")} alt="" width={120} height={120} className="h-16 w-20 shrink-0 object-contain sm:mx-auto sm:h-24 sm:w-auto" /><div className="flex-1"><p className="leading-snug text-mute">{w}</p><p className="judul angka mt-0.5 text-[1.4rem]">{h}</p></div><p className="font-semibold text-framboise-600">{d ? `Hemat ${d}` : "Harga penuh"}</p></li>)}</ol>
          </article>
        </div>
      </section>

      <section className="bg-bleu pb-16 lg:pb-24">
        <Awning h={46} a="#ffd56b" b="#f8faff" />
        <div className="wadah pt-12 lg:pt-16">
          <div className="mb-8 grid items-end gap-4 text-white lg:grid-cols-[1fr_1fr]"><h2 className="judul judul-2 max-w-[16ch]">Ini ruang kerjanya. Ketuk bendanya.</h2><p className="max-w-[54ch] text-[1.12rem] text-[#e3eafd]">Mode coba memberimu salinan toko yang sudah berjalan tiga minggu. Pesan roti dari websitenya, lalu lihat loncengnya berbunyi di dapur.</p></div>
          <Intip />
        </div>
      </section>

      <section className="wadah py-16 lg:py-24">
        <h2 className="judul judul-2 max-w-[20ch]">Satu pesanan croissant, dari malam sampai pagi</h2>
        <ol className="mt-10 grid gap-x-6 gap-y-9 md:grid-cols-2 lg:grid-cols-3">
          {ALUR.map((a) => { const s = station(a.k); return (
            <li key={a.jam} className="grid grid-cols-[6.2rem_1fr] gap-4 border-t-[3px] pt-5" style={{ borderColor: s.ink }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={stationImg(a.k)} alt="" width={120} height={120} loading="lazy" className="aspect-square w-full rounded-2xl object-contain" style={{ background: s.tint }} />
              <div><p className="angka flex flex-wrap items-baseline gap-x-2.5"><span className="judul text-[1.5rem]" style={{ color: s.ink }}>{a.jam}</span><span className="text-mute">{s.name}</span></p><h3 className="mt-0.5 text-[1.15rem] leading-snug font-bold">{a.t}</h3><p className="mt-1 leading-snug text-mute">{a.d}</p></div>
            </li>); })}
        </ol>
      </section>

      <section className="overflow-hidden bg-[#dcebfb]">
        <div className="wadah grid items-center gap-10 py-16 lg:grid-cols-[0.8fr_1.2fr] lg:py-24">
          <div><h2 className="judul judul-2">Website toko yang tahu isi etalasemu</h2><p className="mt-4 max-w-[46ch] text-[1.12rem]">Susun sendiri dari 17 jenis bagian, atur warnanya, dan lihat hasilnya di HP, tablet, dan komputer. Stok, jam keluar oven, dan harga hemat ikut berubah tanpa disentuh.</p><div className="mt-6 flex flex-wrap gap-3"><LinkButton href="/toko/kenanga" size="lg">Buka website contoh</LinkButton></div></div>
          <div className="relative pb-10 pl-2 sm:pr-24">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/cuplikan/toko-pc.webp" width={1280} height={820} alt="Website Kenanga Boulangerie di komputer" loading="lazy" className="w-full rounded-2xl shadow-lapis" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/cuplikan/toko-hp.webp" width={390} height={850} alt="Website yang sama di HP" loading="lazy" className="absolute right-0 bottom-0 w-[27%] rounded-[clamp(12px,2vw,24px)] border-[5px] border-ink shadow-lapis" />
          </div>
        </div>
      </section>

      <section className="bg-beurre-50">
        <div className="wadah grid items-center gap-8 py-14 md:grid-cols-[auto_1fr] lg:py-20">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/orang/baker.webp" alt="Baker Miette" width={260} height={260} loading="lazy" className="mx-auto h-60 object-contain" />
          <div><h2 className="judul judul-2 max-w-[18ch]">Besok pagi, ovenmu menyala jam berapa?</h2><p className="mt-3 max-w-[52ch] text-[1.12rem]">Masukkan satu resep dan satu pesanan. Miette menjawabnya dalam hitungan detik.</p><div className="mt-6 flex flex-wrap gap-3"><LinkButton href="/daftar" size="lg" className="max-sm:w-full">Buka toko gratis</LinkButton><Try look="garis" className="max-sm:w-full">Lihat toko contoh dulu</Try></div></div>
        </div>
      </section>
    </>
  );
}
