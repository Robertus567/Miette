import { redirect } from "next/navigation";
import { Masuk } from "@/components/publik/Pintu";
import { getSession } from "@/lib/server/auth";

export const metadata = { title: "Masuk" };
export default async function Page() {
  const s = await getSession();
  if (s && !s.isGuest) redirect("/dapur");
  return <Masuk />;
}
