import "@/components/site/fonts";
import { Enseigne } from "@/components/dapur/Enseigne";
import { requirePage } from "@/lib/server/auth";
import { siteState } from "@/lib/server/site-page";

export const metadata = { title: "Enseigne" };
export default async function Page() {
  const s = await requirePage("enseigne.kelola");
  return <Enseigne {...await siteState(s.shopId)} />;
}
