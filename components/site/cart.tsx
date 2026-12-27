"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { StoreData } from "@/lib/server/store";

export type Line = { key: string; productId: string; lotId: string | null; name: string; image: string; price: number; qty: number; max: number; until: string | null };
type Ctx = { lines: Line[]; total: number; count: number; set: (key: string, qty: number) => void; clear: () => void; live: boolean; openOrder: () => void; sheet: boolean; closeSheet: () => void };
const C = createContext<Ctx | null>(null);
export const useCart = () => useContext(C)!;

export function CartProvider({ data, live, children }: { data: StoreData; live: boolean; children: ReactNode }) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const [sheet, setSheet] = useState(false);
  const ready = useRef(false), store = `miette:${data.shop.slug}`;
  useEffect(() => {
    if (!live) return;
    try { const v = JSON.parse(sessionStorage.getItem(store) ?? "{}"); if (v && typeof v === "object") setCart(v); } catch { /* penyimpanan bisa dimatikan browser */ }
    ready.current = true;
  }, [live, store]);
  useEffect(() => { if (ready.current) try { sessionStorage.setItem(store, JSON.stringify(cart)); } catch { /* sama */ } }, [cart, store]);
  const value = useMemo<Ctx>(() => {
    const all: Omit<Line, "qty">[] = [
      ...data.surplus.map((s) => ({ key: s.lotId, productId: s.productId, lotId: s.lotId, name: `${s.name} (hemat)`, image: s.image, price: s.price, max: s.qty, until: s.until })),
      ...data.products.map((p) => ({ key: p.id, productId: p.id, lotId: null, name: p.name, image: p.image, price: p.price, max: 200, until: null })),
    ];
    const lines = all.flatMap((l) => (cart[l.key] > 0 ? [{ ...l, qty: Math.min(cart[l.key], l.max) }] : []));
    return {
      lines, live, sheet, total: lines.reduce((a, l) => a + l.price * l.qty, 0), count: lines.reduce((a, l) => a + l.qty, 0),
      set: (key, qty) => setCart((c) => { const n = { ...c }; if (qty > 0) n[key] = qty; else delete n[key]; return n; }),
      clear: () => setCart({}), closeSheet: () => setSheet(false),
      openOrder: () => { const el = document.getElementById("pesan"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); else setSheet(true); },
    };
  }, [cart, data, live, sheet]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
