import "server-only";
import { cache } from "react";
import { artSrc } from "../core/art";
import { discounted } from "../core/freshness";
import { startOfDay, iso, DAY } from "../core/time";
import { cleanDoc, type SiteDoc } from "../core/site";
import { getDb, one, q } from "./db";
import { DEMO, ensureDemo } from "./seed";

export type StoreProduct = { id: string; name: string; category: string; description: string; price: number; image: string; stock: number; leadHours: number };
export type StoreInfo = { name: string; slug: string; tagline: string; phone: string; address: string; city: string; instagram: string; storeOpen: string; storeClose: string; closedDays: number[]; deliveryFee: number };
export type StoreData = {
  shop: StoreInfo;
  products: StoreProduct[];
  /** Roti yang akan keluar oven hari ini. */
  outOfOven: { name: string; image: string; qty: number; at: string; state: string }[];
  surplus: { lotId: string; productId: string; name: string; image: string; qty: number; price: number; was: number; pct: number; until: string }[];
};
type ShopRow = { id: string; name: string; slug: string; tagline: string; phone: string; address: string; city: string; instagram: string; store_open: string; store_close: string; closed_days: string; delivery_fee: number };

export const closedList = (s: string) => s.split(",").filter(Boolean).map(Number);
const photo = (r: { image_id: string | null; art: string }) => (r.image_id ? `/api/gambar/${r.image_id}` : artSrc(r.art));

export async function storeData(shopId: string): Promise<StoreData> {
  const s = (await one<ShopRow>("select id, name, slug, tagline, phone, address, city, instagram, store_open, store_close, closed_days, delivery_fee from shops where id=$1", [shopId]))!;
  const today = startOfDay(Date.now());
  const [products, bakes, lots] = await Promise.all([
    q<{ id: string; name: string; category: string; description: string; price: number; art: string; image_id: string | null; lead_hours: number; stock: number }>(
      `select p.id, p.name, p.category, p.description, p.price, p.art, p.image_id, p.lead_hours,
        coalesce((select sum(l.qty) from product_lots l where l.product_id=p.id and l.best_until > now() and l.discount_pct=0),0)::int as stock
       from products p where p.shop_id=$1 and p.visible and not p.archived order by p.created_at`,
      [shopId],
    ),
    q<{ name: string; art: string; image_id: string | null; qty: number; bake_end: string; status: string }>(
      `select p.name, p.art, p.image_id, b.qty, b.bake_end, b.status from batches b join products p on p.id=b.product_id
       where b.shop_id=$1 and b.status<>'batal' and p.visible and b.bake_end >= $2::timestamptz and b.bake_end < $3::timestamptz order by b.bake_end limit 10`,
      [shopId, iso(today), iso(today + DAY)],
    ),
    q<{ id: string; product_id: string; name: string; art: string; image_id: string | null; qty: number; price: number; discount_pct: number; best_until: string }>(
      `select l.id, l.product_id, p.name, p.art, p.image_id, l.qty, p.price, l.discount_pct, l.best_until from product_lots l join products p on p.id=l.product_id
       where l.shop_id=$1 and l.qty>0 and l.discount_pct>0 and l.best_until > now() and p.visible order by l.best_until`,
      [shopId],
    ),
  ]);
  return {
    shop: { name: s.name, slug: s.slug, tagline: s.tagline, phone: s.phone, address: s.address, city: s.city, instagram: s.instagram, storeOpen: s.store_open, storeClose: s.store_close, closedDays: closedList(s.closed_days), deliveryFee: s.delivery_fee },
    products: products.map((p) => ({ id: p.id, name: p.name, category: p.category, description: p.description, price: p.price, image: photo(p), stock: p.stock, leadHours: p.lead_hours })),
    outOfOven: bakes.map((b) => ({ name: b.name, image: photo(b), qty: b.qty, at: b.bake_end, state: b.status })),
    surplus: lots.map((l) => ({ lotId: l.id, productId: l.product_id, name: l.name, image: photo(l), qty: l.qty, price: discounted(l.price, l.discount_pct), was: l.price, pct: l.discount_pct, until: l.best_until })),
  };
}

export const publicStore = cache(async (slug: string): Promise<{ doc: SiteDoc; data: StoreData; shopId: string } | null> => {
  if (slug === DEMO.slug) await ensureDemo(await getDb());
  const s = await one<{ id: string; site_live: unknown }>("select id, site_live from shops where slug=$1 and published_at is not null", [slug]);
  const doc = s && cleanDoc(s.site_live);
  if (!s || !doc) return null;
  return { doc, data: await storeData(s.id), shopId: s.id };
});
