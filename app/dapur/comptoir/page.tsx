import { Comptoir } from "@/components/dapur/Comptoir";
import { requirePage } from "@/lib/server/auth";
import { getMembers, getOrders, getSellItems, getShop } from "@/lib/server/queries";

export const metadata = { title: "Comptoir" };
export default async function Page({ searchParams }: { searchParams: Promise<{ pesanan?: string }> }) {
  const s = await requirePage("comptoir.lihat");
  const [{ pesanan }, active, past, items, members, shop] = await Promise.all([searchParams, getOrders(s.shopId, "jalan"), getOrders(s.shopId, "riwayat"), getSellItems(s.shopId), getMembers(s.shopId), getShop(s.shopId)]);
  return <Comptoir active={active} past={past} items={items} members={members} fee={shop.delivery_fee} shopName={shop.name} openId={pesanan ?? null} />;
}
