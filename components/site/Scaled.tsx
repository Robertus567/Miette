"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Menampilkan isi selebar `width` piksel, lalu mengecilkannya sampai muat. Dipakai pratinjau dan kanvas editor. */
export function Scaled({ width, children, className, max = 1 }: { width: number; children: ReactNode; className?: string; max?: number }) {
  const box = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const [s, setS] = useState({ k: 0, h: 0 });
  useEffect(() => {
    const b = box.current!, i = inner.current!;
    const fit = () => { const k = Math.min(max, b.clientWidth / width); setS((o) => { const h = Math.ceil(i.offsetHeight * k); return o.k === k && o.h === h ? o : { k, h }; }); };
    fit();
    const o = new ResizeObserver(fit);
    o.observe(b); o.observe(i);
    return () => o.disconnect();
  }, [width, max]);
  return <div ref={box} className={className}><div className="mx-auto" style={{ width: width * s.k || "100%", height: s.h || 400, overflow: "hidden", visibility: s.k ? "visible" : "hidden" }}><div ref={inner} style={{ width, transform: `scale(${s.k || 1})`, transformOrigin: "0 0" }}>{children}</div></div></div>;
}
