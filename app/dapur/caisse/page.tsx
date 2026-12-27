import { Caisse } from "@/components/dapur/Caisse";
import { DAY, startOfDay } from "@/lib/core/time";
import { requirePage } from "@/lib/server/auth";
import { getTrx, getUnpaid } from "@/lib/server/queries";

export const metadata = { title: "Caisse" };
export default async function Page() {
  const s = await requirePage("caisse.lihat");
  const now = Date.now();
  const [trx, unpaid] = await Promise.all([getTrx(s.shopId, startOfDay(now) - 179 * DAY), getUnpaid(s.shopId)]);
  return <Caisse trx={trx} unpaid={unpaid} now={now} />;
}
