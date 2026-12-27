import { Atur } from "@/components/dapur/Atur";
import { requirePage } from "@/lib/server/auth";
import { getMuted, getOvens, getShop } from "@/lib/server/queries";

export const metadata = { title: "Pengaturan" };
export default async function Page() {
  const s = await requirePage();
  const [shop, ovens, muted] = await Promise.all([getShop(s.shopId), getOvens(s.shopId), getMuted(s.memberId)]);
  return <Atur shop={s.isOwner ? shop : null} ovens={s.isOwner ? ovens : []} muted={muted} />;
}
