import { getSession } from "@/lib/server/auth";
import { one } from "@/lib/server/db";
import { patrol } from "@/lib/server/notify";
import { getNotifs } from "@/lib/server/queries";

export const dynamic = "force-dynamic";
/** Dipanggil setiap 12 detik selama dapur terbuka: ronda, lalu kabar terbaru dan tanda perubahan data. */
export async function GET() {
  const s = await getSession();
  if (!s) return Response.json({ error: "Sesi berakhir" }, { status: 401 });
  try {
    await patrol(s.shopId);
    const [notifs, mark] = await Promise.all([
      getNotifs(s.memberId),
      one<{ stamp: string }>(
        `select concat_ws('|',
          (select count(*) || ':' || count(*) filter (where status='baru') || ':' || count(*) filter (where status='diproses') || ':' || count(*) filter (where status='siap') || ':' || coalesce(sum(paid),0) from orders where shop_id=$1),
          (select count(*) || ':' || count(*) filter (where status='aduk') || ':' || count(*) filter (where status='panggang') || ':' || count(*) filter (where status='selesai') from batches where shop_id=$1),
          (select coalesce(sum(qty),0) || ':' || coalesce(sum(discount_pct),0) from product_lots where shop_id=$1),
          (select count(*) || ':' || count(*) filter (where status='jalan') || ':' || count(*) filter (where status='beres') from tasks where shop_id=$1),
          (select count(*) from stock_moves where shop_id=$1)) as stamp`,
        [s.shopId],
      ),
    ]);
    return Response.json({ notifs, stamp: mark!.stamp }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[denyut]", e);
    return Response.json({ error: "Gangguan sementara" }, { status: 503 });
  }
}
