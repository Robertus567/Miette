import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Site } from "@/components/site/Site";
import { publicStore } from "@/lib/server/store";

type P = { params: Promise<{ slug: string; halaman: string }> };
async function find({ params }: P) {
  const { slug, halaman } = await params, s = await publicStore(slug);
  const page = s?.doc.pages.find((p) => p.slug && p.slug === halaman);
  return s && page ? { ...s, page } : null;
}
export async function generateMetadata(p: P): Promise<Metadata> {
  const r = await find(p);
  return { title: { absolute: r ? `${r.page.title}, ${r.data.shop.name}` : "Halaman tidak ditemukan" } };
}
export const dynamic = "force-dynamic";
export default async function Page(p: P) {
  const r = await find(p);
  if (!r) notFound();
  return <Site doc={r.doc} data={r.data} pageId={r.page.id} live />;
}
