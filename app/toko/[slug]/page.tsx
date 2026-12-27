import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Site } from "@/components/site/Site";
import { publicStore } from "@/lib/server/store";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const s = await publicStore((await params).slug);
  return s ? { title: { absolute: s.data.shop.name }, description: s.data.shop.tagline || `Pesan roti dari ${s.data.shop.name}.` } : { title: "Toko tidak ditemukan" };
}
export const dynamic = "force-dynamic";
export default async function Page({ params }: P) {
  const s = await publicStore((await params).slug);
  if (!s) notFound();
  return <Site doc={s.doc} data={s.data} pageId={s.doc.pages[0].id} live />;
}
