"use client";
import { Copy, ExternalLink, Monitor, Pencil, Smartphone, Tablet } from "lucide-react";
import { useState } from "react";
import type { SiteDoc } from "@/lib/core/site";
import type { StoreData } from "@/lib/server/store";
import { publishSite, unpublishSite } from "@/lib/actions/shop";
import { Scaled } from "@/components/site/Scaled";
import { Site } from "@/components/site/Site";
import { Badge, Button, Confirm, LinkButton, Segment, toast, useAct, useMounted } from "@/components/ui";
import { Kop, Section } from "./Kop";

const DEV = { hp: 390, tablet: 820, pc: 1280 };
export function Website({ draft, data, slug, published, changed }: { draft: SiteDoc; data: StoreData; slug: string; published: boolean; changed: boolean }) {
  const { busy, go } = useAct();
  const mounted = useMounted();
  const [dev, setDev] = useState<keyof typeof DEV>("pc");
  const [page, setPage] = useState(draft.pages[0].id);
  const [off, setOff] = useState(false);
  const url = `${mounted ? location.origin : ""}/toko/${slug}`;
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast("Alamat website disalin"); } catch { toast("Browser ini tidak mengizinkan salin otomatis", "salah"); } };
  return (
    <>
      <Kop k="enseigne" note="Pesanan dari website langsung masuk ke Pesanan"><LinkButton href="/editor"><Pencil size={19} />Ubah website</LinkButton></Kop>
      <div className="kartu flex flex-wrap items-center gap-x-5 gap-y-3 p-5">
        <div className="min-w-56 flex-1"><div className="mb-1 flex flex-wrap gap-1.5"><Badge tone={published ? "hijau" : "abu"}>{published ? "Terbit" : "Belum terbit"}</Badge>{published && changed && <Badge tone="kuning">Ada perubahan yang belum terbit</Badge>}</div><p className="font-semibold break-all" suppressHydrationWarning>{url.replace(/^https?:\/\//, "")}</p></div>
        <div className="flex flex-wrap gap-2">
          {published && <><Button look="garis" onClick={copy}><Copy size={18} />Salin alamat</Button><a href={`/toko/${slug}`} target="_blank" rel="noopener" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-bleu-50 px-5 font-semibold text-bleu-600 hover:bg-bleu-100">Buka<ExternalLink size={18} /></a></>}
          {(!published || changed) && <Button busy={busy} onClick={() => go(() => publishSite(draft, slug))}>{published ? "Terbitkan perubahan" : "Terbitkan"}</Button>}
        </div>
      </div>
      <Section className="mt-7" title="Tampilan sekarang" right={<Segment label="Ukuran layar" tone="#1e6fa8" value={dev} onChange={setDev} options={[{ value: "hp", label: <span className="flex items-center gap-1.5"><Smartphone size={18} />HP</span> }, { value: "tablet", label: <span className="flex items-center gap-1.5"><Tablet size={18} />Tablet</span> }, { value: "pc", label: <span className="flex items-center gap-1.5"><Monitor size={18} />Komputer</span> }]} />}>
        {draft.pages.length > 1 && <div className="gulir-x mb-3 flex gap-1.5">{draft.pages.map((p) => <button key={p.id} type="button" aria-pressed={p.id === page} onClick={() => setPage(p.id)} className="min-h-10 shrink-0 rounded-[10px] bg-white px-4 font-semibold aria-pressed:bg-ink aria-pressed:text-white">{p.title}</button>)}</div>}
        <div className="gulir max-h-[72vh] overflow-y-auto rounded-[22px] border border-line bg-[#e3eefb] p-3 @2xl:p-5" tabIndex={0} aria-label="Pratinjau website"><Scaled width={DEV[dev]}><div inert className="overflow-hidden rounded-2xl"><Site doc={draft} data={data} pageId={page} /></div></Scaled></div>
      </Section>
      {published && <div className="mt-6"><Button look="garis" onClick={() => setOff(true)}>Tutup website sementara</Button></div>}
      <Confirm open={off} onClose={() => setOff(false)} busy={busy} yes="Tutup website" title="Tutup website toko?" onYes={() => go(() => unpublishSite(), () => setOff(false))}>Pembeli tidak bisa membuka halaman atau memesan sampai kamu menerbitkannya lagi. Pesanan yang sudah masuk tetap ada.</Confirm>
    </>
  );
}
