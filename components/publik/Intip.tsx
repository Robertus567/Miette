"use client";
import { useState } from "react";
import { station, stationImg, STATIONS, type StationKey } from "@/lib/core/stations";
import { cx } from "@/lib/core/format";
import { Room3D } from "@/components/dapur/Room3D";
import { Try } from "./Try";

/** Ruang kerja sungguhan di beranda. Bendanya bisa diketuk untuk mengenal fiturnya. */
export function Intip() {
  const [k, setK] = useState<StationKey>("fournee"), [flat, setFlat] = useState(false);
  const s = station(k);
  return (
    <div className="overflow-hidden rounded-[28px] bg-white">
      {flat ? <div className="grid grid-cols-3 gap-2 p-4 sm:grid-cols-6">{STATIONS.map((x) => <button key={x.key} type="button" aria-pressed={x.key === k} onClick={() => setK(x.key)} className="rounded-2xl p-2 font-semibold aria-pressed:bg-beurre-100">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={stationImg(x.key)} alt="" className="mx-auto h-24 object-contain" />{x.name}</button>)}</div>
        : <Room3D preview className="relative h-[27rem] sm:h-[36rem] lg:h-[min(44rem,80dvh)]" onOpen={setK} onFail={() => setFlat(true)} />}
      <div className="grid items-center gap-5 p-5 sm:p-7 lg:grid-cols-[1fr_auto]">
        <div className="flex items-center gap-4 sm:gap-5" aria-live="polite">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={stationImg(k)} alt={s.thing} width={104} height={104} className="size-20 shrink-0 rounded-2xl object-contain sm:size-26" style={{ background: s.tint }} /><div><p className="judul text-[1.5rem] leading-tight" style={{ color: s.ink }}>{s.name} <span className="font-sans text-[1.06rem] text-mute">{s.sub}</span></p><p className="mt-1 max-w-[52ch] leading-snug">{s.does}</p></div></div>
        <div className={cx("flex flex-wrap gap-2.5")}><Try className="max-sm:w-full" /><Try as="baker" look="lembut" className="max-sm:w-full">Coba sebagai baker</Try></div>
      </div>
    </div>
  );
}
