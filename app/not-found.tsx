import { Mark } from "@/components/brand";
import { LinkButton } from "@/components/ui";
export const metadata = { title: "Halaman tidak ditemukan" };
export default function NotFound() {
  return <main className="grid min-h-dvh place-content-center justify-items-center gap-4 bg-beurre-50 px-6 py-16 text-center"><Mark size={140} /><h1 className="judul judul-2 mt-3 max-w-[18ch]">Halaman ini sudah habis dimakan burung</h1><p className="max-w-[44ch] text-[1.12rem]">Alamatnya mungkin salah ketik, atau tokonya sedang tidak menerbitkan website.</p><div className="mt-3 flex flex-wrap justify-center gap-3"><LinkButton href="/" size="lg">Ke beranda</LinkButton><LinkButton href="/tanya" size="lg" look="garis">Tanya Miette</LinkButton></div></main>;
}
