import { Takaran, type DapurResep } from "@/components/publik/Takaran";
import { LinkButton } from "@/components/ui";
import { can } from "@/lib/core/perms";
import { getSession } from "@/lib/server/auth";
import { getIngredients, getProducts } from "@/lib/server/queries";

export const metadata = { title: "Takaran", description: "Ubah resep roti ke jumlah berapa pun tanpa salah hitung. Gratis, tanpa akun." };
/** Anggota yang boleh mengubah menu bisa mengambil resep tokonya dan menyimpan hasilnya kembali. */
async function resepToko(): Promise<DapurResep | null> {
  try {
    const s = await getSession();
    if (!s || !can(s, "vitrine.kelola")) return null;
    const [menus, ings] = await Promise.all([getProducts(s.shopId), getIngredients(s.shopId)]);
    return { menus: menus.map((m) => ({ id: m.id, name: m.name, yieldPcs: m.yield_pcs, recipe: m.recipe })), ings: ings.map((i) => ({ id: i.id, name: i.name, unit: i.unit })) };
  } catch { return null; }
}
export default async function Page({ searchParams }: PageProps<"/takaran">) {
  const [dapur, q] = await Promise.all([resepToko(), searchParams]);
  return (
    <>
      <section className="serbet bg-white"><div className="wadah grid items-end gap-5 py-12 lg:grid-cols-[1.1fr_1fr] lg:gap-12 lg:py-16"><h1 className="judul judul-1 max-w-[16ch]">Hitung takaran resep untuk jumlah roti berapa pun</h1><p className="lead max-w-[50ch]">Punya resep untuk 12 buah, tetapi harus membuat 47? Masukkan resepnya, tulis jumlahnya, lalu timbang sesuai angka yang muncul. Gratis dan tanpa akun.</p></div></section>
      <Takaran dapur={dapur} menuId={typeof q.menu === "string" ? q.menu : undefined} />
      <section className="wadah grid items-center gap-6 py-14 md:grid-cols-[1fr_auto] lg:py-20"><div><h2 className="judul judul-2 max-w-[22ch]">Hitung juga modal dan harga jualnya</h2><p className="mt-3 max-w-[56ch] text-[1.12rem] text-mute">Resep yang disimpan ke menu dipakai untuk menghitung modal, jadwal pembuatan, dan pemakaian stok.</p></div><LinkButton href="/fitur#harga" size="lg">Lihat fitur Harga Jual</LinkButton></section>
    </>
  );
}
