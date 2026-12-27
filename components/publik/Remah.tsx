"use client";
import { useEffect, useRef, useState } from "react";
import { cx, num, rupiah } from "@/lib/core/format";
import type { Remah as Api } from "@/components/three/remah";
import { Mark } from "@/components/brand";
import { Button } from "@/components/ui";
import { Geser, Simulasi } from "./Peraga";

/** Dua burung mematuk remah, dan angka di sebelahnya menghitung arti remah itu dalam sebulan. */
export function Remah() {
  const host = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const [state, setState] = useState<"muat" | "siap" | "gagal">("muat"), [eaten, setEaten] = useState(0);
  const [gram, setGram] = useState(40), [batch, setBatch] = useState(6), [cost, setCost] = useState(45000);
  useEffect(() => {
    let dead = false;
    (async () => {
      const [{ createRemah }, { webglReady }] = await Promise.all([import("@/components/three/remah"), import("@/components/three/stage")]);
      if (dead || !host.current) return;
      if (!webglReady()) return setState("gagal");
      api.current = createRemah(host.current, { onEat: setEaten, onReady: () => setState("siap"), onFail: () => setState("gagal") });
    })().catch(() => setState("gagal"));
    return () => { dead = true; api.current?.dispose(); api.current = null; };
  }, []);
  const month = (gram / 1000) * batch * 26 * cost;
  return (
    <div className="grid overflow-hidden rounded-[28px] bg-white lg:grid-cols-[1.25fr_1fr]">
      <div className="relative h-[24rem] bg-[#cfe0fb] sm:h-[32rem] lg:h-auto lg:min-h-[36rem]">
        <div ref={host} role="img" aria-label="Dua burung gereja memakan remah di meja roti. Ketuk meja untuk menjatuhkan remah." className={cx("absolute inset-0 transition-opacity duration-500", state === "siap" ? "opacity-100" : "opacity-0")} />
        {state !== "siap" && <div className="absolute inset-0 grid place-items-center">{state === "muat" ? <Mark size={84} className="animate-denyut" /> : /* eslint-disable-next-line @next/next/no-img-element */ <img src="/orang/miette.webp" alt="Miette, burung gereja" className="h-64 object-contain" />}</div>}
        {state === "siap" && <div className="pointer-events-none absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-2"><p className="angka rounded-xl bg-white px-4 py-2.5 font-semibold" aria-live="off">{eaten ? `${eaten} remah dimakan` : "Ketuk meja untuk menjatuhkan remah"}</p><Button className="pointer-events-auto" onClick={() => api.current?.drop()}>Jatuhkan remah</Button></div>}
      </div>
      <div className="grid content-center gap-6 p-6 sm:p-9">
        <h2 className="judul judul-3">Berapa rugi dari adonan yang tercecer?</h2>
        <Simulasi>Angka awal ini contoh. Geser sesuai dapurmu.</Simulasi>
        <div className="grid gap-5"><Geser label="Tercecer tiap sekali mengaduk" value={gram} min={5} max={250} step={5} onChange={setGram} show={`${gram} g`} /><Geser label="Berapa kali mengaduk sehari" value={batch} min={1} max={30} onChange={setBatch} show={`${batch} kali`} /><Geser label="Modal bahan 1 kg adonan" value={cost} min={10000} max={120000} step={1000} onChange={setCost} show={rupiah(cost)} /></div>
        <div className="border-t-[3px] border-beurre-400 pt-4" aria-live="polite"><p className="text-mute">Rugi dalam sebulan, 26 hari kerja</p><p className="judul angka text-[clamp(2.2rem,1.6rem+2.4vw,3.2rem)] text-framboise">{rupiah(month)}</p><p className="angka mt-2 font-semibold">{gram} g × {batch} adukan × 26 hari = {num(Math.round((gram * batch * 26) / 100) / 10)} kg</p><p className="mt-1 text-mute">Lalu dikali {rupiah(cost)} per kg. Di fitur Harga Jual, adonan yang tercecer ikut dihitung ke modal tiap roti.</p></div>
      </div>
    </div>
  );
}
