import { Brigade } from "@/components/dapur/Brigade";
import { can } from "@/lib/core/perms";
import { requirePage } from "@/lib/server/auth";
import { getMembers, getTasks, getTeam } from "@/lib/server/queries";

export const metadata = { title: "Brigade" };
export default async function Page() {
  const s = await requirePage();
  const boss = can(s, "brigade.atur");
  const [tasks, members, team] = await Promise.all([getTasks(s.shopId, boss ? null : s.memberId), getMembers(s.shopId), s.isOwner ? getTeam(s.shopId) : []]);
  return <Brigade tasks={tasks} members={members} team={team} boss={boss} now0={Date.now()} />;
}
