import { HariIni } from "@/components/dapur/HariIni";
import { requirePage } from "@/lib/server/auth";

export const metadata = { title: "Hari Ini" };
export default async function Page() {
  return <HariIni s={await requirePage()} />;
}
