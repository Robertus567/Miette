import { Derniere } from "@/components/dapur/Derniere";
import { requirePage } from "@/lib/server/auth";
import { getLeftovers, getShop } from "@/lib/server/queries";

export const metadata = { title: "Dernière Miette" };
export default async function Page() {
  const s = await requirePage("sisa.kelola");
  const [d, shop] = await Promise.all([getLeftovers(s.shopId), getShop(s.shopId)]);
  return <Derniere {...d} close={shop.store_close} slug={shop.published_at ? shop.slug : null} />;
}
