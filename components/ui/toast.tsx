"use client";
import Link from "next/link";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { cx } from "@/lib/core/format";

type Toast = { id: number; text: string; sub?: string; tone: "ok" | "salah" | "kabar"; href?: string };
type Listener = (t: Toast) => void;
const listeners = new Set<Listener>();
let n = 0;
export const toast = (text: string, tone: Toast["tone"] = "ok", more: { sub?: string; href?: string } = {}) => listeners.forEach((l) => l({ id: ++n, text, tone, ...more }));

const BAR = { ok: "bg-pistache", salah: "bg-framboise", kabar: "bg-beurre-400" };
export function Toaster() {
  const [list, setList] = useState<Toast[]>([]);
  const drop = (id: number) => setList((l) => l.filter((x) => x.id !== id));
  useEffect(() => {
    const on: Listener = (t) => {
      setList((l) => [...l.filter((x) => x.text !== t.text), t].slice(-3));
      setTimeout(() => drop(t.id), t.tone === "salah" ? 7000 : 4800);
    };
    listeners.add(on);
    return () => void listeners.delete(on);
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[90] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:items-end">
      {list.map((t) => (
        <div key={t.id} role={t.tone === "salah" ? "alert" : "status"} className="pointer-events-auto flex w-full max-w-md animate-masuk items-stretch overflow-hidden rounded-2xl border border-line bg-white shadow-lapis">
          <span className={cx("w-2 shrink-0", BAR[t.tone])} />
          <div className="min-w-0 flex-1 py-3.5 pl-4">
            <p className="font-semibold leading-snug">{t.text}</p>
            {t.sub && <p className="mt-0.5 text-base leading-snug text-mute">{t.sub}</p>}
            {t.href && <Link href={t.href} onClick={() => drop(t.id)} className="mt-1 inline-block font-semibold text-bleu underline underline-offset-4">Lihat</Link>}
          </div>
          <button aria-label="Tutup pemberitahuan" onClick={() => drop(t.id)} className="grid w-12 shrink-0 place-items-center text-mute hover:text-ink"><X size={18} /></button>
        </div>
      ))}
    </div>
  );
}
