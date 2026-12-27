import { Fournee } from "@/components/dapur/Fournee";
import { can } from "@/lib/core/perms";
import { DAY, HOUR, startOfDay } from "@/lib/core/time";
import { requirePage } from "@/lib/server/auth";
import { getBatches, getMembers, getOvens, getProducts, getShop, getSuggestions } from "@/lib/server/queries";

export const metadata = { title: "Fournée" };
export default async function Page({ searchParams }: { searchParams: Promise<{ jadwal?: string }> }) {
  const s = await requirePage("fournee.lihat");
  const now = Date.now(), t0 = startOfDay(now), edit = can(s, "fournee.kelola");
  const [{ jadwal }, batches, ovens, members, products, shop, need] = await Promise.all([searchParams, getBatches(s.shopId, t0 - 12 * HOUR, t0 + 8 * DAY), getOvens(s.shopId), getMembers(s.shopId), getProducts(s.shopId), getShop(s.shopId), edit ? getSuggestions(s.shopId) : []]);
  return <Fournee now0={now} batches={batches} ovens={ovens} members={members} products={products.map((p) => ({ id: p.id, name: p.name, tray: p.pcs_per_tray, recipe: p.recipe.length > 0 }))} hours={[shop.kitchen_open, shop.kitchen_close]} need={need} openId={jadwal ?? null} />;
}
