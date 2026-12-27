"use client";
import { LoaderCircle, SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { askMiette } from "@/lib/actions/ai";
import { cx } from "@/lib/core/format";

type Msg = { role: "user" | "model"; text: string; related?: { id: string; q: string }[]; offline?: boolean };
/** Percakapan dengan Miette. Dipakai di halaman Tanya dan di dalam dapur. */
export function Chat({ inKitchen = false, starters, className, ask, dark }: { inKitchen?: boolean; starters: string[]; className?: string; ask?: { q: string; at: number } | null; dark?: boolean }) {
  const [list, setList] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [wait, setWait] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const send = async (raw: string) => {
    const q = raw.trim().slice(0, 1200);
    if (!q || wait) return;
    const next: Msg[] = [...list, { role: "user", text: q }];
    setList(next);
    setText("");
    setWait(true);
    let reply: Msg;
    try {
      const r = await askMiette(next.slice(-9).map(({ role, text }) => ({ role, text: text.slice(0, 1200) })).filter((m, i) => i > 0 || m.role === "user"), inKitchen);
      reply = r.ok ? { role: "model", text: r.data.text, related: r.data.related, offline: r.data.source === "catatan" } : { role: "model", text: r.error };
    } catch {
      reply = { role: "model", text: "Sambungan terputus. Coba kirim lagi sebentar lagi." };
    }
    setList([...next, reply]);
    setWait(false);
  };
  const sendRef = useRef(send);
  useEffect(() => { sendRef.current = send; });
  useEffect(() => { if (ask) void sendRef.current(ask.q); }, [ask]);
  useEffect(() => { end.current?.parentElement?.scrollTo({ top: end.current.offsetTop, behavior: "smooth" }); }, [list, wait]);
  return (
    <div className={cx("flex min-h-0 flex-col", className)}>
      <div className="gulir relative min-h-0 flex-1 overflow-y-auto overscroll-contain py-2" aria-live="polite">
        {!list.length && (
          <div className="grid gap-3">
            <div className="flex items-end gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/orang/miette.webp" alt="" width={84} height={84} className="size-20 shrink-0 object-contain" />
              <p className="rounded-2xl rounded-bl-md bg-bleu-50 px-4 py-3 leading-snug">{inKitchen ? "Aku bisa membaca keadaan tokomu saat ini: pesanan, jadwal oven, dan bahan. Mau tanya apa?" : "Halo, aku Miette. Tanyakan apa saja soal aplikasi ini atau cara mengurus bakery kecil."}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {starters.map((s) => <button key={s} type="button" onClick={() => send(s)} className={cx("rounded-xl border-[1.5px] px-3.5 py-2 text-left leading-snug font-medium transition-colors", dark ? "border-white/40 text-white hover:bg-white/10" : "border-line-deep bg-white hover:border-bleu hover:text-bleu")}>{s}</button>)}
            </div>
          </div>
        )}
        <ul className="grid gap-3">
          {list.map((m, i) => (
            <li key={i} className={cx("flex", m.role === "user" ? "justify-end" : "justify-start")}>
              <div className={cx("max-w-[88%] rounded-2xl px-4 py-3 leading-relaxed whitespace-pre-line", m.role === "user" ? "rounded-br-md bg-bleu text-white" : "rounded-bl-md bg-bleu-50")}>
                {m.text}
                {m.offline && <span className="mt-2 block text-base text-mute">Dijawab dari catatan bawaan, karena AI sedang tidak terjangkau.</span>}
                {!!m.related?.length && <span className="mt-3 flex flex-wrap gap-2">{m.related.map((r) => <button key={r.id} type="button" onClick={() => send(r.q)} className="rounded-lg bg-white px-3 py-1.5 text-left font-medium text-bleu-600 hover:bg-bleu-100">{r.q}</button>)}</span>}
              </div>
            </li>
          ))}
          {wait && <li className="flex items-center gap-2 text-mute"><LoaderCircle size={20} className="animate-spin" />Miette sedang mencari jawabannya</li>}
        </ul>
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(text); ref.current?.focus(); }} className="mt-3 flex items-end gap-2">
        <textarea ref={ref} rows={1} value={text} maxLength={1200} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(text); } }} placeholder="Tulis pertanyaanmu" aria-label="Pertanyaan" className="isian max-h-36 resize-none" />
        <button type="submit" aria-label="Kirim" disabled={wait || !text.trim()} className="grid size-12 shrink-0 place-items-center rounded-xl bg-bleu text-white hover:bg-bleu-600 disabled:bg-line-deep"><SendHorizontal size={21} /></button>
      </form>
    </div>
  );
}
