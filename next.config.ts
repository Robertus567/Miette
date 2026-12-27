import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];
/** Alamat lama tetap berfungsi, misalnya dari notifikasi yang dikirim sebelum namanya diganti. */
const MOVED = { bonjour: "/hari-ini", comptoir: "/pesanan", vitrine: "/etalase", "derniere-miette": "/roti-sisa", enseigne: "/website", fournee: "/jadwal", "garde-manger": "/stok", brigade: "/tim", "juste-prix": "/harga", caisse: "/keuangan" };

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/(roti|stasiun|cuplikan)/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
    ];
  },
  async redirects() {
    return Object.entries(MOVED).map(([from, to]) => ({ source: `/dapur/${from}`, destination: `/dapur${to}`, permanent: false }));
  },
};

export default nextConfig;
