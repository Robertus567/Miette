"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cx } from "@/lib/core/format";
import { Logo } from "@/components/brand";
import { LinkButton } from "@/components/ui";

import { NAV } from "./nav";
export function Bilah({ masuk }: { masuk: string | null }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [open]);
  const links = (big?: boolean) => NAV.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={cx("rounded-xl font-semibold transition-colors", big ? "judul block border-b border-line py-4 text-[1.7rem] font-normal aria-[current=page]:text-bleu" : "px-4 py-2.5 hover:bg-bleu-50 hover:text-bleu aria-[current=page]:bg-beurre-100")}>{label}</Link>);
  const auth = masuk ? <LinkButton href="/dapur">Buka {masuk}</LinkButton> : <><LinkButton href="/masuk" look="polos">Masuk</LinkButton><LinkButton href="/daftar">Daftar</LinkButton></>;
  return (
    <header className="sticky top-0 z-40 bg-white">
      <div className="wadah flex min-h-[4.75rem] items-center gap-4">
        <Link href="/" aria-label="Miette, ke beranda" className="mr-auto"><Logo size={46} /></Link>
        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Menu utama">{links()}</nav>
        <div className="ml-3 hidden items-center gap-1.5 sm:flex">{auth}</div>
        <button type="button" className="grid size-12 place-items-center rounded-xl bg-bleu-50 text-bleu-600 lg:hidden" aria-label={open ? "Tutup menu" : "Buka menu"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={24} /> : <Menu size={24} />}</button>
      </div>
      {open && <div className="fixed inset-x-0 top-[4.75rem] bottom-0 overflow-y-auto border-t border-line bg-white lg:hidden"><div className="wadah grid content-start py-3"><nav aria-label="Menu utama">{links(true)}</nav><div className="grid gap-3 py-7 sm:hidden">{masuk ? auth : <><LinkButton href="/daftar" size="lg">Daftar gratis</LinkButton><LinkButton href="/masuk" size="lg" look="garis">Masuk</LinkButton></>}</div></div></div>}
    </header>
  );
}
