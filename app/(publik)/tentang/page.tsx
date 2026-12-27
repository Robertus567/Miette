import { Awning, Mark } from "@/components/brand";
import { Remah } from "@/components/publik/Remah";
import { Try } from "@/components/publik/Try";
import { STATIONS, stationImg } from "@/lib/core/stations";

export const metadata = { title: "Tentang", description: "Mengapa namanya Miette, siapa yang dibantu, dan apa arti burung di lambangnya." };
const LAMBANG = [["Burung gereja", "Tamu tetap setiap toko roti. Ia datang karena remah, persis hal yang ingin kami hitung."], ["Tiga goresan di sayap", "Badannya bulat seperti roti, dan sayapnya disayat seperti adonan sebelum masuk oven."], ["Tepi bergerigi", "Biskuit mentega berlekuk delapan belas yang ada di hampir setiap toples kue."], ["Satu remah di kakinya", "Ia menatapnya terus. Remah itu gram bahan yang belum masuk hitungan."]];

export default function Page() {
  return (
    <>
      <section className="bg-bleu pb-14 lg:pb-20">
        <div className="wadah grid items-end gap-6 py-12 text-white lg:grid-cols-[1.15fr_1fr] lg:py-16"><h1 className="judul judul-1 max-w-[14ch]">Miette berarti remah roti</h1><p className="max-w-[50ch] text-[1.15rem] text-[#e3eafd]">Satu remah tidak ada harganya. Remah dari enam adukan, dua puluh enam hari sebulan, sudah bisa membayar tagihan listrik. Geser angkanya dan lihat punyamu.</p></div>
        <div className="wadah"><Remah /></div>
      </section>
      <section className="wadah grid gap-10 py-16 lg:grid-cols-[1fr_1.35fr] lg:gap-16 lg:py-24">
        <h2 className="judul judul-2">Untuk dapur yang bangun sebelum subuh</h2>
        <div className="grid gap-5 text-[1.15rem] leading-relaxed"><p>Pemilik bakery kecil biasanya memegang semuanya sekaligus: membalas chat, mengaduk, melayani pembeli, lalu mencatat uang saat toko sudah tutup. Catatannya tersebar di buku, di galeri HP, dan di ingatan.</p><p>Aplikasi kasir umum mencatat apa yang terjual. Bakery juga perlu tahu jam berapa harus mulai mengaduk, oven mana yang kosong, dan roti mana yang harus dijual sebelum sore. Miette dibuat dari pertanyaan itu.</p><p>Miette ditujukan untuk usaha roti dan kue dengan satu sampai sepuluh orang. Kalau dapurmu sudah punya puluhan cabang, kamu butuh alat yang lain.</p></div>
      </section>
      <section className="bg-beurre-100">
        <div className="wadah grid items-center gap-10 py-16 lg:grid-cols-[0.8fr_1.2fr] lg:py-24">
          <Mark size={360} className="mx-auto h-auto w-full max-w-[22rem]" />
          <div><h2 className="judul judul-2">Yang ada di lambang kami</h2><dl className="mt-6 grid gap-x-9 gap-y-6 sm:grid-cols-2">{LAMBANG.map(([t, d]) => <div key={t} className="border-t-[3px] border-bleu pt-3"><dt className="judul text-[1.25rem]">{t}</dt><dd className="mt-1">{d}</dd></div>)}</dl></div>
        </div>
      </section>
      <section className="wadah py-16 lg:py-24">
        <h2 className="judul judul-2 max-w-[20ch]">Kamus kecil supaya tidak salah sebut</h2><p className="mt-3 max-w-[56ch] text-[1.12rem] text-mute">Nama ruangnya kami ambil dari istilah di toko roti Prancis. Artinya selalu ditulis di sebelahnya.</p>
        <ul className="mt-9 grid gap-x-10 sm:grid-cols-2">{STATIONS.filter((s) => s.say).map((s) => <li key={s.key} className="flex items-center gap-4 border-t border-line py-3">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={stationImg(s.key)} alt="" width={72} height={72} loading="lazy" className="size-16 shrink-0 rounded-2xl object-contain" style={{ background: s.tint }} /><p className="min-w-0 flex-1 leading-snug"><b className="judul block text-[1.3rem] font-normal" style={{ color: s.ink }}>{s.name}</b><span className="text-mute">{s.thing}, {s.sub.toLowerCase()}</span></p><span className="shrink-0 text-right font-semibold">{s.say}</span></li>)}</ul>
      </section>
      <section className="bg-[#dcebfb]">
        <Awning h={42} b="#f8faff" />
        <div className="wadah grid gap-10 py-14 lg:grid-cols-2 lg:gap-16 lg:py-20">
          <div><h2 className="judul judul-2">Yang kami pegang</h2><ul className="mt-5 grid gap-4 text-[1.1rem]"><li><b className="font-semibold">Uangmu tidak lewat kami.</b> Pembeli membayar langsung ke toko, tanpa komisi.</li><li><b className="font-semibold">Data tokomu terpisah.</b> Setiap permintaan ke server diperiksa toko dan izinnya.</li><li><b className="font-semibold">Perhitungan bisa diperiksa.</b> Setiap harga dan jadwal menampilkan asal angkanya.</li></ul></div>
          <div><h2 className="judul judul-2">Yang belum bisa</h2><ul className="mt-5 grid gap-4 text-[1.1rem]"><li>Miette belum menerima pembayaran online dan belum tersambung ke kurir.</li><li>Tanpa internet, halaman tidak bisa dibuka. Catat dulu di kertas, lalu masukkan setelah tersambung.</li><li>Asisten AI bisa keliru. Ia menjawab pertanyaan, sedangkan perhitungan memakai rumus biasa.</li></ul></div>
        </div>
      </section>
      <section className="wadah py-14 text-center lg:py-20"><h2 className="judul judul-2">Dapurnya sudah menyala</h2><p className="mx-auto mt-3 mb-6 max-w-[46ch] text-[1.12rem] text-mute">Masuk sebagai pemilik Kenanga Boulangerie, toko contoh kami di Semarang.</p><Try /></section>
    </>
  );
}
