import Link from "next/link";
import { getSession } from "@/lib/server/auth";
import { Bilah } from "@/components/publik/Bilah";
import { NAV } from "@/components/publik/nav";
import { Logo } from "@/components/brand";
import { Try } from "@/components/publik/Try";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const s = await getSession().catch(() => null);
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#isi" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-beurre focus:px-5 focus:py-3 focus:font-semibold">Langsung ke isi</a>
      <Bilah masuk={s ? (s.isGuest ? "toko contoh" : "dapur") : null} />
      <main id="isi" className="flex-1">{children}</main>
      <footer className="bg-ink text-white">
        <div className="torchon opacity-80" style={{ "--garis": "#ffd56b" } as React.CSSProperties} />
        <div className="wadah grid gap-10 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
          <div><Logo size={50} light /><p className="mt-4 max-w-[34ch] text-[#cdd6f5]">Ruang kerja untuk bakery kecil: pesanan, jam oven, bahan, harga, tim, dan website toko.</p></div>
          <nav aria-label="Menu bawah"><h2 className="mb-3 font-semibold text-beurre">Halaman</h2><ul className="grid gap-1">{NAV.map(([h, l]) => <li key={h}><Link href={h} className="inline-block py-1.5 underline-offset-4 hover:underline">{l}</Link></li>)}</ul></nav>
          <div><h2 className="mb-3 font-semibold text-beurre">Mulai</h2><ul className="grid gap-1"><li><Link href="/daftar" className="inline-block py-1.5 underline-offset-4 hover:underline">Buka toko baru</Link></li><li><Link href="/masuk" className="inline-block py-1.5 underline-offset-4 hover:underline">Masuk ke dapur</Link></li><li><Link href="/toko/kenanga" className="inline-block py-1.5 underline-offset-4 hover:underline">Website toko contoh</Link></li></ul><Try look="mentega" size="md" className="mt-4">Coba tanpa akun</Try></div>
        </div>
        <p className="wadah border-t border-white/15 py-5 text-[#cdd6f5]">Dibuat untuk ITC 9.0, sektor Digitalisasi UMKM dan Ekonomi Lokal.</p>
      </footer>
    </div>
  );
}
