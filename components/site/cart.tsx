"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { costOfParts, split, type Part } from "@/lib/core/cart";
import type { StoreData, StoreProduct } from "@/lib/server/store";

export type Line = { p: StoreProduct; qty: number; parts: Part[]; total: number };
type Ctx = { lines: Line[]; total: number; count: number; qty: (id: string) => number; set: (id: string, qty: number) => void; clear: () => void; live: boolean; openOrder: () => void; sheet: boolean; closeSheet: () => void; setDue: (t: number) => void };
const C = createContext<Ctx | null>(null);
export const useCart = () => useContext(C)!;
export const MAX_QTY = 200;

/** Keranjang hanya menyimpan jumlah per menu. Harganya selalu dihitung ulang dari data toko terbaru. */
export function CartProvider({ data, live, children }: { data: StoreData; live: boolean; children: ReactNode }) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const [sheet, setSheet] = useState(false);
  const [due, setDue] = useState(0);
  const ready = useRef(false), store = `miette:${data.shop.slug}`;
  useEffect(() => {
    if (!live) return;
    try { const v = JSON.parse(sessionStorage.getItem(store) ?? "{}"); if (v && typeof v === "object") setCart(v); } catch { /* penyimpanan bisa dimatikan browser */ }
    ready.current = true;
  }, [live, store]);
  useEffect(() => { if (ready.current) try { sessionStorage.setItem(store, JSON.stringify(cart)); } catch { /* sama */ } }, [cart, store]);
  const value = useMemo<Ctx>(() => {
    const now = Date.now(), n = (id: string) => Math.min(MAX_QTY, Math.max(0, Math.floor(Number(cart[id]) || 0)));
    const lines = data.products.filter((p) => n(p.id) > 0).map((p): Line => { const parts = split(p, n(p.id), due || now, now); return { p, qty: n(p.id), parts, total: costOfParts(parts) }; });
    return {
      lines, live, sheet, qty: n, total: lines.reduce((a, l) => a + l.total, 0), count: lines.reduce((a, l) => a + l.qty, 0),
      set: (id, qty) => setCart((c) => { const x = { ...c }; if (qty > 0) x[id] = Math.min(MAX_QTY, qty); else delete x[id]; return x; }),
      clear: () => setCart({}), closeSheet: () => setSheet(false), setDue,
      openOrder: () => { const el = document.getElementById("pesan"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); else setSheet(true); },
    };
  }, [cart, data, live, sheet, due]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
