"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SiteDoc } from "@/lib/core/site";
import { saveSite } from "@/lib/actions/shop";

export type SaveState = "tersimpan" | "menunggu" | "menyimpan" | "gagal";
/** Riwayat ubah-batal dan simpan otomatis. Ketikan beruntun pada kolom yang sama menjadi satu langkah. */
export function useDoc(first: SiteDoc, saveFirst: boolean) {
  const [hist, setHist] = useState({ past: [] as SiteDoc[], now: first, next: [] as SiteDoc[] });
  const [state, setState] = useState<SaveState>("tersimpan");
  const tag = useRef({ key: "", at: 0 }), latest = useRef(first), saved = useRef(saveFirst ? null : first), running = useRef(false);
  latest.current = hist.now;
  const change = useCallback((fn: (d: SiteDoc) => SiteDoc | void, key = "") => {
    const t = Date.now(), merge = key !== "" && tag.current.key === key && t - tag.current.at < 1500;
    tag.current = { key, at: t };
    setHist((h) => {
      const copy = structuredClone(h.now), now = fn(copy) ?? copy;
      return { past: merge ? h.past : [...h.past.slice(-59), h.now], now, next: [] };
    });
  }, []);
  const undo = useCallback(() => { tag.current.key = ""; setHist((h) => (h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], next: [h.now, ...h.next] } : h)); }, []);
  const redo = useCallback(() => { tag.current.key = ""; setHist((h) => (h.next.length ? { past: [...h.past, h.now], now: h.next[0], next: h.next.slice(1) } : h)); }, []);
  const save = useCallback(async () => {
    if (running.current || saved.current === latest.current) return;
    running.current = true;
    const doc = latest.current;
    setState("menyimpan");
    const r = await saveSite(doc).catch(() => ({ ok: false }) as const);
    running.current = false;
    if (r.ok) saved.current = doc;
    setState(!r.ok ? "gagal" : latest.current === doc ? "tersimpan" : "menunggu");
    if (r.ok && latest.current !== doc) void save();
  }, []);
  useEffect(() => {
    if (saved.current === hist.now) return setState("tersimpan");
    setState("menunggu");
    const t = setTimeout(() => void save(), 1100);
    return () => clearTimeout(t);
  }, [hist.now, save]);
  useEffect(() => {
    const f = (e: BeforeUnloadEvent) => { if (saved.current !== latest.current) e.preventDefault(); };
    addEventListener("beforeunload", f);
    return () => removeEventListener("beforeunload", f);
  }, []);
  return { doc: hist.now, change, undo, redo, canUndo: hist.past.length > 0, canRedo: hist.next.length > 0, state, save, markSaved: () => { saved.current = latest.current; setState("tersimpan"); } };
}
