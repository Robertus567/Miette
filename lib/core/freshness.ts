import { HOUR, ms, type Stamp } from "./time";

export type Fresh = "hangat" | "segar" | "segera" | "lewat";

/** Keadaan satu kelompok roti di etalase menurut umur simpannya. */
export function freshness(bakedAt: Stamp, bestUntil: Stamp, now: Stamp = Date.now()): { state: Fresh; ratio: number; hoursLeft: number } {
  const b = ms(bakedAt);
  const e = ms(bestUntil);
  const n = ms(now);
  const hoursLeft = (e - n) / HOUR;
  const ratio = Math.max(0, Math.min(1, (e - n) / Math.max(1, e - b)));
  if (n >= e) return { state: "lewat", ratio: 0, hoursLeft };
  if (n - b < 2 * HOUR) return { state: "hangat", ratio, hoursLeft };
  if (ratio <= 0.3) return { state: "segera", ratio, hoursLeft };
  return { state: "segar", ratio, hoursLeft };
}

/**
 * Diskon yang disarankan untuk roti yang mendekati batas segar: 20% saat sisa 30% umur simpan,
 * naik bertahap sampai 50% menjelang batas. Harga tidak pernah turun di bawah modal bahan.
 */
export function suggestDiscount(ratio: number, price: number, materialCost: number): number {
  const raw = 20 + 30 * (1 - Math.min(1, ratio / 0.3));
  const maxPct = price > 0 ? Math.max(0, (1 - materialCost / price) * 100) : 0;
  return Math.max(0, Math.floor(Math.min(raw, 50, maxPct) / 5) * 5);
}

export const discounted = (price: number, pct: number) => Math.round((price * (1 - pct / 100)) / 100) * 100;

/** Saran jumlah panggang: rata-rata terjual + cadangan 10%, dibulatkan ke isi loyang bila dekat. */
export function suggestBake(soldPerDay: number, leftoverPerDay: number, pcsPerTray: number): number {
  if (soldPerDay <= 0) return 0;
  const buffer = leftoverPerDay > soldPerDay * 0.15 ? 1 : 1.1;
  const need = Math.ceil(soldPerDay * buffer);
  const tray = Math.max(1, pcsPerTray);
  const full = Math.ceil(need / tray) * tray;
  return full - need <= Math.max(1, tray * 0.2) ? full : need;
}
