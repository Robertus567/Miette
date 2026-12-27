import { HariIni } from "@/components/dapur/HariIni";
import { requirePage } from "@/lib/server/auth";

export default async function Page() {
  return <HariIni s={await requirePage()} />;
}
