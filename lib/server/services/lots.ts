import "server-only";
import { discountNow, discountSteps, sellUntil, type DiscountRule, type LotTime, type Step } from "../../core/freshness";
import { ms } from "../../core/time";
import type { Q } from "../db";

export type LotRow = {
  id: string; product_id: string; name: string; art: string; image_id: string | null; category: string; visible: boolean; price: number; qty: number; made_qty: number;
  baked_at: string; best_until: string; sell_until: string; discount_pct: number; disc_since: string | null; disc_manual: boolean; discountable: boolean; material: number;
};
export const lotTime = (l: Pick<LotRow, "baked_at" | "best_until" | "sell_until">): LotTime => ({ baked: ms(l.baked_at), best: ms(l.best_until), sell: ms(l.sell_until) });
export type Rule = DiscountRule & { auto: boolean };

export async function discountRule(q: Q, shopId: string): Promise<Rule> {
  const [r] = await q<{ disc_auto: boolean; disc_start: number; disc_from: number; disc_to: number }>("select disc_auto, disc_start, disc_from, disc_to from shops where id=$1", [shopId]);
  return { auto: r.disc_auto, start: r.disc_start, from: r.disc_from, to: r.disc_to };
}
export const stepsOf = (l: LotRow, rule: Rule): Step[] => (l.discountable ? discountSteps(lotTime(l), l.price, l.material, rule) : []);

/** Semua roti jadi beserta potongan harga yang berlaku saat ini. Setiap pemanggil melihat harga yang sama. */
export async function liveLots(q: Q, shopId: string): Promise<{ lots: LotRow[]; rule: Rule }> {
  const now = Date.now();
  const rule = await discountRule(q, shopId);
  const lots = await q<LotRow>(
    `select l.id, l.product_id, p.name, p.art, p.image_id, p.category, (p.visible and not p.archived) as visible, p.price, l.qty, l.made_qty, l.baked_at, l.best_until, l.sell_until, l.discount_pct, l.disc_since, l.disc_manual, p.discountable,
      (coalesce((select sum(r.qty * i.unit_cost) from recipe_items r join ingredients i on i.id=r.ingredient_id where r.product_id=p.id),0) * (1 + s.loss_pct / 100) / p.yield_pcs)::float8 as material
     from product_lots l join products p on p.id=l.product_id join shops s on s.id=l.shop_id where l.shop_id=$1 and l.qty>0 order by l.sell_until, l.id`,
    [shopId],
  );
  for (const l of lots) {
    if (l.disc_manual) continue;
    const pct = rule.auto ? discountNow(stepsOf(l, rule), lotTime(l), now) : 0;
    if (pct === l.discount_pct) continue;
    const since = pct ? (l.disc_since ?? new Date(now).toISOString()) : null;
    await q("update product_lots set discount_pct=$2, disc_since=$3::timestamptz where id=$1", [l.id, pct, since]);
    l.discount_pct = pct;
    l.disc_since = since;
  }
  return { lots, rule };
}

export const sellLimit = (bakedAt: number, p: { shelf_hours: number; sell_gap: number | null }) => sellUntil(bakedAt, p.shelf_hours, p.sell_gap);
