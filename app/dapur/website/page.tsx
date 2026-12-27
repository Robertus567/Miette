import "@/components/site/fonts";
import { Website } from "@/components/dapur/Website";
import { requirePage } from "@/lib/server/auth";
import { siteState } from "@/lib/server/site-page";

export const metadata = { title: "Website Toko" };
export default async function Page() {
  const s = await requirePage("enseigne.kelola");
  return <Website {...await siteState(s.shopId)} />;
}
