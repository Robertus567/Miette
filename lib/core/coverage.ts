/** Mencocokkan kebutuhan pesanan dengan roti di etalase dan roti yang sedang dijadwalkan. */
export type NeedItem = { id: string; orderId: string; productId: string; qty: number; dueAt: number; createdAt?: number };
/** `discSince`: sejak kapan kelompok roti ini didiskon. Pesanan harga biasa yang datang sesudahnya tidak memakai roti itu. */
export type OnShelf = { id?: string; productId: string; qty: number; sellUntil: number; discSince?: number | null };
/** `freshUntil`: roti yang dipanggang terlalu awal tidak dihitung untuk pesanan yang masih jauh. `dueAt`: jam ambil yang dituju jadwal. */
export type Coming = { id?: string; productId: string; qty: number; readyAt: number; freshUntil: number; dueAt?: number | null };
export type Cover = { shelf: number; coming: number; late: number; missing: number };
export type Coverage = Map<string, Cover> & { reserved: Map<string, number>; booked: Map<string, number> };

/** Pesanan harga biasa boleh memakai kelompok roti ini? */
export const usable = (l: { discSince?: number | null }, createdAt?: number) => !l.discSince || (createdAt !== undefined && l.discSince > createdAt);

export function coverage(items: NeedItem[], shelf: OnShelf[], coming: Coming[]): Coverage {
  const s = shelf.map((x) => ({ ...x })).sort((a, b) => a.sellUntil - b.sellUntil);
  const c = coming.map((x) => ({ ...x })).sort((a, b) => a.readyAt - b.readyAt);
  const out = new Map() as Coverage;
  out.reserved = new Map();
  out.booked = new Map();
  const book = (b: Coming, n: number) => { if (b.id) out.booked.set(b.id, (out.booked.get(b.id) ?? 0) + n); };
  const queue = [...items].sort((a, b) => a.dueAt - b.dueAt);
  for (const it of queue) {
    const cover: Cover = { shelf: 0, coming: 0, late: 0, missing: it.qty };
    out.set(it.id, cover);
    for (const lot of s) {
      if (!cover.missing) break;
      if (lot.productId !== it.productId || lot.qty <= 0 || lot.sellUntil < it.dueAt || !usable(lot, it.createdAt)) continue;
      const n = Math.min(cover.missing, lot.qty);
      lot.qty -= n;
      cover.missing -= n;
      cover.shelf += n;
      if (lot.id) out.reserved.set(lot.id, (out.reserved.get(lot.id) ?? 0) + n);
    }
    for (const b of c) {
      if (!cover.missing) break;
      if (b.productId !== it.productId || b.qty <= 0 || b.readyAt > it.dueAt || b.freshUntil < it.dueAt) continue;
      const n = Math.min(cover.missing, b.qty);
      b.qty -= n;
      cover.missing -= n;
      cover.coming += n;
      book(b, n);
    }
    // Jadwal terlambat yang memang dibuat untuk jam ambil ini tidak boleh lebih dulu dipakai pesanan sesudahnya.
    for (const b of c) {
      if (!cover.missing) break;
      if (b.productId !== it.productId || b.qty <= 0 || !b.dueAt || Math.abs(b.dueAt - it.dueAt) > 60_000 || b.readyAt <= it.dueAt) continue;
      const n = Math.min(cover.missing, b.qty);
      b.qty -= n;
      cover.missing -= n;
      cover.late += n;
      book(b, n);
    }
  }
  // Jadwal yang sejak awal diketahui terlambat tetap milik pesanannya, supaya tidak disarankan dua kali.
  for (const it of queue) {
    const cover = out.get(it.id)!;
    for (const b of c) {
      if (!cover.missing) break;
      if (b.productId !== it.productId || b.qty <= 0 || !b.dueAt || b.readyAt <= b.dueAt || it.dueAt < b.dueAt || it.dueAt >= b.readyAt) continue;
      const n = Math.min(cover.missing, b.qty);
      b.qty -= n;
      cover.missing -= n;
      cover.late += n;
      book(b, n);
    }
  }
  return out;
}
