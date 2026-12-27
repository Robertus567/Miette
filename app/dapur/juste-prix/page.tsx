import { Prix } from "@/components/dapur/Prix";
import { requirePage } from "@/lib/server/auth";
import { getCosts, getShop } from "@/lib/server/queries";

export const metadata = { title: "Juste Prix" };
export default async function Page() {
  const s = await requirePage("prix.pakai");
  const [list, shop] = await Promise.all([getCosts(s.shopId), getShop(s.shopId)]);
  return <Prix list={list} rate={{ wage: shop.wage_per_hour, energy: shop.energy_per_hour, loss: shop.loss_pct, margin: shop.margin_pct, fee: shop.app_fee_pct }} />;
}
