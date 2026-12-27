import "@/components/site/fonts";
import { Editor } from "@/components/editor/Editor";
import { requirePage } from "@/lib/server/auth";
import { siteState } from "@/lib/server/site-page";

export const metadata = { title: "Editor website" };
export default async function Page() {
  const s = await requirePage("enseigne.kelola");
  return <Editor {...await siteState(s.shopId)} />;
}
