"use client";
import { EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { imageSrc } from "@/lib/core/art";
import { qtyUnit, rupiah } from "@/lib/core/format";
import { discounted, freshness, type Fresh } from "@/lib/core/freshness";
import { verdict } from "@/lib/core/pricing";
import { ago, duration, when, whenIn } from "@/lib/core/time";
import type { Lot, Product } from "@/lib/server/queries";
import { archiveProduct, saveProduct } from "@/lib/actions/kitchen";
import { PhotoPick } from "@/components/PhotoPick";
import { Area, Badge, Button, Confirm, Dialog, Empty, Field, IconButton, Img, Input, NumberInput, Segment, Select, Switch, useAct, useNow, type Tone, toast } from "@/components/ui";
import { useMe } from "./ctx";
import { Kop } from "./Kop";

export const FRESH: Record<Fresh, { label: string; tone: Tone; bar: string }> = {
  hangat: { label: "Masih hangat", tone: "bara", bar: "#dd4f27" }, segar: { label: "Segar", tone: "hijau", bar: "#5e9b4e" }, segera: { label: "Segera jual", tone: "kuning", bar: "#e0a21a" }, lewat: { label: "Lewat batas segar", tone: "merah", bar: "#c22852" },
};
type Ing = { id: string; name: string; unit: string };

export function Vitrine({ now0, lots, products, ings, hpp }: { now0: number; lots: Lot[]; products: Product[]; ings: Ing[]; hpp: Record<string, number> }) {
  const me = useMe();
  const edit = me.can("vitrine.kelola");
  const now = useNow(30_000, now0) || now0;
  const [tab, setTab] = useState<"etalase" | "produk">("etalase");
  const [form, setForm] = useState<Product | "baru" | null>(null);
  const total = lots.reduce((a, l) => a + l.qty, 0);
  const groups = (["lewat", "segera", "hangat", "segar"] as Fresh[]).map((g) => ({ g, list: lots.filter((l) => freshness(l.baked_at, l.best_until, now).state === g) })).filter((x) => x.list.length);
  return (
    <>
      <Kop k="vitrine" note={`${total} roti di etalase, ${products.length} jenis di daftar`}>{edit && <Button onClick={() => setForm("baru")}><Plus size={20} />Produk baru</Button>}</Kop>
      <Segment label="Bagian Vitrine" tone="#a0541a" value={tab} onChange={setTab} options={[{ value: "etalase", label: "Etalase", count: total }, { value: "produk", label: "Produk dan resep", count: products.length }]} />
      {tab === "etalase" ? (
        <div className="mt-5 grid gap-7">
          {groups.map(({ g, list }) => (
            <section key={g}>
              <h2 className="mb-3 flex items-center gap-2.5"><span className="size-4 rounded-[5px]" style={{ background: FRESH[g].bar }} /><span className="judul judul-3">{FRESH[g].label}</span></h2>
              <div className="grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
                {list.map((l) => {
                  const f = freshness(l.baked_at, l.best_until, now);
                  return (
                    <article key={l.id} className="kartu p-4">
                      <div className="flex gap-3.5">
                        <Img src={l.image} size={96} className="size-24 shrink-0 rounded-2xl bg-croute-50 object-contain" />
                        <div className="min-w-0 flex-1 leading-snug"><p className="font-semibold">{l.name}</p><p className="judul angka text-3xl">{l.qty}<span className="font-sans text-base text-mute"> dari {l.made_qty}</span></p><p className="angka">{l.discount_pct ? <><b className="font-semibold text-framboise-600">{rupiah(discounted(l.price, l.discount_pct))}</b> <s className="text-mute">{rupiah(l.price)}</s></> : rupiah(l.price)}</p></div>
                      </div>
                      <div className="mt-3 h-2.5 overflow-hidden rounded-md bg-line"><div className="h-full rounded-md" style={{ width: `${Math.max(2, f.ratio * 100)}%`, background: FRESH[g].bar }} suppressHydrationWarning /></div>
                      <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-mute" suppressHydrationWarning><span>Diangkat {ago(l.baked_at, now)}</span><span>{f.hoursLeft > 0 ? `Segar ${duration(f.hoursLeft * 60)} lagi` : `Batasnya ${whenIn(l.best_until, now)}`}</span></p>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
          {!lots.length && <Empty img="/stasiun/vitrine.webp" title="Etalase masih kosong" action={me.can("fournee.lihat") && <Link href="/dapur/fournee" className="font-semibold text-bleu underline underline-offset-4">Buka jadwal oven</Link>}>Roti muncul di sini begitu kamu menekan Angkat dari oven di Fournée.</Empty>}
          {lots.length > 0 && me.can("sisa.kelola") && groups.some((x) => x.g === "segera" || x.g === "lewat") && <p className="rounded-2xl bg-beurre-50 px-5 py-4">Ada roti yang perlu ditangani hari ini. <Link href="/dapur/derniere-miette" className="font-semibold text-bleu underline underline-offset-4">Atur di Dernière Miette</Link></p>}
        </div>
      ) : (
        <div className="mt-5 grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
          {products.map((p) => {
            const v = hpp[p.id] !== undefined ? verdict(p.price, hpp[p.id]) : null;
            return (
              <article key={p.id} className="kartu flex flex-col overflow-hidden">
                <div className="relative grid h-44 place-items-center bg-croute-50"><Img src={p.image_id ? `/api/gambar/${p.image_id}` : imageSrc(`art:${p.art}`)} alt="" className={p.image_id ? "size-full object-cover" : "h-40 w-auto object-contain"} />{!p.visible && <Badge tone="abu" className="absolute top-3 left-3"><EyeOff size={15} />Tidak di website</Badge>}</div>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2"><h3 className="text-lg leading-snug font-semibold">{p.name}</h3>{edit && <IconButton label={`Ubah ${p.name}`} onClick={() => setForm(p)} className="-mt-2 -mr-2"><Pencil size={19} /></IconButton>}</div>
                  <p className="text-mute">{p.category}, {p.stock ? `${p.stock} di etalase` : "etalase kosong"}</p>
                  <p className="judul angka mt-2 text-2xl">{rupiah(p.price)}</p>
                  <div className="mt-auto flex flex-wrap gap-1.5 pt-3">{v && (p.recipe.length ? <Badge tone={v.state === "sehat" ? "hijau" : v.state === "tipis" ? "kuning" : "merah"}>{v.state === "rugi" ? `Rugi ${rupiah(-v.profit)}` : `Untung ${rupiah(v.profit)}`}</Badge> : <Badge tone="kuning">Resep belum diisi</Badge>)}{p.lead_hours > 0 && <Badge tone="abu">Pesan {duration(p.lead_hours * 60)} sebelumnya</Badge>}</div>
                </div>
              </article>
            );
          })}
          {!products.length && <div className="@xl:col-span-2 @4xl:col-span-3"><Empty img="/roti/croissant.webp" title="Belum ada produk" action={edit && <Button onClick={() => setForm("baru")}>Tambah produk pertama</Button>}>Isi nama, resep, dan waktu produksinya. Dari situ Miette bisa menghitung modal dan jadwal oven.</Empty></div>}
        </div>
      )}
      {form && <ProductForm key={form === "baru" ? "baru" : form.id} p={form === "baru" ? null : form} ings={ings} cats={[...new Set(products.map((x) => x.category))]} onClose={() => setForm(null)} />}
    </>
  );
}

function ProductForm({ p, ings, cats, onClose }: { p: Product | null; ings: Ing[]; cats: string[]; onClose: () => void }) {
  const { busy, go } = useAct();
  const [tab, setTab] = useState<"jual" | "resep" | "waktu">("jual");
  const [gone, setGone] = useState(false);
  const [f, setF] = useState({
    name: p?.name ?? "", category: p?.category ?? cats[0] ?? "Roti", description: p?.description ?? "", price: p?.price ?? 0, visible: p?.visible ?? true, photo: p?.image_id ? `/api/gambar/${p.image_id}` : `art:${p?.art ?? "croissant"}`,
    yieldPcs: p?.yield_pcs ?? 12, pcsPerTray: p?.pcs_per_tray ?? 12, prepMin: p?.prep_min ?? 30, proofMin: p?.proof_min ?? 60, bakeMin: p?.bake_min ?? 20, coolMin: p?.cool_min ?? 15, bakeTemp: p?.bake_temp ?? 180, laborMin: p?.labor_min ?? 45, packagingCost: p?.packaging_cost ?? 500, shelfHours: p?.shelf_hours ?? 24, leadHours: p?.lead_hours ?? 0,
  });
  const [recipe, setRecipe] = useState(p?.recipe ?? []);
  const set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x }));
  const n = (k: "yieldPcs" | "pcsPerTray" | "prepMin" | "proofMin" | "bakeMin" | "coolMin" | "bakeTemp" | "laborMin" | "shelfHours" | "leadHours", label: string, unit: string, hint?: string, max = 1440) => <Field label={label} hint={hint}><NumberInput value={f[k]} max={max} unit={unit} onChange={(v) => set({ [k]: Math.round(v) })} /></Field>;
  const kosong = recipe.find((r) => !(r.qty > 0));
  const save = () => {
    // Bahan tanpa takaran tidak boleh hilang diam-diam dari resep.
    if (kosong) { setTab("resep"); toast(`Takaran ${ings.find((x) => x.id === kosong.ingredientId)?.name ?? "bahan"} belum diisi`, "salah", { sub: "Isi takarannya, atau lepas bahan itu dari resep." }); return; }
    go(() => saveProduct({ ...f, id: p?.id, art: f.photo.startsWith("art:") ? f.photo.slice(4) : (p?.art ?? "croissant"), imageId: f.photo.startsWith("/api/gambar/") ? f.photo.slice(12) : null, recipe }), onClose);
  };
  const free = ings.filter((i) => !recipe.some((r) => r.ingredientId === i.id));
  return (
    <Dialog open wide onClose={onClose} tone="#a0541a" title={p ? p.name : "Produk baru"} sub="Data ini dipakai website, jadwal oven, stok bahan, dan harga sekaligus."
      foot={<>{p && <Button look="bahaya" className="mr-auto" onClick={() => setGone(true)}><Trash2 size={18} />Hapus</Button>}<Button busy={busy} disabled={f.name.trim().length < 2} onClick={save}>Simpan produk</Button></>}>
      <Segment full label="Bagian produk" tone="#a0541a" value={tab} onChange={setTab} options={[{ value: "jual", label: "Penjualan" }, { value: "resep", label: "Resep", count: recipe.length }, { value: "waktu", label: "Waktu" }]} />
      <div className="mt-4">
        {tab === "jual" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama produk"><Input value={f.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="Kategori"><Input list="kategori" value={f.category} maxLength={40} onChange={(e) => set({ category: e.target.value })} /><datalist id="kategori">{cats.map((c) => <option key={c} value={c} />)}</datalist></Field>
            <Field label="Harga jual"><NumberInput prefix="Rp" value={f.price} max={100_000_000} onChange={(price) => set({ price })} /></Field>
            {n("leadHours", "Harus dipesan sebelumnya", "jam", "0 berarti boleh dipesan kapan saja selama oven sanggup.", 720)}
            <Field label="Keterangan" className="sm:col-span-2"><Area value={f.description} maxLength={300} onChange={(e) => set({ description: e.target.value })} placeholder="Rasa, bahan utama, dan alergen" /></Field>
            <div className="sm:col-span-2"><Switch on={f.visible} onChange={(visible) => set({ visible })} label="Tampilkan di website toko" /></div>
            <div className="sm:col-span-2"><p className="mb-2 font-semibold">Gambar</p><PhotoPick value={f.photo} onChange={(photo) => set({ photo })} /></div>
          </div>
        )}
        {tab === "resep" && (
          <div>
            <div className="grid gap-4 sm:grid-cols-2">{n("yieldPcs", "Satu resep menjadi", "buah", "Takaran di bawah adalah untuk jumlah ini.", 1000)}<Field label="Kemasan per buah"><NumberInput prefix="Rp" value={f.packagingCost} max={1_000_000} onChange={(packagingCost) => set({ packagingCost })} /></Field></div>
            <ul className="mt-5 grid gap-2">
              {recipe.map((r, i) => { const ing = ings.find((x) => x.id === r.ingredientId); return (
                <li key={r.ingredientId} className="flex items-center gap-2 rounded-2xl border border-line p-2 pl-4"><span className="min-w-0 flex-1 font-medium">{ing?.name ?? "Bahan"}</span><NumberInput aria-label={`Takaran ${ing?.name}`} className="!w-36" value={r.qty} step={0.1} max={1_000_000} unit={ing?.unit} onChange={(qty) => setRecipe(recipe.map((x, k) => (k === i ? { ...x, qty } : x)))} /><IconButton label={`Lepas ${ing?.name}`} onClick={() => setRecipe(recipe.filter((_, k) => k !== i))}><Trash2 size={18} /></IconButton></li>); })}
            </ul>
            {!recipe.length && <p className="rounded-2xl border-2 border-dashed border-line-deep px-5 py-7 text-center text-mute">Belum ada bahan. Tanpa resep, stok tidak berkurang dan modal tidak bisa dihitung.</p>}
            {ings.length ? free.length > 0 && <Field label="Tambah bahan" className="mt-4"><Select value="" onChange={(e) => e.target.value && setRecipe([...recipe, { ingredientId: e.target.value, qty: 0 }])}><option value="">Pilih dari Garde-Manger</option>{free.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}</Select></Field> : <p className="mt-4 text-mute">Rak bahan masih kosong. Catat bahannya di Garde-Manger lebih dulu.</p>}
            {recipe.length > 0 && <p className="mt-4 text-mute">Total {qtyUnit(recipe.reduce((a, r) => { const u = ings.find((x) => x.id === r.ingredientId)?.unit; return a + (u === "g" || u === "ml" ? r.qty : 0); }, 0), "g")} adonan, sekitar {Math.round(recipe.reduce((a, r) => { const u = ings.find((x) => x.id === r.ingredientId)?.unit; return a + (u === "g" || u === "ml" ? r.qty : 0); }, 0) / Math.max(1, f.yieldPcs))} g per buah, belum termasuk bahan yang dihitung per butir.</p>}
          </div>
        )}
        {tab === "waktu" && (
          <div className="grid gap-4 sm:grid-cols-2">
            {n("prepMin", "Mengaduk dan membentuk", "menit", undefined, 600)}{n("proofMin", "Istirahat adonan", "menit")}{n("bakeMin", "Memanggang", "menit", undefined, 300)}{n("bakeTemp", "Suhu oven", "°C", undefined, 350)}{n("coolMin", "Mendinginkan", "menit", undefined, 600)}{n("pcsPerTray", "Isi satu loyang", "buah", undefined, 500)}{n("laborMin", "Kerja tangan per resep", "menit", "Dipakai untuk menghitung upah di Juste Prix.")}{n("shelfHours", "Batas segar", "jam", "Setelah ini roti tidak bisa dijual.", 2000)}
          </div>
        )}
      </div>
      {p && <Confirm open={gone} onClose={() => setGone(false)} busy={busy} yes="Hapus produk" title={`Hapus ${p.name}?`} onYes={() => go(() => archiveProduct(p.id), () => { setGone(false); onClose(); })}>Produk hilang dari daftar dan website. Riwayat penjualannya tetap tersimpan.</Confirm>}
    </Dialog>
  );
}
