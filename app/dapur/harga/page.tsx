import { Harga } from "@/components/dapur/Harga";
import { requirePage } from "@/lib/server/auth";
import { getCosts, getShop } from "@/lib/server/queries";

export const metadata = { title: "Harga Jual" };
export default async function Page() {
  const s = await requirePage("prix.pakai");
  const [list, shop] = await Promise.all([getCosts(s.shopId), getShop(s.shopId)]);
  return <Harga list={list} target={shop.margin_pct} />;
}
