import "server-only";
import { cleanDoc, starterDoc } from "../core/site";
import { getShop, getSite } from "./queries";
import { storeData } from "./store";

/** Bahan yang sama untuk halaman Website Toko dan editornya. */
export async function siteState(shopId: string) {
  const [shop, site, data] = await Promise.all([getShop(shopId), getSite(shopId), storeData(shopId)]);
  const draft = cleanDoc(site.site_draft) ?? cleanDoc(site.site_live) ?? starterDoc(shop);
  const live = cleanDoc(site.site_live);
  return { draft, data, slug: shop.slug, published: !!shop.published_at, changed: !live || JSON.stringify(live) !== JSON.stringify(draft), isNew: !cleanDoc(site.site_draft) };
}
