"use client";
import { createContext, useContext, useLayoutEffect, useRef, type ElementType } from "react";
import { cx } from "@/lib/core/format";

/** Diisi hanya oleh editor. Di website sungguhan tulisan tampil sebagai teks biasa. */
export type Edit = { put: (blockId: string, path: string, value: string) => void };
export const EditCtx = createContext<(Edit & { block: string }) | null>(null);
const read = (el: HTMLElement) => (el.innerText ?? "").replace(/\u00a0/g, " ").replace(/\n$/, "");
const TANAM = typeof document === "undefined" ? "true" : (() => { const d = document.createElement("div"); try { d.contentEditable = "plaintext-only"; return d.contentEditable === "plaintext-only" ? "plaintext-only" : "true"; } catch { return "true"; } })();

/** Tulisan yang bisa diketik langsung di kanvas. `k` menunjuk isian widget, misalnya "title" atau "items.2.text". */
export function Teks({ k, v, as: As = "span", className, ph = "Tulis di sini", max = 200, lines }: { k: string; v: unknown; as?: ElementType; className?: string; ph?: string; max?: number; lines?: boolean }) {
  const edit = useContext(EditCtx), text = typeof v === "string" ? v : "", ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !edit) return;
    if (el.contentEditable !== TANAM) el.contentEditable = TANAM;
    if (read(el) !== text) el.textContent = text;
  });
  if (!edit) return text ? <As className={cx(className, lines && "whitespace-pre-line")}>{text}</As> : null;
  return (
    <As ref={ref} data-teks="" data-ph={ph} role="textbox" aria-label={ph} aria-multiline={!!lines} spellCheck={false} suppressContentEditableWarning className={cx("s-ketik", className, lines && "whitespace-pre-wrap")}
      onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => { e.stopPropagation(); if (e.key === "Escape" || (e.key === "Enter" && !lines)) { e.preventDefault(); e.currentTarget.blur(); } }}
      onPaste={(e: React.ClipboardEvent<HTMLElement>) => { e.preventDefault(); const t = e.clipboardData.getData("text/plain"); document.execCommand("insertText", false, lines ? t : t.replace(/\s*\n\s*/g, " ")); }}
      onDrop={(e: React.DragEvent) => e.preventDefault()}
      onInput={(e: React.FormEvent<HTMLElement>) => {
        const el = e.currentTarget;
        let t = read(el);
        if (!t.trim() && el.innerHTML) { el.textContent = ""; t = ""; }
        if (t.length > max) {
          t = t.slice(0, max);
          el.textContent = t;
          const s = getSelection();
          s?.selectAllChildren(el);
          s?.collapseToEnd();
        }
        edit.put(edit.block, k, t);
      }} />
  );
}
