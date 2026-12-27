import { HOUR, MIN, ms, type Stamp } from "./time";

/**
 * Umur roti dibagi empat: baru, segar, hemat, lalu berhenti dijual.
 *
 * Pembeli jarang langsung makan, jadi roti berhenti dijual sebelum batas segarnya. Sisa waktu itu
 * dipakai pembeli di rumah, atau dipakai toko untuk mendonasikan rotinya selagi masih layak.
 */
export type Fresh = "hangat" | "segar" | "hemat" | "simpan" | "lewat";
export type DiscountRule = { start: number; from: number; to: number };
export const DEFAULT_RULE: DiscountRule = { start: 40, from: 20, to: 50 };

/** Lama jeda antara berhenti dijual dan batas segar: seperlima umur roti, minimal 2 jam, maksimal 12 jam. */
export function sellGapHours(shelfHours: number, custom?: number | null): number {
  const auto = Math.min(12, Math.max(2, shelfHours * 0.2));
  // Roti yang sangat singkat umurnya tetap punya separuh waktu untuk dijual.
  return Math.min(shelfHours / 2, custom ?? auto);
}
export const sellLifeHours = (shelfHours: number, custom?: number | null) => shelfHours - sellGapHours(shelfHours, custom);
export const sellUntil = (bakedAt: Stamp, shelfHours: number, custom?: number | null) => ms(bakedAt) + Math.round((sellLifeHours(shelfHours, custom) * HOUR) / MIN) * MIN;

export type LotTime = { baked: number; best: number; sell: number };
/** Jam roti mulai dijual hemat. Selalu sebelum batas jual. */
export const discountStart = (l: LotTime, rule: DiscountRule) => Math.min(l.best - ((l.best - l.baked) * rule.start) / 100, l.sell - (l.sell - l.baked) * 0.15);

export function freshness(l: LotTime, now: number, rule: DiscountRule = DEFAULT_RULE): { state: Fresh; ratio: number; hoursLeft: number; sellLeft: number } {
  const ratio = Math.max(0, Math.min(1, (l.best - now) / Math.max(1, l.best - l.baked)));
  const rest = { ratio, hoursLeft: (l.best - now) / HOUR, sellLeft: (l.sell - now) / HOUR };
  if (now >= l.best) return { state: "lewat", ...rest, ratio: 0 };
  if (now >= l.sell) return { state: "simpan", ...rest };
  if (now >= discountStart(l, rule)) return { state: "hemat", ...rest };
  return { state: now - l.baked < 2 * HOUR ? "hangat" : "segar", ...rest };
}

export type Step = { pct: number; from: number; price: number };
export const discounted = (price: number, pct: number) => Math.round((price * (1 - pct / 100)) / 100) * 100;

/**
 * Tangga diskon: potongan naik 5% demi 5% dengan jarak waktu yang sama sampai batas jual.
 * Harganya tidak pernah turun di bawah modal bahan.
 */
export function discountSteps(l: LotTime, price: number, materialCost: number, rule: DiscountRule = DEFAULT_RULE): Step[] {
  const max = price > 0 ? Math.floor((Math.max(0, 1 - materialCost / price) * 100) / 5) * 5 : 0;
  const to = Math.min(Math.max(rule.from, rule.to), max);
  const pcts: number[] = [];
  for (let p = Math.min(rule.from, to); p <= to && p > 0; p += 5) pcts.push(p);
  const start = discountStart(l, rule), part = (l.sell - start) / Math.max(1, pcts.length);
  return pcts.map((pct, i) => ({ pct, from: start + part * i, price: discounted(price, pct) }));
}
/** Potongan yang berlaku sekarang. 0 bila belum waktunya atau sudah berhenti dijual. */
export function discountNow(steps: Step[], l: LotTime, now: number): number {
  if (now >= l.sell) return 0;
  return steps.reduce((a, s) => (now >= s.from ? s.pct : a), 0);
}

/** Saran jumlah panggang: rata-rata terjual + cadangan 10%, dibulatkan ke isi loyang bila dekat. */
export function suggestBake(soldPerDay: number, leftoverPerDay: number, pcsPerTray: number): number {
  if (soldPerDay <= 0) return 0;
  const buffer = leftoverPerDay > soldPerDay * 0.15 ? 1 : 1.1;
  const need = Math.ceil(soldPerDay * buffer);
  const tray = Math.max(1, pcsPerTray);
  const full = Math.ceil(need / tray) * tray;
  return full - need <= Math.max(1, tray * 0.2) ? full : need;
}
