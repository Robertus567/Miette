import { Bonjour } from "@/components/dapur/Bonjour";
import { requirePage } from "@/lib/server/auth";

export default async function Page() {
  return <Bonjour s={await requirePage()} />;
}
