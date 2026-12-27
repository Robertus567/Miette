import { one } from "@/lib/server/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = /^[\w-]{10,60}$/.test(id) ? await one<{ mime: string; b64: string }>("select mime, encode(data,'base64') as b64 from images where id=$1", [id]) : null;
  if (!r) return new Response("Tidak ditemukan", { status: 404 });
  return new Response(new Uint8Array(Buffer.from(r.b64, "base64")), { headers: { "Content-Type": r.mime, "Cache-Control": "public, max-age=31536000, immutable", "Content-Security-Policy": "default-src 'none'" } });
}
