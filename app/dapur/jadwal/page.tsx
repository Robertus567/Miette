import { Jadwal } from "@/components/dapur/Jadwal";
import { can } from "@/lib/core/perms";
import { DAY, HOUR, startOfDay } from "@/lib/core/time";
import { requirePage } from "@/lib/server/auth";
import { getAdvice, getBatches, getMembers, getOvens, getProducts, getReplan, getShop, getSuggestions } from "@/lib/server/queries";

export const metadata = { title: "Jadwal Produksi" };
export default async function Page({ searchParams }: { searchParams: Promise<{ jadwal?: string }> }) {
  const s = await requirePage("fournee.lihat");
  const now = Date.now(), t0 = startOfDay(now), edit = can(s, "fournee.kelola");
  const [{ jadwal }, batches, ovens, members, products, shop, need, replan, advice] = await Promise.all([searchParams, getBatches(s.shopId, t0 - 12 * HOUR, t0 + 8 * DAY), getOvens(s.shopId), getMembers(s.shopId), getProducts(s.shopId), getShop(s.shopId), edit ? getSuggestions(s.shopId) : [], edit ? getReplan(s.shopId) : [], edit ? getAdvice(s.shopId) : []]);
  return <Jadwal now0={now} batches={batches} ovens={ovens} members={members} products={products.map((p) => ({ id: p.id, name: p.name, tray: p.pcs_per_tray, bakes: p.bake_min > 0, recipe: p.recipe.length > 0 }))} hours={[shop.kitchen_open, shop.kitchen_close]} need={need} replan={replan} advice={advice} shopName={shop.name} openId={jadwal ?? null} />;
}
