import "server-only";
import { cache } from "react";
import { discounted } from "../core/freshness";
import { cleanHours, lastOpen, type Hours } from "../core/hours";
import { startOfDay, iso, ms, DAY, MIN } from "../core/time";
import { cleanDoc, type SiteDoc } from "../core/site";
import { getDb, one, q } from "./db";
import { photo, shelfNow } from "./queries";
import { DEMO, ensureDemo } from "./seed";

export type Cheap = { lotId: string; qty: number; price: number; pct: number; until: string };
/** `stock` hanya roti harga biasa. Roti yang sama dengan harga hemat ada di `cheap`. */
export type StoreProduct = { id: string; name: string; category: string; description: string; price: number; image: string; stock: number; leadHours: number; cheap: Cheap[] };
export type StoreInfo = { name: string; slug: string; tagline: string; phone: string; address: string; city: string; instagram: string; hours: Hours };
export type StoreData = {
  shop: StoreInfo;
  products: StoreProduct[];
  /** Roti yang siap hari ini, dari Jadwal Produksi. Setelah jam terakhir lewat, daftarnya pindah ke hari berikutnya. Roti yang seluruhnya milik pesanan tidak ikut. */
  outOfOven: { id: string; name: string; image: string; at: string; state: string }[];
};
type ShopRow = { id: string; name: string; slug: string; tagline: string; phone: string; address: string; city: string; instagram: string; hours: unknown };


export async function storeData(shopId: string): Promise<StoreData> {
  const s = (await one<ShopRow>("select id, name, slug, tagline, phone, address, city, instagram, hours from shops where id=$1", [shopId]))!;
  const today = startOfDay(Date.now());
  const [products, bakes, shelf] = await Promise.all([
    q<{ id: string; name: string; category: string; description: string; price: number; art: string; image_id: string | null; lead_hours: number }>(
      "select id, name, category, description, price, art, image_id, lead_hours from products where shop_id=$1 and visible and not archived order by created_at, id", [shopId]),
    q<{ batch: string; id: string; name: string; art: string; image_id: string | null; qty: number; at: string; status: string }>(
      `select b.id as batch, b.product_id as id, p.name, p.art, p.image_id, coalesce(b.good_qty, b.qty) as qty, b.ready_at as at, b.status from batches b join products p on p.id=b.product_id
       where b.shop_id=$1 and b.status<>'batal' and p.visible and not p.archived and coalesce(b.good_qty, b.qty) > 0 and b.ready_at >= $2::timestamptz and b.ready_at < $3::timestamptz order by b.ready_at, b.id limit 40`,
      [shopId, iso(today), iso(today + 2 * DAY)],
    ),
    shelfNow(shopId),
  ]);
  const now = Date.now(), hours = cleanHours(s.hours);
  const stock = (id: string) => (shelf.normal.get(id) ?? 0) + shelf.cheap.filter((l) => l.product_id === id).reduce((a, l) => a + l.qty, 0);
  const open = bakes.filter((b) => (b.status === "selesai" ? stock(b.id) > 0 : ms(b.at) > now - 5 * MIN && b.qty > (shelf.booked.get(b.batch) ?? 0)));
  const split = (d: number) => open.filter((b) => ms(b.at) >= today + d * DAY && ms(b.at) < today + (d + 1) * DAY);
  const day = split(0).some((b) => b.status !== "selesai") ? split(0) : split(1).length ? split(1) : split(0);
  return {
    shop: { name: s.name, slug: s.slug, tagline: s.tagline, phone: s.phone, address: s.address, city: s.city, instagram: s.instagram, hours },
    products: products.map((p) => ({
      id: p.id, name: p.name, category: p.category, description: p.description, price: p.price, image: photo(p), stock: shelf.normal.get(p.id) ?? 0, leadHours: p.lead_hours,
      cheap: shelf.cheap.filter((l) => l.product_id === p.id).map((l) => ({ lotId: l.id, qty: l.qty, price: discounted(l.price, l.discount_pct), pct: l.discount_pct, until: iso(lastOpen(hours, ms(l.sell_until))) })).filter((l) => ms(l.until) > now),
    })),
    // Jadwal yang seharusnya sudah selesai tetapi belum ditandai tidak ditampilkan dengan jam yang sudah lewat.
    outOfOven: day.slice(0, 16).map((b) => ({ id: b.id, name: b.name, image: photo(b), at: b.at, state: b.status })),
  };
}

export const publicStore = cache(async (slug: string): Promise<{ doc: SiteDoc; data: StoreData; shopId: string } | null> => {
  if (slug === DEMO.slug) await ensureDemo(await getDb());
  const s = await one<{ id: string; site_live: unknown }>("select id, site_live from shops where slug=$1 and published_at is not null", [slug]);
  const doc = s && cleanDoc(s.site_live);
  if (!s || !doc) return null;
  return { doc, data: await storeData(s.id), shopId: s.id };
});
