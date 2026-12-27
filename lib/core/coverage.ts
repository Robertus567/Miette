/** Mencocokkan kebutuhan pesanan dengan roti di etalase dan roti yang sedang dijadwalkan. */
export type NeedItem = { id: string; orderId: string; productId: string; qty: number; dueAt: number };
export type OnShelf = { productId: string; qty: number; bestUntil: number };
/** `freshUntil`: roti yang dipanggang terlalu awal tidak dihitung untuk pesanan yang masih jauh. */
export type Coming = { productId: string; qty: number; readyAt: number; freshUntil: number };
export type Cover = { shelf: number; coming: number; missing: number };

export function coverage(items: NeedItem[], shelf: OnShelf[], coming: Coming[]): Map<string, Cover> {
  const s = shelf.map((x) => ({ ...x })).sort((a, b) => a.bestUntil - b.bestUntil);
  const c = coming.map((x) => ({ ...x })).sort((a, b) => a.readyAt - b.readyAt);
  const out = new Map<string, Cover>();
  for (const it of [...items].sort((a, b) => a.dueAt - b.dueAt)) {
    let left = it.qty;
    const cover: Cover = { shelf: 0, coming: 0, missing: 0 };
    for (const lot of s) {
      if (!left) break;
      if (lot.productId !== it.productId || lot.qty <= 0 || lot.bestUntil < it.dueAt) continue;
      const n = Math.min(left, lot.qty);
      lot.qty -= n;
      left -= n;
      cover.shelf += n;
    }
    for (const b of c) {
      if (!left) break;
      if (b.productId !== it.productId || b.qty <= 0 || b.readyAt > it.dueAt || b.freshUntil < it.dueAt) continue;
      const n = Math.min(left, b.qty);
      b.qty -= n;
      left -= n;
      cover.coming += n;
    }
    cover.missing = left;
    out.set(it.id, cover);
  }
  return out;
}
