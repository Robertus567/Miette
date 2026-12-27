import { srcSetOf } from "@/lib/core/art";
import type { ReactNode } from "react";
import { station, stationImg, type StationKey } from "@/lib/core/stations";

/** Kepala halaman fitur: benda 3D-nya, nama, dan tombol utama. */
export function Kop({ k, children, note }: { k: StationKey; children?: ReactNode; note?: ReactNode }) {
  const s = station(k);
  return (
    <header className="mb-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 pb-4">
        <span className="grid size-[4.6rem] shrink-0 place-items-center rounded-[18px]" style={{ background: s.tint }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={stationImg(k)} srcSet={srcSetOf(stationImg(k))} sizes="72px" alt={s.thing} width={72} height={72} className="size-[4.1rem] object-contain" />
        </span>
        <div className="min-w-[12rem] flex-1">
          <h1 className="judul text-[clamp(1.75rem,1.4rem+1.4vw,2.35rem)]" style={{ color: s.ink }}>{s.name}</h1>
          <p className="text-mute">{note ?? s.sub}</p>
        </div>
        {children && <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>*]:flex-auto max-sm:[&>*]:whitespace-nowrap max-sm:[&>*]:px-3.5">{children}</div>}
      </div>
      <div className="torchon rounded-sm opacity-90" style={{ "--garis": s.ink } as React.CSSProperties} />
    </header>
  );
}
export const Section = ({ title, sub, right, children, className }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={className}>
    <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div><h2 className="judul judul-3">{title}</h2>{sub && <p className="text-mute">{sub}</p>}</div>
      {right}
    </div>
    {children}
  </section>
);
