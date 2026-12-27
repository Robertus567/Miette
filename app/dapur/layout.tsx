import type { Metadata } from "next";
import { cookies } from "next/headers";
import { after } from "next/server";
import { Shell } from "@/components/dapur/Shell";
import { requirePage } from "@/lib/server/auth";
import { patrol } from "@/lib/server/notify";
import { getCounts, getMembers, getNotifs, getShop } from "@/lib/server/queries";
import { DEMO } from "@/lib/server/seed";

export const metadata: Metadata = { title: { default: "Dapur", template: "%s | Miette" }, robots: { index: false } };

export default async function DapurLayout({ children }: { children: React.ReactNode }) {
  const s = await requirePage();
  const [shop, counts, notifs, members, jar] = await Promise.all([getShop(s.shopId), getCounts(s), getNotifs(s.memberId), s.isGuest ? getMembers(s.shopId) : [], cookies()]);
  after(() => patrol(s.shopId).catch((e) => console.error("[ronda]", e)));
  return (
    <Shell key={s.memberId} mode={jar.get("miette_mode")?.value === "2d" ? "2d" : "3d"} shop={{ name: shop.name, slug: shop.slug, live: !!shop.published_at }} counts={counts} notifs={notifs} members={members}
      me={{ name: s.name, title: s.title, memberId: s.memberId, isOwner: s.isOwner, isGuest: s.isGuest, isDemo: s.shopId.startsWith(`${DEMO.prefix}-`), perms: s.perms }}>
      {children}
    </Shell>
  );
}
