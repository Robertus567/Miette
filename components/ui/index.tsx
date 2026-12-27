"use client";
import Link from "next/link";
import { LoaderCircle, Minus, Plus, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, useTransition, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { srcSetOf } from "@/lib/core/art";
import { cx } from "@/lib/core/format";
import type { Result } from "@/lib/server/result";
import { toast } from "./toast";

export { toast };

/* ---------- Tombol ---------- */
const LOOK = {
  utama: "bg-bleu text-white hover:bg-bleu-600 active:bg-bleu-800 disabled:bg-line-deep",
  mentega: "bg-beurre text-ink hover:bg-beurre-400 disabled:opacity-60",
  lembut: "bg-bleu-50 text-bleu-600 hover:bg-bleu-100 disabled:opacity-60",
  garis: "border-[1.5px] border-line-deep bg-white text-ink hover:border-bleu hover:text-bleu disabled:opacity-60",
  polos: "text-bleu-600 hover:bg-bleu-50 disabled:opacity-60",
  bahaya: "bg-rose-50 text-framboise-600 hover:bg-rose-100 disabled:opacity-60",
};
export type Look = keyof typeof LOOK;
const SIZE = { md: "min-h-12 px-5 text-[1.0625rem]", sm: "min-h-10 px-3.5 text-base", lg: "min-h-14 px-7 text-lg" };
const base = "inline-flex items-center justify-center gap-2 rounded-xl font-semibold leading-tight text-center transition-colors duration-150 select-none";

export function Button({ look = "utama", size = "md", busy, className, children, disabled, type = "button", ...p }: ComponentProps<"button"> & { look?: Look; size?: keyof typeof SIZE; busy?: boolean }) {
  return (
    <button type={type} disabled={disabled || busy} className={cx(base, LOOK[look], SIZE[size], className)} {...p}>
      {busy && <LoaderCircle size={19} className="animate-spin" />}
      {children}
    </button>
  );
}
export function LinkButton({ look = "utama", size = "md", className, ...p }: ComponentProps<typeof Link> & { look?: Look; size?: keyof typeof SIZE }) {
  return <Link className={cx(base, LOOK[look], SIZE[size], className)} {...p} />;
}
export function IconButton({ label, className, children, ...p }: ComponentProps<"button"> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx("grid size-11 shrink-0 place-items-center rounded-xl text-ink transition-colors hover:bg-bleu-50 hover:text-bleu disabled:opacity-40", className)} {...p}>
      {children}
    </button>
  );
}

/* ---------- Isian ---------- */
export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1.5 block font-semibold leading-snug">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-base leading-snug text-mute">{hint}</span>}
    </label>
  );
}
export const Input = ({ className, ...p }: ComponentProps<"input">) => <input className={cx("isian", className)} {...p} />;
export const Area = ({ className, ...p }: ComponentProps<"textarea">) => <textarea rows={3} className={cx("isian resize-y", className)} {...p} />;
export const Select = ({ className, ...p }: ComponentProps<"select">) => <select className={cx("isian", className)} {...p} />;

/** Angka dengan satuan di ujungnya. Kosong diizinkan selama mengetik. */
export function NumberInput({ value, onChange, unit, prefix, step, min = 0, max, className, ...p }: { value: number; onChange: (n: number) => void; unit?: string; prefix?: string; step?: number; min?: number; max?: number; className?: string } & Omit<ComponentProps<"input">, "value" | "onChange" | "step" | "min" | "max" | "prefix">) {
  const money = prefix === "Rp";
  const show = useCallback((n: number) => (money ? (n ? Math.round(n).toLocaleString("id-ID") : "") : n ? String(Math.round(n * 1000) / 1000).replace(".", ",") : ""), [money]);
  const [text, setText] = useState(show(value));
  const last = useRef(value);
  useEffect(() => {
    if (value !== last.current) {
      last.current = value;
      setText(show(value));
    }
  }, [value, show]);
  const set = (raw: string) => {
    const clean = money ? raw.replace(/\D/g, "") : raw.replace(/[^\d.,]/g, "").replace(".", ",");
    let n = money ? Number(clean || 0) : Number(clean.replace(",", ".") || 0);
    if (!Number.isFinite(n)) n = 0;
    if (max !== undefined && n > max) n = max;
    last.current = n;
    setText(money ? show(n) : n === max ? show(n) : clean);
    onChange(n);
  };
  return (
    <span className={cx("isian flex items-center gap-2 !py-0 focus-within:border-bleu focus-within:shadow-[0_0_0_4px_var(--color-bleu-100)]", className)}>
      {prefix && <span className="shrink-0 font-medium text-mute">{prefix}</span>}
      <input {...p} inputMode={step && step < 1 ? "decimal" : money ? "numeric" : "decimal"} value={text} placeholder={p.placeholder ?? "0"} onChange={(e) => set(e.target.value)} onBlur={() => { if (value < min) { last.current = min; onChange(min); setText(show(min)); } }} className="angka min-h-[2.85rem] w-full min-w-0 bg-transparent outline-none" />
      {unit && <span className="shrink-0 font-medium text-mute">{unit}</span>}
    </span>
  );
}

export function Stepper({ value, onChange, min = 0, max = 999, label, small }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string; small?: boolean }) {
  const b = cx("grid shrink-0 place-items-center rounded-[10px] bg-bleu-50 text-bleu-600 transition-colors hover:bg-bleu-100 disabled:opacity-35", small ? "size-9" : "size-11");
  return (
    <span className="inline-flex items-center gap-1" role="group" aria-label={label}>
      <button type="button" aria-label={`Kurangi ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} className={b}><Minus size={18} /></button>
      <input aria-label={label} inputMode="numeric" value={value} onFocus={(e) => e.target.select()} onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value.replace(/\D/g, "") || 0))))} className={cx("angka rounded-lg bg-transparent text-center font-semibold outline-none focus:bg-bleu-50", small ? "h-9 w-9" : "h-11 w-12")} />
      <button type="button" aria-label={`Tambah ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} className={b}><Plus size={18} /></button>
    </span>
  );
}

export function Switch({ on, onChange, label, hint, disabled }: { on: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-4 rounded-xl py-1.5 text-left disabled:opacity-50">
      <span className="min-w-0"><span className="block font-semibold leading-snug">{label}</span>{hint && <span className="mt-0.5 block text-base leading-snug text-mute">{hint}</span>}</span>
      <span className={cx("relative h-8 w-14 shrink-0 rounded-[10px] transition-colors", on ? "bg-bleu" : "bg-line-deep")}>
        <span className={cx("absolute top-1 size-6 rounded-[7px] bg-white shadow transition-[left] duration-200", on ? "left-7" : "left-1")} />
      </span>
    </button>
  );
}

export function Segment<T extends string>({ value, onChange, options, label, full, tone = "#2f4fb5" }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; count?: number }[]; label: string; full?: boolean; tone?: string }) {
  return (
    <div role="tablist" aria-label={label} className={cx("gulir-x -mx-1 flex gap-1 px-1 py-1", full && "w-full")}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" role="tab" aria-selected={on} onClick={() => onChange(o.value)} style={on ? { background: tone } : undefined}
            className={cx("flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 font-semibold transition-colors", full && "flex-1", on ? "text-white" : "text-mute hover:bg-bleu-50 hover:text-ink")}>
            {o.label}
            {o.count !== undefined && <span className={cx("angka grid h-6 min-w-6 place-items-center rounded-md px-1.5 text-[0.95rem]", on ? "bg-white/25" : "bg-bleu-50 text-ink")}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

const TONES = {
  biru: "bg-bleu-50 text-bleu-600", kuning: "bg-beurre-100 text-beurre-700", merah: "bg-rose-50 text-framboise-600", hijau: "bg-pistache-50 text-pistache-700", cokelat: "bg-croute-50 text-croute-700", bara: "bg-braise-50 text-braise-700", abu: "bg-[#eef1f7] text-[#4a5474]",
};
export type Tone = keyof typeof TONES;
export const Badge = ({ tone = "biru", children, className }: { tone?: Tone; children: ReactNode; className?: string }) => (
  <span className={cx("inline-flex min-h-7 items-center gap-1.5 rounded-lg px-2.5 text-[0.98rem] font-semibold leading-tight", TONES[tone], className)}>{children}</span>
);

export function Empty({ img, title, children, action }: { img?: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center rounded-[20px] border-2 border-dashed border-line-deep px-6 py-10 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {img && <img src={img} srcSet={srcSetOf(img)} sizes="112px" alt="" width={130} height={130} className="mb-2 h-28 w-auto object-contain" />}
      <p className="judul judul-3">{title}</p>
      {children && <p className="mt-2 max-w-md text-mute">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ---------- Dialog ---------- */
const noop = () => () => undefined;
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);
let locks = 0;

export function Dialog({ open, onClose, title, sub, children, foot, wide, tone }: { open: boolean; onClose: () => void; title: ReactNode; sub?: ReactNode; children: ReactNode; foot?: ReactNode; wide?: boolean; tone?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const mounted = useMounted();
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    locks++;
    document.documentElement.style.overflow = "hidden";
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); close.current(); return; }
      if (e.key !== "Tab" || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLElement>("a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex='0']")];
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    const el = box.current;
    el?.addEventListener("keydown", key);
    return () => {
      el?.removeEventListener("keydown", key);
      if (--locks <= 0) { locks = 0; document.documentElement.style.overflow = ""; }
      before?.focus?.({ preventScroll: true });
    };
  }, [open]);
  if (!open || !mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6" onKeyDown={(e) => e.stopPropagation()}>
      <div className="absolute inset-0 animate-pudar bg-ink/45" onClick={onClose} />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className={cx("relative flex max-h-[92dvh] w-full animate-masuk flex-col overflow-hidden rounded-t-[26px] bg-white shadow-lapis outline-none sm:max-h-[88dvh] sm:rounded-[26px]", wide ? "sm:max-w-3xl" : "sm:max-w-xl")}>
        <div className="torchon shrink-0" style={{ "--garis": tone ?? "var(--color-bleu)" } as React.CSSProperties} />
        <header className="flex shrink-0 items-start gap-3 px-5 pt-5 pb-3 sm:px-7">
          <div className="min-w-0 flex-1">
            <h2 id={id} className="judul judul-3">{title}</h2>
            {sub && <p className="mt-1 leading-snug text-mute">{sub}</p>}
          </div>
          <IconButton label="Tutup" onClick={onClose} className="-mr-2 -mt-1"><X size={22} /></IconButton>
        </header>
        <div className="gulir min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 sm:px-7">{children}</div>
        {foot && <footer className="aman-bawah flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-line bg-milk px-5 pt-4 sm:px-7">{foot}</footer>}
      </div>
    </div>,
    document.body,
  );
}

export function Confirm({ open, onClose, onYes, title, children, yes, busy, danger = true }: { open: boolean; onClose: () => void; onYes: () => void; title: string; children?: ReactNode; yes: string; busy?: boolean; danger?: boolean }) {
  return (
    <Dialog open={open} onClose={onClose} title={title} foot={<><Button look="garis" onClick={onClose}>Tidak jadi</Button><Button look={danger ? "bahaya" : "utama"} busy={busy} onClick={onYes}>{yes}</Button></>}>
      <div className="text-mute">{children}</div>
    </Dialog>
  );
}

/* ---------- Pembantu ---------- */
/** Menjalankan aksi server, menampilkan hasilnya, dan mencegah klik ganda. */
export function useAct() {
  const [busy, start] = useTransition();
  const go = useCallback(<T,>(fn: () => Promise<Result<T>>, onOk?: (data: T) => void, quiet = false) => {
    start(async () => {
      let r: Result<T>;
      try {
        r = await fn();
      } catch (e) {
        if (String((e as { digest?: string })?.digest ?? "").startsWith("NEXT_")) throw e;
        toast("Sambungan terputus. Periksa internetmu lalu coba lagi.", "salah");
        return;
      }
      if (!r) return;
      if (!r.ok) return toast(r.error, "salah");
      if (r.message && !quiet) toast(r.message);
      onOk?.(r.data);
    });
  }, []);
  return { busy, go };
}

/** Jam yang berdetak. Nol saat render server supaya tidak berbeda dengan browser. */
export function useNow(every = 1000, initial = 0) {
  const [now, set] = useState(initial);
  useEffect(() => {
    set(Date.now());
    const t = setInterval(() => set(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}

export function Img({ src, alt = "", className, size = 240, eager, style }: { src: string; alt?: string; className?: string; size?: number; eager?: boolean; style?: CSSProperties }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} srcSet={srcSetOf(src)} sizes={`${size}px`} alt={alt} width={size} height={size} loading={eager ? "eager" : "lazy"} decoding="async" className={className} style={style} />;
}
