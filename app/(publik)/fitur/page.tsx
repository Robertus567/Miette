import type { ReactNode } from "react";
import { Bell, Check } from "lucide-react";
import { PeragaBahan, PeragaChat, PeragaHarga, PeragaIzin, PeragaOven, PeragaSisa, PeragaWarna } from "@/components/publik/Peraga";
import { Try } from "@/components/publik/Try";
import { NOTIF } from "@/lib/core/notif";
import { station, stationImg, type StationKey } from "@/lib/core/stations";
import { cx } from "@/lib/core/format";
import { demoMenu } from "@/lib/server/seed";

export const metadata = { title: "Fitur", description: "Sepuluh fitur Miette untuk bakery kecil, sebagian bisa langsung dicoba di halaman ini." };

const URUT: StationKey[] = ["bonjour", "comptoir", "fournee", "garde", "prix", "vitrine", "sisa", "brigade", "caisse", "enseigne"];
const Poin = ({ list }: { list: string[] }) => <ul className="mt-5 grid gap-2.5">{list.map((t) => <li key={t} className="flex gap-3 leading-snug"><Check size={21} className="mt-0.5 shrink-0 text-pistache" strokeWidth={2.6} />{t}</li>)}</ul>;
function Bagian({ k, poin, children, lebar }: { k: StationKey; poin: string[]; children?: ReactNode; lebar?: boolean }) {
  const s = station(k);
  return (
    <section id={k} className="scroll-mt-44 border-t border-line py-14 first:border-0 lg:py-20">
      <div className={cx("grid gap-8 lg:gap-12", !lebar && "items-center lg:grid-cols-[0.82fr_1.18fr]")}>
        <div className={cx(lebar && "grid items-center gap-6 lg:grid-cols-[1fr_1fr] lg:gap-12")}>
          <div className="flex items-start gap-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={stationImg(k)} alt={s.thing} width={150} height={150} loading="lazy" className="size-28 shrink-0 rounded-[22px] object-contain sm:size-36" style={{ background: s.tint }} />
            <div><h2 className="judul text-[clamp(1.9rem,1.4rem+2vw,2.8rem)]" style={{ color: s.ink }}>{s.name}</h2><p className="font-semibold">{s.sub}</p>{s.say && <p className="text-mute">Dibaca {s.say}</p>}</div>
          </div>
          <div className={cx(!lebar && "mt-5")}><p className="text-[1.12rem]">{s.does}</p><Poin list={poin} /></div>
        </div>
        {children && <div className="min-w-0 rounded-[26px] p-4 sm:p-7" style={{ background: s.tint }}>{children}</div>}
      </div>
    </section>
  );
}

export default function Page() {
  const menu = demoMenu(["croissant", "pain", "rol", "baguette", "tawar", "sobek", "brioche", "eclair", "tart", "bolu", "muffin", "kukis"]);
  const get = (k: string) => menu.find((m) => m.key === k)!;
  const grup = [...new Set(Object.values(NOTIF).map((n) => n.group))];
  return (
    <>
      <section className="bg-bleu text-white">
        <div className="wadah grid items-end gap-6 py-14 lg:grid-cols-[1.2fr_1fr] lg:py-20"><h1 className="judul judul-1 max-w-[13ch]">Satu benda, satu pekerjaan</h1><p className="max-w-[46ch] text-[1.15rem] text-[#e3eafd]">Oven mengurus jadwal, timbangan mengurus harga, mesin kasir mengurus uang. Beberapa di antaranya bisa kamu coba langsung di bawah ini.</p></div>
      </section>
      <nav aria-label="Lompat ke fitur" className="sticky top-[4.75rem] z-30 border-b border-line bg-white"><div className="wadah gulir-x flex gap-1 py-2">{URUT.map(station).map((s) => <a key={s.key} href={`#${s.key}`} className="flex min-h-12 shrink-0 items-center gap-2 rounded-xl py-1 pr-4 pl-1.5 font-semibold hover:bg-bleu-50">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={stationImg(s.key)} alt="" width={40} height={40} className="size-10 object-contain" />{s.name}</a>)}</div></nav>
      <div className="wadah">
        <Bagian k="bonjour" lebar poin={["Pesanan terdekat, oven yang harus diangkat, dan bahan yang kurang tampil dalam satu daftar", "Setiap baris membuka tempat penyelesaiannya", "Uang masuk, isi etalase, dan roti yang selamat terbaca sekilas"]} />
        <Bagian k="comptoir" poin={["Tahap pesanan: baru, diproses, siap, selesai", "Uang muka dan pelunasan tercatat ke Caisse", "Kasir cepat untuk pembeli yang datang langsung"]}><PeragaChat menu={menu} /></Bagian>
        <Bagian k="fournee" lebar poin={["Setiap oven punya jumlah loyang sendiri, dan jadwal yang bertabrakan langsung ditandai", "Adonan yang harus dibuat malam sebelumnya dikenali sendiri", "Pesanan yang belum kebagian jadwal bisa disusun sekaligus"]}><PeragaOven menu={menu} /></Bagian>
        <Bagian k="garde" poin={["Stok berkurang saat adonan mulai diaduk", "Kemasan yang paling cepat kedaluwarsa dipakai lebih dulu", "Daftar belanja disusun dari batas aman dan pemakaian tujuh hari terakhir"]}><PeragaBahan item={get("croissant")} stock={{ terigu: 4000, mentega: 1900, susu: 2600, telur: 9 }} /></Bagian>
        <Bagian k="prix" lebar poin={["Bahan, upah, listrik oven, kemasan, dan adonan yang tercecer dihitung per buah", "Tiga harga sekaligus: toko, titip jual, dan aplikasi antar", "Simulasi harga bahan naik sebelum kamu belanja"]}><PeragaHarga item={get("croissant")} /></Bagian>
        <Bagian k="vitrine" lebar poin={["Label hangat, segar, dan segera dijual dihitung dari jam matang", "Resep per adonan, foto, dan umur simpan tiap produk", "Isi etalase sama dengan yang dilihat pembeli di website"]} />
        <Bagian k="sisa" poin={["Potongan harga disarankan menurut umur roti", "Hasilnya dicatat: terjual hemat, didonasikan, diolah, atau dibuang", "Saran jumlah panggang mengikuti penjualan 14 hari terakhir"]}><PeragaSisa item={get("brioche")} /></Bagian>
        <Bagian k="brigade" poin={["Jadwal oven otomatis menjadi tugas di papan", "Setiap anggota punya akun dan izin sendiri", "Pemilik bisa melihat dapur dari sudut pandang anggota di mode coba"]}><PeragaIzin /></Bagian>
        <Bagian k="caisse" lebar poin={["Penjualan, uang muka, dan roti hemat masuk tanpa diketik ulang", "Belanja bahan tercatat saat stok ditambah", "Grafik harian, rincian kategori, dan unduhan CSV"]} />
        <Bagian k="enseigne" lebar poin={["17 jenis bagian, 6 warna, 4 huruf, dan 8 halaman", "Pratinjau HP, tablet, dan komputer saat menyusun", "Pembeli memesan dan melacak pesanan tanpa membuat akun"]}><PeragaWarna /></Bagian>
      </div>
      <section className="bg-beurre-100">
        <div className="wadah grid gap-9 py-14 lg:grid-cols-[0.75fr_1.25fr] lg:py-20">
          <div><h2 className="judul judul-2">Lonceng yang tahu siapa harus dipanggil</h2><p className="mt-4 max-w-[42ch]">Baker mendengar soal oven, kasir mendengar soal pesanan. Setiap jenis kabar bisa dimatikan sendiri di Pengaturan.</p><Try className="mt-6 max-sm:w-full" /></div>
          <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2">{grup.map((g) => <div key={g}><h3 className="judul text-[1.3rem]">{g}</h3><ul className="mt-2">{Object.entries(NOTIF).filter(([, n]) => n.group === g).map(([k, n]) => <li key={k} className="flex items-start gap-2.5 border-t border-[#e8cf86] py-2 leading-snug"><Bell size={18} className="mt-0.5 shrink-0 text-beurre-700" />{n.label}</li>)}</ul></div>)}</div>
        </div>
      </section>
    </>
  );
}
