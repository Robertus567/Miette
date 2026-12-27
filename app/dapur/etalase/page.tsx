import { Etalase } from "@/components/dapur/Etalase";
import { can } from "@/lib/core/perms";
import { requirePage } from "@/lib/server/auth";
import { getCosts, getIngredients, getLots, getProducts } from "@/lib/server/queries";

export const metadata = { title: "Etalase & Menu" };
export default async function Page({ searchParams }: { searchParams: Promise<{ baru?: string }> }) {
  const s = await requirePage("vitrine.lihat");
  const edit = can(s, "vitrine.kelola");
  const [{ baru }, lots, products, ings, costs] = await Promise.all([searchParams, getLots(s.shopId), getProducts(s.shopId), edit ? getIngredients(s.shopId) : [], can(s, "prix.pakai") ? getCosts(s.shopId) : []]);
  return <Etalase now0={Date.now()} lots={lots} products={products} ings={ings.map((i) => ({ id: i.id, name: i.name, unit: i.unit }))} hpp={Object.fromEntries(costs.map((c) => [c.id, c.cost.hpp]))} fresh={typeof baru === "string" ? baru.slice(0, 60) : null} />;
}
