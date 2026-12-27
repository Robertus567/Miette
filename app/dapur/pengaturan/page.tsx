import { Pengaturan, type Bagian } from "@/components/dapur/Pengaturan";
import { requirePage } from "@/lib/server/auth";
import { getMuted, getOvens, getShop } from "@/lib/server/queries";

export const metadata = { title: "Pengaturan" };
export default async function Page({ searchParams }: { searchParams: Promise<{ bagian?: string }> }) {
  const s = await requirePage();
  const [{ bagian }, shop, ovens, muted] = await Promise.all([searchParams, getShop(s.shopId), getOvens(s.shopId), getMuted(s.memberId)]);
  return <Pengaturan key={bagian ?? ""} shop={s.isOwner ? shop : null} ovens={s.isOwner ? ovens : []} muted={muted} part={(bagian as Bagian) ?? null} />;
}
