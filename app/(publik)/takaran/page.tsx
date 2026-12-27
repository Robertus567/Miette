import { Loyang, Takaran } from "@/components/publik/Takaran";
import { LinkButton } from "@/components/ui";

export const metadata = { title: "Takaran", description: "Kalkulator persen tukang roti: ubah resep ke jumlah berapa pun tanpa salah hitung. Gratis, tanpa akun." };
export default function Page() {
  return (
    <>
      <section className="serbet bg-white"><div className="wadah grid items-end gap-5 py-12 lg:grid-cols-[1.1fr_1fr] lg:py-16"><h1 className="judul judul-1 max-w-[13ch]">Resep untuk 12, dibuat untuk 47</h1><p className="lead max-w-[50ch]">Tukang roti menghitung semua bahan sebagai persen dari berat tepung. Dengan cara itu resep bisa dibesarkan tanpa mengubah rasanya. Alat ini gratis dan tidak perlu akun.</p></div></section>
      <div className="wadah pt-8 pb-16 lg:pb-20"><Takaran /></div>
      <section className="bg-[#dcebfb]"><div className="wadah py-14 lg:py-20"><h2 className="judul judul-2 max-w-[18ch]">Loyangnya beda ukuran?</h2><p className="mt-3 mb-7 max-w-[56ch] text-[1.12rem]">Bandingkan isi dua loyang. Angka pengalinya dipakai untuk seluruh bahan di resep.</p><Loyang /></div></section>
      <section className="wadah grid items-center gap-6 py-14 md:grid-cols-[1fr_auto] lg:py-20"><div><h2 className="judul judul-2 max-w-[22ch]">Simpan resepnya, lalu ketahui modalnya</h2><p className="mt-3 max-w-[56ch] text-[1.12rem] text-mute">Di dalam Miette, resep yang sama menentukan jadwal oven, pemakaian stok, dan harga jual.</p></div><LinkButton href="/fitur#prix" size="lg">Lihat Juste Prix</LinkButton></section>
    </>
  );
}
