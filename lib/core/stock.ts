/** Pengambilan stok berurutan: yang paling cepat kedaluwarsa dipakai lebih dulu (FEFO). */
export type Lot = { id: string; qty: number; expires: string | null };
export type Take = { id: string; qty: number };

const EPS = 1e-6;
const order = (a: Lot, b: Lot) => (a.expires ?? "9999").localeCompare(b.expires ?? "9999");

export function takeFefo(lots: Lot[], need: number): { takes: Take[]; short: number } {
  let left = need;
  const takes: Take[] = [];
  for (const l of [...lots].sort(order)) {
    if (left <= EPS) break;
    if (l.qty <= EPS) continue;
    const qty = Math.min(l.qty, left);
    takes.push({ id: l.id, qty });
    left -= qty;
  }
  return { takes, short: left > EPS ? left : 0 };
}

export type NeedLine = { ingredientId: string; qty: number };
/** Kebutuhan bahan untuk `pieces` buah dari resep yang ditulis per adonan. */
export function scaleRecipe(recipe: NeedLine[], yieldPcs: number, pieces: number): NeedLine[] {
  const k = pieces / Math.max(1, yieldPcs);
  return recipe.map((r) => ({ ingredientId: r.ingredientId, qty: r.qty * k }));
}
export function mergeNeeds(lists: NeedLine[][]): Map<string, number> {
  const m = new Map<string, number>();
  for (const list of lists) for (const n of list) m.set(n.ingredientId, (m.get(n.ingredientId) ?? 0) + n.qty);
  return m;
}
