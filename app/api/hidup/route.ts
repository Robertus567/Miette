/** Tanda bahwa server sudah siap, dipakai skrip penjalan lokal. */
export const dynamic = "force-dynamic";
export const GET = () => Response.json({ app: "miette" }, { headers: { "Cache-Control": "no-store" } });
