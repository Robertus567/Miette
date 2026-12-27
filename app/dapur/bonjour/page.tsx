import { Bonjour } from "@/components/dapur/Bonjour";
import { requirePage } from "@/lib/server/auth";

export const metadata = { title: "Bonjour" };
export default async function Page() {
  return <Bonjour s={await requirePage()} />;
}
