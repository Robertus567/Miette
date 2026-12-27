"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
/** Memuat ulang data halaman selama tab terlihat. */
export function Refresh({ every }: { every: number }) {
  const r = useRouter();
  useEffect(() => { const t = setInterval(() => document.visibilityState === "visible" && r.refresh(), every); return () => clearInterval(t); }, [r, every]);
  return null;
}
