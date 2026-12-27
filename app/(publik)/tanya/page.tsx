import { Tanya } from "@/components/publik/Tanya";
export const metadata = { title: "Tanya Miette", description: "Jawaban tentang Miette, dari daftar pertanyaan dan dari asisten AI." };
export default function Page() {
  return <><section className="serbet bg-white"><div className="wadah py-12 lg:py-16"><h1 className="judul judul-1 max-w-[15ch]">Pertanyaan seputar Miette</h1></div></section><div className="wadah pt-8 pb-16 lg:pt-10 lg:pb-24"><Tanya /></div></>;
}
