import { DAY, atClock, clock, dayName, startOfDay, weekday } from "./time";

/** Jam buka toko untuk tiap hari, dimulai dari Minggu (0) sampai Sabtu (6). */
export type DayHours = { open: string; close: string; off: boolean };
export type Hours = DayHours[];
const OK = /^([01]\d|2[0-3]):[0-5]\d$/;
export const sameHours = (open = "07:00", close = "19:00", off: number[] = []): Hours => Array.from({ length: 7 }, (_, i) => ({ open, close, off: off.includes(i) }));

/** Membersihkan data dari basis data atau formulir. Hari yang rusak diganti jam bawaan. */
export function cleanHours(v: unknown, fallback: Hours = sameHours()): Hours {
  if (!Array.isArray(v) || v.length !== 7) return fallback;
  return v.map((d, i) => {
    const x = (d ?? {}) as Partial<DayHours>;
    const good = typeof x.open === "string" && typeof x.close === "string" && OK.test(x.open) && OK.test(x.close) && x.open < x.close;
    return good ? { open: x.open!, close: x.close!, off: !!x.off } : { ...fallback[i], off: !!x.off };
  });
}
export const dot = (hhmm: string) => hhmm.replace(":", ".");
export const hoursOn = (h: Hours, t: number) => h[weekday(t)];
export const isOpen = (h: Hours, t: number) => { const d = hoursOn(h, t); return !d.off && t >= atClock(t, d.open) && t < atClock(t, d.close); };

/** Kenapa jam ambil ini tidak bisa dipilih. Kosong berarti bisa. */
export function closedReason(h: Hours, t: number): string {
  const d = hoursOn(h, t);
  if (d.off) return `Toko tutup setiap hari ${dayName(weekday(t))}. Pilih hari lain.`;
  if (t < atClock(t, d.open) || t > atClock(t, d.close)) return `Hari ${dayName(weekday(t))} toko buka pukul ${dot(d.open)} sampai ${dot(d.close)}.`;
  return "";
}
/** Kalimat singkat untuk website: buka sampai jam berapa, atau kapan buka lagi. */
export function openLabel(h: Hours, now: number): { open: boolean; text: string } {
  if (isOpen(h, now)) return { open: true, text: `Buka sampai ${dot(hoursOn(h, now).close)}` };
  for (let i = 0; i < 8; i++) {
    const t = startOfDay(now) + i * DAY, d = hoursOn(h, t);
    if (d.off || atClock(t, d.open) <= now) continue;
    return { open: false, text: `Tutup, buka lagi ${i === 0 ? "hari ini" : i === 1 ? "besok" : dayName(weekday(t))} ${clock(atClock(t, d.open))}` };
  }
  return { open: false, text: "Sedang tutup" };
}
/** Jam toko paling pagi dan paling malam, untuk kalimat ringkas. */
export const hoursLine = (h: Hours): string => {
  const on = h.filter((d) => !d.off);
  if (!on.length) return "Tutup sementara";
  const same = on.every((d) => d.open === on[0].open && d.close === on[0].close);
  return same ? `${dot(on[0].open)} sampai ${dot(on[0].close)}` : "Jam berbeda tiap hari";
};
/** Saat terakhir toko masih buka sebelum jam `until`. Roti yang boleh dijual sampai pukul 22 di toko yang tutup pukul 20 hanya bisa diambil sampai pukul 20. */
export function lastOpen(h: Hours, until: number): number {
  for (let i = 0; i < 8; i++) {
    const t = startOfDay(until) - i * DAY, d = hoursOn(h, t);
    if (!d.off && atClock(t, d.open) < until) return Math.min(until, atClock(t, d.close));
  }
  return 0;
}
