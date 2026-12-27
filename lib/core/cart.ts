import { ms } from "./time";

/** Keranjang website. Pembeli hanya memilih jumlah, harga hemat dipasang sendiri bila jam ambilnya memenuhi. */
export type CheapLot = { lotId: string; qty: number; price: number; until: string };
export type Sellable = { id: string; name: string; image: string; price: number; stock: number; leadHours: number; cheap: CheapLot[] };
export type Part = { lotId: string | null; qty: number; price: number };

/** Roti hemat hanya berlaku untuk roti yang ada sekarang, jadi jam ambilnya harus sebelum batas jualnya. */
export function split(p: Pick<Sellable, "price" | "cheap">, qty: number, due: number, now: number): Part[] {
  const out: Part[] = [];
  let left = qty;
  for (const l of [...p.cheap].sort((a, b) => a.price - b.price || ms(a.until) - ms(b.until))) {
    if (left <= 0) break;
    if (ms(l.until) <= now || ms(l.until) < due || l.qty <= 0) continue;
    const n = Math.min(left, l.qty);
    out.push({ lotId: l.lotId, qty: n, price: l.price });
    left -= n;
  }
  if (left > 0) out.push({ lotId: null, qty: left, price: p.price });
  return out;
}
export const costOfParts = (parts: Part[]) => parts.reduce((a, x) => a + x.qty * x.price, 0);

/** Harga yang ditampilkan di semua daftar toko. `only`: semua roti yang ada sedang didiskon. */
export function priceTag(p: Pick<Sellable, "price" | "stock" | "cheap">, now: number): { price: number; cheap: { qty: number; price: number; until: number } | null; only: boolean } {
  const live = p.cheap.filter((l) => l.qty > 0 && ms(l.until) > now);
  if (!live.length) return { price: p.price, cheap: null, only: false };
  const low = Math.min(...live.map((l) => l.price)), same = live.filter((l) => l.price === low);
  return { price: p.price, only: p.stock <= 0, cheap: { price: low, qty: same.reduce((a, l) => a + l.qty, 0), until: Math.min(...same.map((l) => ms(l.until))) } };
}
