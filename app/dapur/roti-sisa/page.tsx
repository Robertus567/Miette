import { RotiSisa } from "@/components/dapur/RotiSisa";
import { requirePage } from "@/lib/server/auth";
import { getLeftovers, getShop } from "@/lib/server/queries";

export const metadata = { title: "Roti Sisa" };
export default async function Page() {
  const s = await requirePage("sisa.kelola");
  const [d, shop] = await Promise.all([getLeftovers(s.shopId), getShop(s.shopId)]);
  return <RotiSisa {...d} now0={Date.now()} rule={{ auto: shop.disc_auto, start: shop.disc_start, from: shop.disc_from, to: shop.disc_to }} slug={shop.published_at ? shop.slug : null} />;
}
