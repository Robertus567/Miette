import { Pesanan } from "@/components/dapur/Pesanan";
import { can } from "@/lib/core/perms";
import { requirePage } from "@/lib/server/auth";
import { getMembers, getMyCash, getOrders, getSellItems, getShop } from "@/lib/server/queries";

export const metadata = { title: "Pesanan" };
export default async function Page({ searchParams }: { searchParams: Promise<{ pesanan?: string }> }) {
  const s = await requirePage("comptoir.lihat");
  const [{ pesanan }, active, past, items, members, shop, cash] = await Promise.all([searchParams, getOrders(s.shopId, "jalan"), getOrders(s.shopId, "riwayat"), getSellItems(s.shopId), getMembers(s.shopId), getShop(s.shopId), can(s, "comptoir.bayar") ? getMyCash(s.shopId, s.memberId) : null]);
  return <Pesanan active={active} past={past} items={items} members={members} hours={shop.hours} shopName={shop.name} cash={cash} openId={pesanan ?? null} />;
}
