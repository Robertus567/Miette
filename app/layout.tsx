import type { Metadata, Viewport } from "next";
import "@fontsource/yeseva-one/400.css";
import "@fontsource-variable/hanken-grotesk/index.css";
import "./globals.css";
import { Toaster } from "@/components/ui/toast";

export const metadata: Metadata = {
  metadataBase: process.env.VERCEL_PROJECT_PRODUCTION_URL ? new URL(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) : new URL("http://localhost:3000"),
  title: { default: "Miette, ruang kerja untuk UMKM bakery", template: "%s | Miette" },
  description: "Pesanan, jadwal oven, harga jual, stok bahan, tim, dan website toko untuk UMKM bakery, dalam satu ruang kerja 3D.",
  openGraph: { siteName: "Miette", locale: "id_ID", type: "website" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#2f4fb5" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" data-scroll-behavior="smooth">
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
