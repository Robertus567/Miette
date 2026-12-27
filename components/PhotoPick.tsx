"use client";
import { Check, ImagePlus, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { ARTS, artSrc, srcSetOf } from "@/lib/core/art";
import { cx } from "@/lib/core/format";
import { shrink } from "@/lib/image";
import { uploadImage } from "@/lib/actions/shop";
import { toast } from "@/components/ui";

/** Pilih dari 16 roti bawaan, atau unggah foto sendiri. Nilai: "art:kunci" atau "/api/gambar/ID". */
export function PhotoPick({ value, onChange, cols = "grid-cols-4 sm:grid-cols-6" }: { value: string; onChange: (v: string) => void; cols?: string }) {
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const own = value.startsWith("/api/") ? value : null;
  const send = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("file", await shrink(f));
      const r = await uploadImage(fd);
      if (r.ok) onChange(r.data.url);
      else toast(r.error, "salah");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Foto gagal dikirim.", "salah");
    }
    setBusy(false);
    if (file.current) file.current.value = "";
  };
  return (
    <div className={cx("grid gap-2", cols)}>
      <button type="button" disabled={busy} onClick={() => file.current?.click()} className={cx("relative grid aspect-square place-items-center overflow-hidden rounded-xl border-2 border-dashed text-center text-[0.95rem] leading-tight font-semibold", own ? "border-bleu" : "border-line-deep text-bleu-600 hover:border-bleu")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {own && <img src={own} alt="Foto terpilih" className="absolute inset-0 size-full object-cover" />}
        <span className={cx("grid justify-items-center gap-1 p-1", own && "relative rounded-lg bg-white/90 px-2")}>{busy ? <LoaderCircle size={22} className="animate-spin" /> : <ImagePlus size={22} />}{own ? "Ganti" : "Unggah foto"}</span>
      </button>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => void send(e.target.files?.[0])} />
      {ARTS.map((a) => { const on = value === `art:${a.key}`; return (
        <button key={a.key} type="button" aria-label={a.label} aria-pressed={on} title={a.label} onClick={() => onChange(`art:${a.key}`)} className={cx("relative grid aspect-square place-items-center rounded-xl bg-bleu-50 transition-colors", on ? "outline-3 outline-bleu" : "hover:bg-bleu-100")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={artSrc(a.key)} srcSet={srcSetOf(artSrc(a.key))} sizes="100px" alt="" loading="lazy" className="size-[88%] object-contain" />
          {on && <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-md bg-bleu text-white"><Check size={14} /></span>}
        </button>); })}
    </div>
  );
}
