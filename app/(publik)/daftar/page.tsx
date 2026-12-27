import { redirect } from "next/navigation";
import { Daftar } from "@/components/publik/Pintu";
import { getSession } from "@/lib/server/auth";

export const metadata = { title: "Daftar" };
export default async function Page() {
  const s = await getSession();
  if (s && !s.isGuest) redirect("/dapur");
  return <Daftar />;
}
