"use client";
import { Calculator, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { imageSrc } from "@/lib/core/art";
import { num, qtyUnit, rupiah } from "@/lib/core/format";
import { freshness, sellGapHours, type Fresh } from "@/lib/core/freshness";
import { verdict } from "@/lib/core/pricing";
import { HOUR, MIN, clock, duration, ms, whenIn } from "@/lib/core/time";
import type { Lot, Product } from "@/lib/server/queries";
import { archiveProduct, saveProduct } from "@/lib/actions/kitchen";
import { PhotoPick } from "@/components/PhotoPick";
import { Area, Badge, Button, Confirm, Dialog, Empty, Field, IconButton, Img, Input, NumberInput, Segment, Select, Switch, useAct, useNow, type Tone, toast } from "@/components/ui";
import { useMe } from "./ctx";
import { Kop } from "./Kop";

export const FRESH: Record<Fresh, { label: string; tone: Tone; bar: string }> = {
  hangat: { label: "Baru matang", tone: "hijau", bar: "#3f8a35" }, segar: { label: "Segar", tone: "hijau", bar: "#5e9b4e" }, hemat: { label: "Harga hemat", tone: "kuning", bar: "#e0a21a" }, simpan: { label: "Berhenti dijual", tone: "cokelat", bar: "#c4762f" }, lewat: { label: "Lewat batas segar", tone: "merah", bar: "#c22852" },
};
export const lotState = (l: Lot, now: number) => { const f = freshness({ baked: ms(l.baked_at), best: ms(l.best_until), sell: ms(l.sell_until) }, now); return { ...f, state: l.discount_pct && f.sellLeft > 0 ? ("hemat" as const) : f.state === "hemat" ? ("segar" as const) : f.state }; };
export const LotPrice = ({ l }: { l: Lot }) => (l.discount_pct ? <><b className="font-semibold text-framboise-600">{rupiah(l.now)}</b> <s className="text-mute">{rupiah(l.price)}</s></> : <>{rupiah(l.price)}</>);
type Ing = { id: string; name: string; unit: string };

export function Etalase({ now0, lots, products, ings, hpp, fresh }: { now0: number; lots: Lot[]; products: Product[]; ings: Ing[]; hpp: Record<string, number>; fresh: string | null }) {
  const me = useMe();
  const router = useRouter();
  const edit = me.can("vitrine.kelola");
  const now = useNow(30_000, now0) || now0;
  const [tab, setTab] = useState<"etalase" | "menu">(fresh ? "menu" : "etalase");
  const [form, setForm] = useState<Product | "baru" | null>(fresh && edit ? "baru" : null);
  const sell = lots.filter((l) => ms(l.sell_until) > now), stopped = lots.filter((l) => ms(l.sell_until) <= now);
  const total = sell.reduce((a, l) => a + l.qty, 0);
  return (
    <>
      <Kop k="vitrine" note={`${total} roti siap dijual, ${products.length} menu`}>{edit && <Button onClick={() => { setTab("menu"); setForm("baru"); }}><Plus size={20} />Menu baru</Button>}</Kop>
      <Segment label="Bagian Etalase & Menu" tone="#a0541a" value={tab} onChange={setTab} options={[{ value: "etalase", label: "Etalase", count: total }, { value: "menu", label: "Daftar menu", count: products.length }]} />
      {tab === "etalase" ? (
        <div className="mt-5 grid gap-4">
          {stopped.length > 0 && <p className="rounded-2xl bg-croute-50 px-5 py-4 leading-snug">{stopped.map((l) => `${l.qty} ${l.name}`).join(", ")} sudah berhenti dijual. {me.can("sisa.kelola") ? <Link href="/dapur/roti-sisa" className="font-semibold text-bleu underline underline-offset-4">Tentukan di Roti Sisa</Link> : "Beri tahu yang mengurus Roti Sisa."}</p>}
          <div className="grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
            {sell.map((l) => {
              const f = lotState(l, now);
              return (
                <article key={l.id} className="kartu p-4">
                  <div className="flex gap-3.5">
                    <Img src={l.image} size={96} className="size-24 shrink-0 rounded-2xl bg-croute-50 object-contain" />
                    <div className="min-w-0 flex-1 leading-snug"><p className="font-semibold">{l.name}</p><p className="judul angka text-3xl">{l.qty}<span className="font-sans text-base text-mute"> buah</span></p><p className="angka"><LotPrice l={l} /></p></div>
                  </div>
                  <div className="mt-3 h-2.5 overflow-hidden rounded-md bg-line"><div className="h-full rounded-md" style={{ width: `${Math.max(2, f.ratio * 100)}%`, background: FRESH[f.state].bar }} suppressHydrationWarning /></div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5" suppressHydrationWarning><span className="text-mute">Dijual sampai {whenIn(l.sell_until, now)}</span><Badge tone={FRESH[f.state].tone}>{FRESH[f.state].label}</Badge></div>
                  {l.reserved > 0 && <p className="mt-1.5 text-mute">{l.reserved} sudah disisihkan untuk pesanan</p>}
                </article>
              );
            })}
          </div>
          {!sell.length && <Empty img="/stasiun/vitrine.webp?v=2" title="Etalase masih kosong" action={me.can("fournee.lihat") && <Link href="/dapur/jadwal" className="font-semibold text-bleu underline underline-offset-4">Buka Jadwal Produksi</Link>}>Roti muncul di sini setelah kamu menekan “Simpan ke etalase” di Jadwal Produksi.</Empty>}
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
                  <div className="mt-auto flex flex-wrap gap-1.5 pt-3">{!p.recipe.length ? <Badge tone="kuning">Resep belum diisi</Badge> : v && <Badge tone={v.state === "sehat" ? "hijau" : v.state === "tipis" ? "kuning" : "merah"}>{v.state === "rugi" ? `Rugi ${rupiah(-v.profit)}` : `Untung ${rupiah(v.profit)}`}</Badge>}{p.lead_hours > 0 && <Badge tone="abu">Pesan {duration(p.lead_hours * 60)} sebelumnya</Badge>}</div>
                </div>
              </article>
            );
          })}
          {!products.length && <div className="@xl:col-span-2 @4xl:col-span-3"><Empty img="/roti/croissant.webp" title="Belum ada menu" action={edit && <Button onClick={() => setForm("baru")}>Tambah menu pertama</Button>}>Isi nama, harga, resep, dan lama membuatnya. Dari situ Miette menghitung modal dan jadwalnya.</Empty></div>}
        </div>
      )}
      {form && <MenuForm key={form === "baru" ? "baru" : form.id} p={form === "baru" ? null : form} name={form === "baru" ? (fresh ?? "") : ""} ings={ings} now={now0} cats={[...new Set(products.map((x) => x.category))]} onClose={() => { setForm(null); if (fresh) router.replace("/dapur/etalase", { scroll: false }); }} />}
    </>
  );
}

function MenuForm({ p, name, ings, cats, now, onClose }: { p: Product | null; name: string; ings: Ing[]; cats: string[]; now: number; onClose: () => void }) {
  const me = useMe();
  const { busy, go } = useAct();
  const [tab, setTab] = useState<"jual" | "resep" | "waktu">("jual");
  const [gone, setGone] = useState(false);
  const [f, setF] = useState({
    name: p?.name ?? (name ? name[0].toUpperCase() + name.slice(1, 60) : ""), category: p?.category ?? cats[0] ?? "Roti", description: p?.description ?? "", price: p?.price ?? 0, visible: p?.visible ?? true, photo: p?.image_id ? `/api/gambar/${p.image_id}` : `art:${p?.art ?? "croissant"}`,
    yieldPcs: p?.yield_pcs ?? 12, pcsPerTray: p?.pcs_per_tray ?? 12, prepMin: p?.prep_min ?? 90, bakeMin: p?.bake_min ?? 20, coolMin: p?.cool_min ?? 20, chillOk: p?.chill_ok ?? false, bakeTemp: p?.bake_temp ?? 180, laborMin: p?.labor_min ?? 45, packagingCost: p?.packaging_cost ?? 500, shelfHours: p?.shelf_hours ?? 24, sellGap: p?.sell_gap ?? null as number | null, discountable: p?.discountable ?? true, leadHours: p?.lead_hours ?? 0,
  });
  const [recipe, setRecipe] = useState(p?.recipe ?? []);
  const set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x }));
  const n = (k: "yieldPcs" | "pcsPerTray" | "prepMin" | "bakeMin" | "coolMin" | "bakeTemp" | "laborMin" | "shelfHours" | "leadHours", label: string, unit: string, hint?: string, max = 1440) => <Field label={label} hint={hint}><NumberInput value={f[k]} max={max} unit={unit} onChange={(v) => set({ [k]: Math.round(v) })} /></Field>;
  const blank = recipe.find((r) => !(r.qty > 0));
  const save = () => {
    // Bahan tanpa takaran tidak boleh hilang diam-diam dari resep.
    if (blank) { setTab("resep"); toast(`Takaran ${ings.find((x) => x.id === blank.ingredientId)?.name ?? "bahan"} belum diisi`, "salah", { sub: "Isi takarannya, atau lepas bahan itu dari resep." }); return; }
    go(() => saveProduct({ ...f, id: p?.id, art: f.photo.startsWith("art:") ? f.photo.slice(4) : (p?.art ?? "croissant"), imageId: f.photo.startsWith("/api/gambar/") ? f.photo.slice(12) : null, recipe }), onClose);
  };
  const free = ings.filter((i) => !recipe.some((r) => r.ingredientId === i.id));
  const weight = recipe.reduce((a, r) => { const u = ings.find((x) => x.id === r.ingredientId)?.unit; return a + (u === "g" || u === "ml" ? r.qty : 0); }, 0);
  const bakes = f.bakeMin > 0, life = Math.max(1, f.shelfHours), gap = sellGapHours(life, f.sellGap);
  const ready = Math.ceil((now + 24 * HOUR) / HOUR) * HOUR, oven = ready - (f.coolMin + f.bakeMin) * MIN, start = oven - f.prepMin * MIN;
  const hrs = (h: number) => (h >= 48 ? `${num(h / 24, 1)} hari` : `${num(h, 1)} jam`);
  return (
    <Dialog open wide onClose={onClose} tone="#a0541a" title={p ? p.name : "Menu baru"} sub="Data ini dipakai website, jadwal, stok bahan, dan harga sekaligus."
      foot={<>{p && <Button look="bahaya" className="mr-auto" onClick={() => setGone(true)}><Trash2 size={18} />Hapus</Button>}<Button busy={busy} disabled={f.name.trim().length < 2} onClick={save}>Simpan menu</Button></>}>
      <Segment full label="Bagian menu" tone="#a0541a" value={tab} onChange={setTab} options={[{ value: "jual", label: "Info" }, { value: "resep", label: "Resep", count: recipe.length }, { value: "waktu", label: "Waktu" }]} />
      <div className="mt-4">
        {tab === "jual" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama menu"><Input value={f.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="Kategori"><Input list="kategori" value={f.category} maxLength={40} onChange={(e) => set({ category: e.target.value })} /><datalist id="kategori">{cats.map((c) => <option key={c} value={c} />)}</datalist></Field>
            <Field label="Harga jual" hint={me.can("prix.pakai") ? "Belum tahu harganya? Isi resep dulu, lalu lihat sarannya di Harga Jual." : undefined}><NumberInput prefix="Rp" value={f.price} max={100_000_000} onChange={(price) => set({ price })} /></Field>
            {n("leadHours", "Harus dipesan sebelumnya", "jam", "0 berarti boleh dipesan kapan saja selama dapur sanggup.", 720)}
            <Field label="Keterangan" className="sm:col-span-2"><Area value={f.description} maxLength={300} onChange={(e) => set({ description: e.target.value })} placeholder="Rasa, bahan utama, dan alergen" /></Field>
            <div className="sm:col-span-2"><Switch on={f.visible} onChange={(visible) => set({ visible })} label="Tampilkan di website toko" /></div>
            <div className="sm:col-span-2"><p className="mb-2 font-semibold">Gambar</p><PhotoPick value={f.photo} onChange={(photo) => set({ photo })} /></div>
          </div>
        )}
        {tab === "resep" && (
          <div>
            {n("yieldPcs", "Satu resep menjadi berapa buah", "buah", "Takaran di bawah adalah untuk jumlah ini.", 1000)}
            <ul className="mt-5 grid gap-2">
              {recipe.map((r, i) => { const ing = ings.find((x) => x.id === r.ingredientId); return (
                <li key={r.ingredientId} className="flex items-center gap-2 rounded-2xl border border-line p-2 pl-4"><span className="min-w-0 flex-1 leading-snug font-medium max-[24rem]:basis-full">{ing?.name ?? "Bahan"}</span><NumberInput aria-label={`Takaran ${ing?.name}`} className="!w-36" value={r.qty} step={0.1} max={1_000_000} unit={ing?.unit} onChange={(qty) => setRecipe(recipe.map((x, k) => (k === i ? { ...x, qty } : x)))} /><IconButton label={`Lepas ${ing?.name}`} onClick={() => setRecipe(recipe.filter((_, k) => k !== i))}><Trash2 size={18} /></IconButton></li>); })}
            </ul>
            {!recipe.length && <p className="rounded-2xl border-2 border-dashed border-line-deep px-5 py-7 text-center text-mute">Belum ada bahan. Tanpa resep, stok tidak berkurang dan modal tidak bisa dihitung.</p>}
            {ings.length ? free.length > 0 && <Field label="Tambah bahan" className="mt-4"><Select value="" onChange={(e) => e.target.value && setRecipe([...recipe, { ingredientId: e.target.value, qty: 0 }])}><option value="">Pilih dari Stok Bahan</option>{free.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}</Select></Field> : <p className="mt-4 text-mute">Belum ada bahan yang tercatat. Isi dulu di Stok Bahan.</p>}
            {weight > 0 && <p className="mt-4 text-mute">Total {qtyUnit(weight, "g")}, sekitar {Math.round(weight / Math.max(1, f.yieldPcs))} g per buah.</p>}
            {p && recipe.length > 0 && <a href={`/takaran?menu=${p.id}`} target="_blank" rel="noopener" className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-croute-700 underline-offset-4 hover:underline"><Calculator size={18} />Ubah ke jumlah lain di Takaran</a>}
            <div className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">{n("laborMin", "Kerja tangan untuk satu resep", "menit", "Menimbang, membentuk, dan mengolesi. Dipakai menghitung upah.")}<Field label="Kemasan per buah"><NumberInput prefix="Rp" value={f.packagingCost} max={1_000_000} onChange={(packagingCost) => set({ packagingCost })} /></Field></div>
          </div>
        )}
        {tab === "waktu" && (
          <div className="grid gap-6">
            <div className="grid gap-4 sm:grid-cols-3">
              {n("prepMin", "1. Menyiapkan", "menit", "Mengaduk, mengembang, membentuk.")}
              <Field label="2. Di oven" hint="Isi 0 bila tidak memakai oven."><NumberInput value={f.bakeMin} max={300} unit="menit" onChange={(v) => set({ bakeMin: Math.round(v) })} /></Field>
              {n("coolMin", "3. Sampai siap diambil", "menit", "Mendinginkan, menghias, membungkus.", 720)}
            </div>
            <p className="rounded-2xl bg-bleu-50 px-4 py-3 leading-snug" suppressHydrationWarning>Contoh: diambil {whenIn(ready, now)}, berarti mulai <b className="font-semibold">{start < now ? "sekarang juga" : whenIn(start, now)}</b>{bakes && <>, masuk oven <b className="font-semibold">{clock(oven)}</b></>}. Miette menghitung ini sendiri untuk setiap pesanan.</p>
            {bakes && <div className="grid gap-4 sm:grid-cols-2">{n("pcsPerTray", "Isi satu loyang", "buah", undefined, 500)}{n("bakeTemp", "Suhu oven", "°C", undefined, 350)}</div>}
            {bakes && <Switch on={f.chillOk} onChange={(chillOk) => set({ chillOk })} label="Adonannya boleh disimpan semalam di kulkas" hint="Bila paginya tidak sempat, adonan dijadwalkan malam sebelumnya." />}
            <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
              {n("shelfHours", "Tahan segar berapa lama", "jam", "Dihitung sejak matang. 24 jam berarti sehari.", 2000)}
              <Field label="Berhenti dijual sebelum batas segar" hint={f.sellGap === null ? "Dihitung otomatis. Ketik angka untuk mengubahnya." : <button type="button" className="font-semibold text-bleu underline underline-offset-4" onClick={() => set({ sellGap: null })}>Kembalikan ke otomatis</button>}><NumberInput value={gap} step={0.5} max={life / 2} unit="jam" onChange={(sellGap) => set({ sellGap })} /></Field>
            </div>
            <p className="-mt-2 leading-snug text-mute">Dijual selama {hrs(life - gap)} sejak matang. Setelah itu masih ada {hrs(gap)} supaya pembeli sempat memakannya di rumah, atau rotinya didonasikan.</p>
            <Switch on={f.discountable} onChange={(discountable) => set({ discountable })} label="Boleh didiskon otomatis" hint="Matikan untuk menu yang tidak pernah dijual hemat, misalnya kue pesanan." />
          </div>
        )}
      </div>
      {p && <Confirm open={gone} onClose={() => setGone(false)} busy={busy} yes="Hapus menu" title={`Hapus ${p.name}?`} onYes={() => go(() => archiveProduct(p.id), () => { setGone(false); onClose(); })}>Menu hilang dari daftar dan website. Riwayat penjualannya tetap tersimpan.</Confirm>}
    </Dialog>
  );
}
