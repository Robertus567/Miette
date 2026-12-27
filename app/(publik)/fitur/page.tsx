import type { ReactNode } from "react";
import { Bell, Check } from "lucide-react";
import { PeragaBahan, PeragaChat, PeragaHarga, PeragaIzin, PeragaOven, PeragaSisa, PeragaWarna, Simulasi } from "@/components/publik/Peraga";
import { Try } from "@/components/publik/Try";
import { Img } from "@/components/ui";
import { NOTIF, NOTIF_GROUPS } from "@/lib/core/notif";
import { BLOCKS, FONTS, MAX_PAGES, PALETTES } from "@/lib/core/site";
import { anchor, station, stationImg, type StationKey } from "@/lib/core/stations";
import { cx } from "@/lib/core/format";
import { demoMenu } from "@/lib/server/seed";

export const metadata = { title: "Fitur", description: "Semua fitur Miette untuk bakery kecil. Sebagian bisa langsung dicoba di halaman ini." };

const URUT: StationKey[] = ["bonjour", "comptoir", "fournee", "garde", "prix", "vitrine", "sisa", "brigade", "caisse", "enseigne"];
const Poin = ({ list }: { list: string[] }) => <ul className="mt-5 grid gap-2.5">{list.map((t) => <li key={t} className="flex gap-3 leading-snug"><Check size={21} className="mt-0.5 shrink-0 text-pistache" strokeWidth={2.6} />{t}</li>)}</ul>;
function Bagian({ k, poin, children, lebar, note }: { k: StationKey; poin: string[]; children?: ReactNode; lebar?: boolean; note?: string }) {
  const s = station(k);
  return (
    <section id={anchor(k)} className="scroll-mt-40 border-t border-line py-14 first:border-0 lg:py-20">
      <div className={cx("grid grid-cols-[minmax(0,1fr)] gap-8 lg:gap-12", !lebar && "items-center lg:grid-cols-[0.82fr_1.18fr]")}>
        <div className={cx(lebar && "grid grid-cols-[minmax(0,1fr)] items-center gap-6 lg:grid-cols-[1fr_1fr] lg:gap-12")}>
          <div className="flex items-center gap-5">
            <Img src={stationImg(k)} alt={s.thing} size={144} className="size-28 shrink-0 rounded-[22px] object-contain sm:size-36" style={{ background: s.tint }} />
            <div className="min-w-0"><h2 className="judul text-[clamp(1.7rem,1.3rem+1.8vw,2.6rem)] leading-tight" style={{ color: s.ink }}>{s.name}</h2><p className="mt-1 font-semibold">{s.sub}</p></div>
          </div>
          <div className={cx(!lebar && "mt-5")}><p className="text-[1.12rem]">{s.does}</p><Poin list={poin} /></div>
        </div>
        {children && <div className="min-w-0 rounded-[26px] p-4 sm:p-7" style={{ background: s.tint }}><Simulasi className="mb-6">{note}</Simulasi>{children}</div>}
      </div>
    </section>
  );
}

export default function Page() {
  const menu = demoMenu(["croissant", "pain", "rol", "baguette", "tawar", "sobek", "brioche", "eclair", "tart", "bolu", "muffin", "kukis"]);
  const get = (k: string) => menu.find((m) => m.key === k)!;
  return (
    <>
      <section className="bg-bleu text-white">
        <div className="wadah grid items-end gap-6 py-14 lg:grid-cols-[1.2fr_1fr] lg:py-20"><h1 className="judul judul-1 max-w-[13ch]">Semua fitur Miette</h1><p className="max-w-[46ch] text-[1.15rem] text-[#e3eafd]">Sepuluh fitur yang saling terhubung: pesanan menentukan jadwal, jadwal mengurangi stok, dan penjualan masuk ke keuangan. Kotak bertanda Simulasi bisa langsung kamu coba.</p></div>
      </section>
      <nav aria-label="Lompat ke fitur" className="sticky top-[4.75rem] z-30 border-b border-line bg-white"><div className="wadah gulir-x flex gap-1 py-2">{URUT.map(station).map((s) => <a key={s.key} href={`#${anchor(s.key)}`} className="flex min-h-12 shrink-0 items-center gap-2 rounded-xl py-1 pr-4 pl-1.5 font-semibold hover:bg-bleu-50"><Img src={stationImg(s.key)} size={40} eager className="size-10 object-contain" />{s.name}</a>)}</div></nav>
      <div className="wadah">
        <Bagian k="bonjour" lebar poin={["Pesanan yang segera diambil, roti yang harus diangkat, dan bahan yang kurang ada di satu daftar", "Ketuk satu baris untuk langsung mengerjakannya", "Uang masuk dan isi etalase hari ini terlihat sekilas"]} />
        <Bagian k="comptoir" note="Ubah isi chatnya, atau pilih contoh lain." poin={["Tempel chat pembeli, isinya langsung terbaca", "Kasir menghitung kembalian dan mencatat uang muka", "Roti yang tidak dikenali ditanyakan dulu, tidak pernah ditebak"]}><PeragaChat menu={menu} /></Bagian>
        <Bagian k="fournee" lebar note="Ganti roti, jumlah, atau jam ambilnya." poin={["Kamu hanya mengisi tiga angka per roti: menyiapkan, di oven, dan sampai siap", "Tiap roti dijadwalkan sendiri, jadi oven tidak dipakai dua kali di jam yang sama", "Roti tanpa oven dan adonan semalaman juga bisa dijadwalkan"]}><PeragaOven menu={menu} /></Bagian>
        <Bagian k="garde" note="Tambah atau kurangi jumlahnya." poin={["Stok berkurang sendiri saat adonan mulai dibuat", "Bahan yang paling cepat kedaluwarsa dipakai lebih dulu", "Daftar belanja dibuat dari sisa stok dan pemakaian seminggu terakhir"]}><PeragaBahan item={get("croissant")} stock={{ terigu: 4000, mentega: 1900, susu: 2600, telur: 9 }} /></Bagian>
        <Bagian k="prix" lebar note="Geser harga mentega dan lihat untungnya berubah." poin={["Bahan, upah, listrik oven, kemasan, dan sewa dihitung untuk satu roti", "Saran harga dari untung yang kamu inginkan", "Kamu diberi tahu bila sebuah roti dijual rugi"]}><PeragaHarga item={get("croissant")} /></Bagian>
        <Bagian k="vitrine" lebar poin={["Roti yang siap dijual, lengkap dengan umur dan harga saat ini", "Satu tempat untuk mengatur foto, harga, resep, dan waktu pembuatan tiap menu", "Isinya sama persis dengan yang dilihat pembeli di website"]} />
        <Bagian k="sisa" note="Geser umurnya dan lihat harganya berubah." poin={["Diskon berjalan sendiri, mulai dan besarnya kamu yang atur", "Roti berhenti dijual sebelum batas segar, supaya pembeli masih punya waktu", "Donasi, diolah lagi, atau dibuang dicatat untuk menghitung panggangan besok"]}><PeragaSisa item={get("brioche")} /></Bagian>
        <Bagian k="brigade" note="Pilih peran untuk melihat fitur yang bisa dibuka." poin={["Jadwal oven otomatis menjadi tugas untuk baker", "Setiap anggota punya akun dan izin sendiri", "Pemilik diberi tahu saat tugas selesai atau terlambat"]}><PeragaIzin /></Bagian>
        <Bagian k="caisse" lebar poin={["Penjualan, uang muka, dan belanja bahan tercatat sendiri", "Biaya lain seperti sewa dan gaji ditambahkan dalam beberapa ketukan", "Grafik harian, rincian per kategori, dan unduhan untuk Excel"]} />
        <Bagian k="enseigne" lebar note="Ganti warna dan susunannya." poin={[`${Object.keys(BLOCKS).length} jenis bagian, ${PALETTES.length} warna, ${FONTS.length} huruf, dan sampai ${MAX_PAGES} halaman`, "Teks diketik langsung di halamannya", "Pembeli memesan dan melacak pesanan tanpa membuat akun"]}><PeragaWarna /></Bagian>
      </div>
      <section className="bg-beurre-100">
        <div className="wadah grid gap-9 py-14 lg:grid-cols-[0.75fr_1.25fr] lg:py-20">
          <div><h2 className="judul judul-2">Notifikasi sesuai tugas tiap orang</h2><p className="mt-4 max-w-[42ch]">Baker diberi tahu soal jadwal oven, kasir soal pesanan. Setiap kelompok bisa dimatikan di Pengaturan.</p><Try className="mt-6 max-sm:w-full" /></div>
          <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2">{NOTIF_GROUPS.map((g) => <div key={g.key}><h3 className="judul text-[1.3rem]">{g.key}</h3><ul className="mt-2">{Object.entries(NOTIF).filter(([, n]) => n.group === g.key).map(([k, n]) => <li key={k} className="flex items-start gap-2.5 border-t border-[#e8cf86] py-2 leading-snug"><Bell size={18} className="mt-0.5 shrink-0 text-beurre-700" />{n.label}</li>)}</ul></div>)}</div>
        </div>
      </section>
    </>
  );
}
