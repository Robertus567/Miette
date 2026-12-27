import { DAY, HOUR, atClock, startOfDay, weekday } from "./time";

export type ChatProduct = { id: string; name: string };
export type ChatDraft = {
  customer: string;
  phone: string;
  items: { productId: string; qty: number }[];
  dueAt: number | null;
  note: string;
};

const ANGKA: Record<string, number> = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, selusin: 12, lusin: 12, setengah: 6 };
const HARI: Record<string, number> = { minggu: 0, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, "jum'at": 5, sabtu: 6 };
const BULAN = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");

/** Pembaca chat tanpa AI: mencocokkan nama produk, jumlah, hari, dan jam dari teks bebas. */
export function parseChat(text: string, products: ChatProduct[], now: number): ChatDraft {
  let t = norm(text);
  const phone = text.match(/(?:\+?62|0)8[\d\s-]{7,14}\d/)?.[0].replace(/[\s-]/g, "") ?? "";
  const customer =
    text.match(/(?:nama(?:ku| saya)?|a\.?n\.?|atas nama)\s*[:=]?\s*([A-Za-z][A-Za-z.' ]{1,30}?)(?=[,.\n]|\s+(?:mau|pesan|order|no|wa)\b|$)/i)?.[1]?.trim() ??
    text.match(/(?:ini|dengan|saya|aku)\s+([A-Z][a-z]{2,}(?: [A-Z][a-z]+)?)/)?.[1] ??
    "";
  const dueAt = parseDue(t, now);
  if (phone) t = t.replace(norm(phone), " ");

  const items: ChatDraft["items"] = [];
  for (const p of [...products].sort((a, b) => b.name.length - a.name.length)) {
    const full = norm(p.name);
    const words = full.split(" ").filter((w) => w.length > 3);
    let idx = t.indexOf(full);
    let len = full.length;
    if (idx < 0) {
      const key = words.find((w) => t.includes(w) && products.filter((x) => norm(x.name).includes(w)).length === 1);
      if (!key) continue;
      idx = t.indexOf(key);
      len = key.length;
    }
    const before = t.slice(Math.max(0, idx - 18), idx);
    const after = t.slice(idx + len, idx + len + 14);
    const unit = "(?:pcs|buah|biji|box|kotak|loyang|loaf|potong|porsi)?";
    const b = before.match(new RegExp(`(\\d{1,3}|${Object.keys(ANGKA).join("|")})\\s*x?\\s*${unit}\\s*$`));
    const a = after.match(new RegExp(`^\\s*(?:nya)?\\s*[:x=-]?\\s*(\\d{1,3})\\s*${unit}`));
    const raw = b?.[1] ?? a?.[1];
    const qty = raw ? (ANGKA[raw] ?? Number(raw)) : 1;
    items.push({ productId: p.id, qty: Math.max(1, Math.min(500, qty)) });
    t = t.slice(0, idx) + " ".repeat(len) + t.slice(idx + len);
  }
  return { customer, phone, items, dueAt, note: "" };
}

function parseDue(t: string, now: number): number | null {
  let day: number | null = null;
  if (/\bbesok lusa|\blusa\b/.test(t)) day = startOfDay(now) + 2 * DAY;
  else if (/\bbesok|\bbsk\b/.test(t)) day = startOfDay(now) + DAY;
  else if (/\bhari ini|\bnanti|\bsekarang/.test(t)) day = startOfDay(now);
  const tgl = t.match(new RegExp(`(\\d{1,2})\\s*(${BULAN.join("|")})[a-z]*`));
  if (tgl) {
    const m = BULAN.indexOf(tgl[2]);
    const year = new Date(now + 7 * HOUR).getUTCFullYear();
    const make = (y: number) => Date.parse(`${y}-${String(m + 1).padStart(2, "0")}-${String(Number(tgl[1])).padStart(2, "0")}T00:00:00+07:00`);
    const d = make(year);
    if (Number.isFinite(d)) day = d < startOfDay(now) ? make(year + 1) : d;
  } else if (day === null) {
    const h = Object.keys(HARI).find((k) => new RegExp(`\\b(?:hari )?${k}\\b`).test(t));
    if (h) day = startOfDay(now) + ((HARI[h] - weekday(now) + 7) % 7 || 7) * DAY;
  }
  const jam = t.match(/(?:jam|pukul|pkl)\s*(\d{1,2})(?:[.:](\d{2}))?\s*(pagi|siang|sore|malam)?/);
  if (day === null && !jam) return null;
  let h = jam ? Number(jam[1]) : 10;
  if (jam?.[3] && /sore|malam/.test(jam[3]) && h < 12) h += 12;
  if (jam?.[3] === "siang" && h < 6) h += 12;
  if (h > 23) h = 10;
  const at = atClock(day ?? now, `${h}:${jam?.[2] ?? "00"}`);
  return day === null && at < now ? at + DAY : at;
}
