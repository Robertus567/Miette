"use client";
import { useEffect } from "react";
import { Mark } from "@/components/brand";
import { Button, LinkButton } from "@/components/ui";
export default function Galat({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <main className="grid min-h-[80dvh] place-content-center justify-items-center gap-4 px-6 py-16 text-center"><Mark size={110} /><h1 className="judul judul-2 mt-3">Ada adonan yang bantat</h1><p className="max-w-[44ch] text-[1.12rem] text-mute">Halaman ini gagal dimuat. Data tokomu aman. Coba muat sekali lagi.</p><div className="mt-3 flex flex-wrap justify-center gap-3"><Button size="lg" onClick={reset}>Coba lagi</Button><LinkButton href="/" size="lg" look="garis">Ke beranda</LinkButton></div></main>;
}
