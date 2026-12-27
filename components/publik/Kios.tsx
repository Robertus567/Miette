"use client";
import { useEffect, useRef, useState } from "react";
import type { ArtKey } from "@/lib/core/art";
import { artSrc } from "@/lib/core/art";
import { cx, rupiah } from "@/lib/core/format";
import type { CostResult } from "@/lib/core/pricing";
import type { Kios as Api } from "@/components/three/kios";
import { PriceBar } from "@/components/PriceParts";
import { Mark } from "@/components/brand";
import { Img } from "@/components/ui";
import { Simulasi } from "./Peraga";
import { Try } from "./Try";

export type Choice = { key: string; name: string; art: string; price: number; cost: CostResult };
export function Kios({ items, children }: { items: Choice[]; children: React.ReactNode }) {
  const host = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null);
  const [i, setI] = useState(0), [state, setState] = useState<"muat" | "siap" | "gagal">("muat");
  const now = items[i];
  useEffect(() => {
    let dead = false;
    (async () => {
      const [{ createKios }, { webglReady }] = await Promise.all([import("@/components/three/kios"), import("@/components/three/stage")]);
      await document.fonts?.load?.('40px "Yeseva One"').catch(() => undefined);
      if (dead || !host.current) return;
      if (!webglReady()) return setState("gagal");
      api.current = createKios(host.current, { keys: items.map((x) => x.art as ArtKey), first: 0, onPick: setI, onReady: () => setState("siap"), onFail: () => setState("gagal") });
    })().catch(() => setState("gagal"));
    return () => { dead = true; api.current?.dispose(); api.current = null; };
  }, [items]);
  return (
    <section className="overflow-hidden bg-beurre">
      <div className="wadah grid items-center gap-x-8 pt-10 lg:grid-cols-[0.95fr_1.05fr] lg:pt-2">
        <div className="relative z-10 lg:py-14">{children}</div>
        <div className="relative -mx-4 h-[26rem] sm:h-[34rem] lg:mx-0 lg:h-[min(41rem,calc(100dvh-8rem))]">
          <div ref={host} role="img" aria-label="Kios bakery tiga dimensi. Lima roti di meja bisa dipilih." className={cx("absolute inset-0 transition-opacity duration-500", state === "siap" ? "opacity-100" : "opacity-0")} />
          {state === "muat" && <div className="absolute inset-0 grid place-items-center"><Mark size={84} className="animate-denyut" /></div>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {state === "gagal" && <img src={artSrc(now.art)} alt={now.name} className="absolute inset-0 m-auto h-4/5 object-contain" />}
        </div>
      </div>
      <div className="wadah pb-12 lg:pb-16">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 rounded-[26px] bg-white p-5 sm:p-7 lg:grid-cols-[21rem_minmax(0,1fr)] lg:gap-10">
          <div className="flex flex-col">
            <h2 className="judul judul-3">Dari harga jual roti, berapa untungmu?</h2>
            <p className="mt-2 text-mute">Pilih satu roti untuk melihat pembagian harganya.</p>
            <div className="mt-4 flex gap-2" role="group" aria-label="Pilih roti">{items.map((x, n) => <button key={x.key} type="button" aria-label={x.name} aria-pressed={n === i} onClick={() => { setI(n); api.current?.select(n); }} className="grid aspect-square min-w-0 flex-1 place-items-center rounded-2xl bg-bleu-50 p-1 transition-colors hover:bg-bleu-100 aria-pressed:bg-beurre"><Img src={artSrc(x.art)} size={64} eager className="size-full object-contain" /></button>)}</div>
          </div>
          <div aria-live="polite"><p className="mb-3 flex flex-wrap items-baseline justify-between gap-x-5"><span className="judul text-[1.5rem]">{now.name}</span><span className="angka text-lg">dijual <b className="font-semibold">{rupiah(now.price)}</b></span></p><PriceBar cost={now.cost} price={now.price} /></div>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5 lg:col-span-2"><Simulasi className="min-w-0 flex-1 basis-72">Ini contoh fitur Harga Jual. Di tokomu, angkanya dihitung dari resep dan biayamu sendiri.</Simulasi><Try to="/dapur/harga" look="lembut" size="md">Coba fitur Harga Jual</Try></div>
        </div>
      </div>
    </section>
  );
}
