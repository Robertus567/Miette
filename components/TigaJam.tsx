import { clock, relDay } from "@/lib/core/time";

/** Tiga jam yang perlu diketahui: mulai, masuk oven, siap. Bentuknya sama di semua tempat. */
export function TigaJam({ start, bake, ready, now }: { start: number; bake: number | null; ready: number; now: number }) {
  const cell = (label: string, t: number, bg: string) => <li className="min-w-0 flex-1 rounded-xl px-2 py-2 leading-tight min-[24rem]:px-3" style={{ background: bg }}><span className="block text-[0.98rem]">{label}</span><b className="judul angka whitespace-nowrap text-[1.15rem] font-normal min-[24rem]:text-xl">{clock(t)}</b><span className="block text-[0.95rem] text-mute" suppressHydrationWarning>{relDay(t, now)}</span></li>;
  return <ol className="flex gap-1.5">{cell("Mulai", start, "#ffefc0")}{bake !== null && cell("Oven", bake, "#ffd5c4")}{cell("Siap", ready, "#d7ebcf")}</ol>;
}
