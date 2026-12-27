"use client";
import type { ReactNode } from "react";
import { tryDemo } from "@/lib/actions/auth";
import { Button, useAct, type Look } from "@/components/ui";

/** Membuka salinan toko contoh milik pengunjung ini, tanpa mendaftar. */
export function Try({ as = "pemilik", to, look = "utama", size = "lg", className, children = "Coba sebagai pemilik bakery" }: { as?: "pemilik" | "baker"; to?: string; look?: Look; size?: "sm" | "md" | "lg"; className?: string; children?: ReactNode }) {
  const { busy, go } = useAct();
  return <Button look={look} size={size} busy={busy} className={className} onClick={() => go(() => tryDemo(as, to))}>{busy ? "Membuka toko contoh" : children}</Button>;
}
