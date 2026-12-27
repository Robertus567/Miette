import { Garde } from "@/components/dapur/Garde";
import { dayKey } from "@/lib/core/time";
import { requirePage } from "@/lib/server/auth";
import { getIngredients, getMoves, getShop } from "@/lib/server/queries";

export const metadata = { title: "Garde-Manger" };
export default async function Page({ searchParams }: { searchParams: Promise<{ bahan?: string }> }) {
  const s = await requirePage("garde.lihat");
  const [{ bahan }, list, moves, shop] = await Promise.all([searchParams, getIngredients(s.shopId), getMoves(s.shopId), getShop(s.shopId)]);
  return <Garde list={list} moves={moves} today={dayKey(Date.now())} shopName={shop.name} openId={bahan ?? null} />;
}
