import { Awning, Mark } from "@/components/brand";
import { Remah } from "@/components/publik/Remah";
import { Try } from "@/components/publik/Try";
import { LinkButton } from "@/components/ui";

export const metadata = { title: "Tentang", description: "Alasan Miette dibuat, untuk siapa, dan arti logonya." };
const LAMBANG = [["Burung gereja", "Burung yang sering datang ke toko roti untuk memakan remah."], ["Badan seperti roti", "Bulat seperti roti, dan sayapnya digores seperti adonan sebelum masuk oven."], ["Pinggir bergelombang", "Bentuk biskuit mentega yang ada di hampir setiap toples kue."], ["Satu remah di kakinya", "Bahan yang sedikit demi sedikit terbuang dan jarang dihitung."]];

export default function Page() {
  return (
    <>
      <section className="bg-bleu pb-14 lg:pb-20">
        <div className="wadah grid items-end gap-6 py-12 text-white lg:grid-cols-[1.15fr_1fr] lg:gap-12 lg:py-16"><h1 className="judul judul-1 max-w-[16ch]">Miette membantu bakery kecil mengurangi rugi</h1><p className="max-w-[50ch] text-[1.15rem] text-[#e3eafd]">Miette berarti remah roti dalam bahasa Prancis. Seperti remah, rugi di bakery sering kecil dan tidak terasa: adonan yang tercecer, roti yang tidak laku, atau pesanan yang terlewat. Kalau dijumlahkan sebulan, nilainya besar.</p></div>
        <div className="wadah"><Remah /></div>
      </section>
      <section className="wadah grid gap-8 py-16 lg:grid-cols-[1fr_1.35fr] lg:gap-16 lg:py-24">
        <h2 className="judul judul-2">Dibuat untuk siapa?</h2>
        <div className="grid gap-5 text-[1.15rem] leading-relaxed"><p>Untuk usaha roti dan kue dengan satu sampai sepuluh orang. Biasanya pemiliknya memegang semuanya sekaligus: membalas chat, membuat adonan, melayani pembeli, lalu mencatat uang setelah toko tutup.</p><p>Aplikasi kasir umum hanya mencatat apa yang terjual. Bakery juga perlu tahu jam berapa mulai membuat adonan, oven mana yang kosong, dan roti mana yang harus dijual lebih dulu. Miette dibuat untuk menjawab itu.</p><p>Miette belum cocok untuk usaha dengan banyak cabang.</p></div>
      </section>
      <section className="bg-beurre-100">
        <div className="wadah grid items-center gap-10 py-16 lg:grid-cols-[0.8fr_1.2fr] lg:py-24">
          <Mark size={360} className="mx-auto h-auto w-full max-w-[22rem]" />
          <div><h2 className="judul judul-2">Arti logo Miette</h2><dl className="mt-6 grid gap-x-9 gap-y-6 sm:grid-cols-2">{LAMBANG.map(([t, d]) => <div key={t} className="border-t-[3px] border-bleu pt-3"><dt className="judul text-[1.25rem]">{t}</dt><dd className="mt-1">{d}</dd></div>)}</dl></div>
        </div>
      </section>
      <section className="bg-[#dcebfb]">
        <Awning h={42} b="#fff4cf" />
        <div className="wadah grid gap-10 py-14 lg:grid-cols-2 lg:gap-16 lg:py-20">
          <div><h2 className="judul judul-2">Prinsip kami</h2><ul className="mt-5 grid gap-4 text-[1.1rem]"><li><b className="font-semibold">Uangmu tidak lewat kami.</b> Pembeli membayar langsung ke toko, tanpa komisi.</li><li><b className="font-semibold">Data tokomu terpisah.</b> Toko lain tidak bisa membukanya, dan setiap anggota hanya melihat bagiannya.</li><li><b className="font-semibold">Perhitungan bisa diperiksa.</b> Setiap harga dan jadwal menampilkan asal angkanya.</li></ul></div>
          <div><h2 className="judul judul-2">Yang belum tersedia</h2><ul className="mt-5 grid gap-4 text-[1.1rem]"><li>Pembayaran online. Pembeli membayar di toko atau transfer langsung ke kamu.</li><li>Pemakaian tanpa internet. Catat dulu di kertas, lalu masukkan setelah tersambung.</li><li>Asisten AI kadang bisa keliru. Harga, jadwal, dan stok dihitung dengan rumus biasa, bukan oleh AI.</li></ul></div>
        </div>
      </section>
      <section className="wadah py-14 text-center lg:py-20"><h2 className="judul judul-2">Coba toko contohnya</h2><p className="mx-auto mt-3 mb-6 max-w-[46ch] text-[1.12rem] text-mute">Masuk sebagai pemilik Kenanga Boulangerie, toko contoh kami. Semua isinya boleh diubah.</p><div className="flex flex-wrap justify-center gap-3"><Try className="max-sm:w-full" /><LinkButton href="/toko/kenanga" look="garis" size="lg" className="max-sm:w-full">Lihat sebagai pembeli</LinkButton></div></section>
    </>
  );
}
