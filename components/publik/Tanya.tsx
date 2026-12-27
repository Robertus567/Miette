"use client";
import { ChevronDown, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { FACTS } from "@/lib/core/kb";
import { cx } from "@/lib/core/format";
import { Chat } from "@/components/Chat";

const TOPICS = [...new Set(FACTS.map((f) => f.topic))];
const clean = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export function Tanya() {
  const [text, setText] = useState(""), [topic, setTopic] = useState(TOPICS[0]);
  const list = useMemo(() => { const w = clean(text).split(/\s+/).filter(Boolean); return w.length ? FACTS.filter((f) => { const s = clean(`${f.q} ${f.a} ${f.keys.join(" ")}`); return w.every((x) => s.includes(x)); }) : FACTS.filter((f) => f.topic === topic); }, [text, topic]);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_27rem] xl:grid-cols-[minmax(0,1fr)_30rem]">
      <section className="order-2 lg:order-1" aria-label="Pertanyaan umum">
        <label className="relative block"><span className="sr-only">Cari pertanyaan</span><Search size={21} className="absolute top-1/2 left-4 -translate-y-1/2 text-mute" /><input className="isian !min-h-14 !pl-12" placeholder="Cari, misalnya stok atau diskon" value={text} onChange={(e) => setText(e.target.value)} /></label>
        {!text && <div className="gulir-x mt-4 flex gap-1.5" role="tablist" aria-label="Topik">{TOPICS.map((t) => <button key={t} type="button" role="tab" aria-selected={t === topic} onClick={() => setTopic(t)} className="min-h-12 shrink-0 rounded-xl px-4 font-semibold text-mute hover:bg-bleu-50 aria-selected:bg-ink aria-selected:text-white">{t}</button>)}</div>}
        <div className="mt-3">{list.map((f, i) => <details key={f.id} open={i === 0 && !text ? true : undefined} className="group border-b border-line"><summary className="flex min-h-16 items-center justify-between gap-4 py-3 text-[1.15rem] font-semibold hover:text-bleu">{f.q}<ChevronDown size={22} className="shrink-0 text-bleu transition-transform group-open:rotate-180" /></summary><p className="max-w-[62ch] pb-5">{f.a}</p></details>)}{!list.length && <p className="py-8 text-mute">Tidak ada yang cocok. Tanyakan langsung ke Miette di sebelah.</p>}</div>
      </section>
      <section className={cx("order-1 rounded-[26px] border border-line bg-white p-4 shadow-angkat sm:p-6 lg:sticky lg:top-28 lg:order-2")} aria-label="Tanya asisten Miette"><h2 className="judul judul-3 mb-1">Tanya Miette</h2><p className="mb-2 text-mute">Asisten AI yang mengenal seluruh isi aplikasi.</p><Chat className="h-[30rem] lg:h-[min(34rem,calc(100dvh-16rem))]" starters={["Apa bedanya Miette dengan aplikasi kasir?", "Bagaimana cara menerima pesanan dari website?", "Mentega naik terus, apa yang harus kulakukan?"]} /></section>
    </div>
  );
}
