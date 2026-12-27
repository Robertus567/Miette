/**
 * Semua jam di Miette adalah jam dapur di Indonesia bagian barat (WIB, UTC+7).
 * Perhitungan dilakukan manual supaya hasilnya sama di server, browser, dan pengujian.
 */
export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
const OFFSET = 7 * HOUR;

export type Stamp = string | number | Date;

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const HARI_PENDEK = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const BULAN_PANJANG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export const ms = (t: Stamp) => (typeof t === "number" ? t : new Date(t).getTime());
const wib = (t: Stamp) => new Date(ms(t) + OFFSET);
const two = (n: number) => String(n).padStart(2, "0");

/** 2027-01-05 */
export const dayKey = (t: Stamp) => wib(t).toISOString().slice(0, 10);
/** 07.30 */
export const clock = (t: Stamp) => {
  const d = wib(t);
  return `${two(d.getUTCHours())}.${two(d.getUTCMinutes())}`;
};
/** Menit sejak tengah malam WIB. */
export const minuteOfDay = (t: Stamp) => {
  const d = wib(t);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};
export const weekday = (t: Stamp) => wib(t).getUTCDay();
export const dayName = (i: number) => HARI[i];
export const dayShort = (i: number) => HARI_PENDEK[i];

/** Awal hari WIB (epoch ms). */
export const startOfDay = (t: Stamp) => ms(`${dayKey(t)}T00:00:00+07:00`);
/** "07:30" di hari yang sama dengan t. */
export const atClock = (t: Stamp, hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return startOfDay(t) + (h * 60 + (m || 0)) * MIN;
};

/** Sen, 5 Jan */
export const shortDate = (t: Stamp) => {
  const d = wib(t);
  return `${HARI_PENDEK[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]}`;
};
/** Senin, 5 Januari 2027 */
export const longDate = (t: Stamp) => {
  const d = wib(t);
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN_PANJANG[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

/** Hari ini 07.30 / Besok 07.30 / Sen, 5 Jan 07.30 */
export const when = (t: Stamp, now: Stamp = Date.now()) => `${relDay(t, now)} ${clock(t)}`;
/** Bentuk di tengah kalimat: hanya kata seperti "Besok" yang menjadi huruf kecil, nama hari tidak. */
export const inline = (s: string) => s.replace(/^(Hari ini|Besok|Lusa|Kemarin)/, (m) => m.toLowerCase());
export const whenIn = (t: Stamp, now: Stamp = Date.now()) => inline(when(t, now));
export const relIn = (t: Stamp, now: Stamp = Date.now()) => inline(relDay(t, now));
export const relDay = (t: Stamp, now: Stamp = Date.now()) => {
  const diff = Math.round((startOfDay(t) - startOfDay(now)) / DAY);
  if (diff === 0) return "Hari ini";
  if (diff === 1) return "Besok";
  if (diff === -1) return "Kemarin";
  return shortDate(t);
};

/** 95 -> "1 jam 35 menit" */
export const duration = (minutes: number) => {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h >= 48) return `${Math.floor(h / 24)} hari`;
  if (!h) return `${r} menit`;
  return r ? `${h} jam ${r} menit` : `${h} jam`;
};

export const ago = (t: Stamp, now: Stamp = Date.now()) => {
  const diff = Math.round((ms(now) - ms(t)) / MIN);
  if (diff < 1) return "baru saja";
  if (diff < 60) return `${diff} menit lalu`;
  if (diff < 24 * 60) return `${Math.floor(diff / 60)} jam lalu`;
  if (diff < 48 * 60) return "kemarin";
  return shortDate(t);
};

/** Nilai untuk <input type="datetime-local"> dan kebalikannya. */
export const toLocalInput = (t: Stamp) => wib(t).toISOString().slice(0, 16);
export const fromLocalInput = (v: string): number | null => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const t = Date.parse(`${v}:00+07:00`);
  return Number.isFinite(t) ? t : null;
};
export const iso = (t: Stamp) => new Date(ms(t)).toISOString();
export const addDays = (key: string, n: number) => dayKey(ms(`${key}T00:00:00+07:00`) + n * DAY);
/** Selisih hari kalender: b - a (keduanya YYYY-MM-DD). */
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
