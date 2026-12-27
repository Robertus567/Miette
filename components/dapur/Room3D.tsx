"use client";
import { Footprints, Maximize, Minus, Moon, Plus, Sun } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cx } from "@/lib/core/format";
import { STATIONS, station, type StationKey } from "@/lib/core/stations";
import type { Room, View } from "@/components/three/room";
import { Mark } from "@/components/brand";

/** Ruang bakery 3D beserta etiket, tuas, dan tombolnya. */
export function Room3D({ counts = {}, focus = null, inset = 0, onOpen, onFail, preview, className, locked }: {
  counts?: Partial<Record<StationKey, number>>; focus?: StationKey | null; inset?: number; onOpen: (k: StationKey) => void; onFail?: () => void; preview?: boolean; className?: string; locked?: (k: StationKey) => boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const room = useRef<Room | null>(null);
  const tags = useRef(new Map<StationKey, HTMLElement>());
  const lines = useRef(new Map<StationKey, SVGLineElement>());
  const [ready, setReady] = useState(false);
  const [shape, setShape] = useState(0);
  const [view, setView] = useState<View>("lihat");
  const [near, setNear] = useState<StationKey | null>(null);
  const [night, setNight] = useState(false);
  const [touch, setTouch] = useState(false);
  const cb = useRef({ onOpen, onFail });
  useEffect(() => { cb.current = { onOpen, onFail }; });

  useEffect(() => {
    let dead = false;
    setTouch(matchMedia("(pointer: coarse)").matches);
    (async () => {
      const [{ createRoom }, { webglReady }] = await Promise.all([import("@/components/three/room"), import("@/components/three/stage")]);
      await document.fonts?.load?.('40px "Yeseva One"').catch(() => undefined);
      if (dead || !host.current) return;
      if (!webglReady()) return cb.current.onFail?.();
      try {
        room.current = createRoom(host.current, { labels: tags.current, lines: lines.current, preview, onShape: () => { setReady(false); setNear(null); setView("lihat"); setShape((n) => n + 1); }, onOpen: (k) => cb.current.onOpen(k), onNear: setNear, onFail: () => cb.current.onFail?.(), onReady: () => setReady(true) });
      } catch (e) {
        console.error(e);
        cb.current.onFail?.();
      }
    })().catch(() => cb.current.onFail?.());
    return () => {
      dead = true;
      room.current?.dispose();
      room.current = null;
    };
  }, [preview, shape]);
  useEffect(() => { if (ready) room.current?.setFocus(focus, inset); }, [focus, inset, ready]);
  useEffect(() => { if (ready) room.current?.setView(view); }, [view, ready]);
  useEffect(() => { if (ready) room.current?.setNight(night); }, [night, ready]);

  const tool = "grid size-12 place-items-center rounded-xl text-ink hover:bg-bleu-50 hover:text-bleu";
  return (
    <div className={cx("isolate overflow-hidden", className)} style={{ background: night ? "linear-gradient(#141d44, #33447f)" : "linear-gradient(#a9cbff, #e6f0ff 60%, #fdf3df)", transition: "background .6s" }}>
      <div ref={host} className="absolute inset-0" />
      {!ready && (
        <div className="absolute inset-0 grid place-items-center">
          <div className="grid justify-items-center gap-3 text-center"><Mark size={72} className="animate-denyut" /><p className="font-semibold text-mute">Menata meja dan menyalakan oven</p></div>
        </div>
      )}
      <div className={cx("pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-300", ready && !focus ? "opacity-100" : "opacity-0")}>
        <svg className="absolute inset-0 size-full" aria-hidden="true">{STATIONS.map((s) => <line key={s.key} ref={(el) => { if (el) lines.current.set(s.key, el); else lines.current.delete(s.key); }} stroke={s.ink} strokeWidth="2.5" strokeLinecap="round" opacity="0" />)}</svg>
        {STATIONS.map((s) => {
          const n = counts[s.key] ?? 0;
          const off = locked?.(s.key);
          return (
            <button key={s.key} type="button" ref={(el) => { if (el) tags.current.set(s.key, el); else tags.current.delete(s.key); }} onClick={() => onOpen(s.key)} tabIndex={focus ? -1 : 0}
              className="group absolute top-0 left-0 flex items-stretch overflow-hidden rounded-[10px] bg-white text-left opacity-0 shadow-[0_6px_18px_-6px_rgb(27_37_80/0.45)] transition-opacity duration-150">
              <span className="w-1.5 shrink-0" style={{ background: s.ink }} />
              <span className={cx("px-2.5 py-1.5 leading-tight", off && "opacity-55")}>
                <span className="judul block text-[1.02rem] whitespace-nowrap" style={{ color: s.ink }}>{s.name}</span>
                <span className="hidden text-[0.96rem] whitespace-nowrap text-mute lg:group-hover:block">{s.sub}</span>
              </span>
              {n > 0 && <span className="angka grid min-w-8 place-items-center bg-beurre px-2 font-bold">{n}</span>}
            </button>
          );
        })}
      </div>

      {ready && !preview && !focus && (
        <>
          <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-2xl bg-white p-1.5 shadow-lapis pendek:top-1/2 pendek:right-3 pendek:bottom-auto pendek:left-auto pendek:translate-x-0 pendek:-translate-y-1/2 pendek:flex-col">
            {([["lihat", "Lihat semua", Maximize], ["jalan", "Jalan", Footprints]] as const).map(([k, label, Icon]) => (
              <button key={k} type="button" aria-pressed={view === k} aria-label={label} title={label} onClick={() => { setView(k); if (k === "lihat") room.current?.home(); }} className={cx("flex min-h-12 items-center gap-2 rounded-xl px-3 font-semibold whitespace-nowrap min-[24rem]:px-4 pendek:px-3.5", view === k ? "bg-bleu text-white" : "text-ink hover:bg-bleu-50")}><Icon size={20} className="max-[23.9rem]:hidden pendek:!block" /><span className="pendek:hidden">{label}</span></button>
            ))}
            <span className="mx-0.5 h-8 w-px bg-line pendek:hidden" />
            <button type="button" aria-label={night ? "Ganti ke siang" : "Ganti ke malam"} title={night ? "Siang" : "Malam"} onClick={() => setNight(!night)} className={tool}>{night ? <Sun size={21} /> : <Moon size={21} />}</button>
            {view === "lihat" && (<span className="hidden sm:flex pendek:hidden"><button type="button" aria-label="Perkecil" onClick={() => room.current?.zoom(1.3)} className={tool}><Minus size={21} /></button><button type="button" aria-label="Perbesar" onClick={() => room.current?.zoom(0.75)} className={tool}><Plus size={21} /></button></span>)}
          </div>
          {view === "jalan" && (
            <>
              {touch && <Joystick onMove={(x, y) => room.current?.setStick(x, y)} />}
              {near ? (
                <button type="button" onClick={() => onOpen(near)} className="absolute right-4 bottom-24 z-10 flex animate-naik pendek:!bottom-4 items-center gap-3 rounded-2xl bg-white p-2 pr-5 text-left shadow-lapis sm:right-auto sm:bottom-24 sm:left-1/2 sm:-translate-x-1/2">
                  <span className="grid size-12 place-items-center rounded-xl font-bold text-white" style={{ background: station(near).ink }}>{touch ? "Buka" : "E"}</span>
                  <span><span className="judul block text-xl leading-tight">{station(near).name}</span><span className="block leading-tight text-mute">{station(near).sub}</span></span>
                </button>
              ) : touch ? (
                <p className="absolute top-3 left-1/2 z-10 w-max max-w-[92%] -translate-x-1/2 rounded-xl bg-white/95 px-4 py-2 text-center font-medium">Tuas untuk berjalan, geser layar untuk menoleh</p>
              ) : (
                <p className="absolute bottom-24 left-1/2 z-10 -translate-x-1/2 rounded-xl pendek:bottom-4 bg-white/95 px-4 py-2 font-medium whitespace-nowrap"><b className="font-semibold">W A S D</b> untuk berjalan, seret mouse untuk menoleh</p>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

function Joystick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const [k, setK] = useState({ x: 0, y: 0 });
  const box = useRef<HTMLDivElement>(null);
  const move = useCallback((e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    setK({ x, y });
    onMove(x, -y);
  }, [onMove]);
  const end = () => { setK({ x: 0, y: 0 }); onMove(0, 0); };
  return (
    <div ref={box} role="application" aria-label="Tuas gerak" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={(e) => e.buttons && move(e)} onPointerUp={end} onPointerCancel={end}
      className="absolute bottom-24 left-4 z-10 size-32 touch-none rounded-full border-[3px] border-white bg-bleu/20 sm:bottom-6 sm:left-6">
      <span className="absolute top-1/2 left-1/2 size-14 rounded-full border-[3px] border-white bg-beurre shadow-lg" style={{ transform: `translate(calc(-50% + ${k.x * 38}px), calc(-50% + ${k.y * 38}px))` }} />
    </div>
  );
}
