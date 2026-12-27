export const rupiah = (n: number) => {
  const v = Math.round(n || 0);
  return `${v < 0 ? "-" : ""}Rp${Math.abs(v).toLocaleString("id-ID")}`;
};
/** Rp1,2 jt / Rp850 rb: untuk kartu angka yang sempit. */
export const rupiahShort = (n: number) => {
  const a = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  const cut = (v: number) => (Math.round(v * 10) / 10).toString().replace(".", ",");
  if (a >= 1e9) return `${sign}Rp${cut(a / 1e9)} M`;
  if (a >= 1e6) return `${sign}Rp${cut(a / 1e6)} jt`;
  if (a >= 1e3) return `${sign}Rp${Math.round(a / 1e3)} rb`;
  return `${sign}Rp${Math.round(a)}`;
};
export const num = (n: number, max = 2) => {
  const p = 10 ** max;
  return (Math.round((n || 0) * p) / p).toLocaleString("id-ID", { maximumFractionDigits: max });
};
/** 1500 g -> 1,5 kg; 800 ml -> 800 ml */
export const qtyUnit = (n: number, unit: string) => {
  if (unit === "g" && Math.abs(n) >= 1000) return `${num(n / 1000)} kg`;
  if (unit === "ml" && Math.abs(n) >= 1000) return `${num(n / 1000)} liter`;
  return `${num(n)} ${unit}`;
};
export const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

/** Nomor WA apa pun -> 62xxxx untuk tautan wa.me. */
export const waNumber = (raw: string) => {
  const d = raw.replace(/\D/g, "");
  if (d.startsWith("62")) return d;
  if (d.startsWith("0")) return `62${d.slice(1)}`;
  if (d.startsWith("8")) return `62${d}`;
  return d;
};
export const waLink = (phone: string, text = "") => `https://wa.me/${waNumber(phone)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");
export const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0);
