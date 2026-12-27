"use client";
import { ClipboardList, Copy, History, Plus, Search, ShoppingBasket, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cx, qtyUnit, rupiah } from "@/lib/core/format";
import { ago, daysBetween, shortDate } from "@/lib/core/time";
import type { Ingredient, Move } from "@/lib/server/queries";
import { buyIngredient, countIngredient, deleteIngredient, dropExpired, saveIngredient } from "@/lib/actions/kitchen";
import { Badge, Button, Confirm, Dialog, Empty, Field, IconButton, Input, NumberInput, Segment, Select, toast, useAct } from "@/components/ui";
import { useMe } from "./ctx";
import { Kop } from "./Kop";

const pack = (n: number, unit: string) => { const s = unit === "g" || unit === "ml" ? (n > 5000 ? 5000 : n > 1000 ? 1000 : 250) : n > 30 ? 30 : 10; return Math.max(s, Math.ceil(n / s) * s); };
/** Belanja yang disarankan: cukup untuk seminggu pemakaian di atas batas aman. */
const toBuy = (i: Ingredient) => (i.stock <= i.min_qty || i.stock - i.used7 < i.min_qty ? pack(Math.max(i.min_qty * 2, i.min_qty + i.used7) - i.stock, i.unit) : 0);
const priceUnit = (i: { unit: string; unit_cost: number }) => (i.unit === "g" ? `${rupiah(i.unit_cost * 1000)} per kg` : i.unit === "ml" ? `${rupiah(i.unit_cost * 1000)} per liter` : `${rupiah(i.unit_cost)} per ${i.unit}`);

/** Toples yang terisi sesuai sisa stok. Garis putus menandai batas belanja. */
function Jar({ i }: { i: Ingredient }) {
  const top = Math.max(i.min_qty * 3, i.stock, 1), fill = Math.min(1, i.stock / top), safe = Math.min(0.95, i.min_qty / top);
  const c = i.stock <= 0.001 ? "#c22852" : i.stock <= i.min_qty ? "#f0b429" : "#8cbc7c";
  const H = 46, y = 18 + H * (1 - fill), sy = 18 + H * (1 - safe);
  return (
    <svg viewBox="0 0 56 72" className="h-[4.7rem] w-[3.6rem] shrink-0" aria-hidden="true">
      <rect x="10" y="3" width="36" height="9" rx="3" fill="#c98b52" />
      <path d="M12 12h32c5 3 7 7 7 12v36a9 9 0 0 1-9 9H14a9 9 0 0 1-9-9V24c0-5 2-9 7-12Z" fill="#f3f7ff" stroke="#c3cee8" strokeWidth="1.6" />
      <clipPath id={`j${i.id}`}><path d="M13 14h30c4 3 6 6 6 10v36a7 7 0 0 1-7 7H14a7 7 0 0 1-7-7V24c0-4 2-7 6-10Z" /></clipPath>
      <rect clipPath={`url(#j${i.id})`} x="5" y={y} width="46" height={72 - y} fill={c} />
      {i.min_qty > 0 && <path d={`M7 ${sy}h42`} stroke="#1b2550" strokeWidth="1.6" strokeDasharray="4 3" opacity=".65" />}
    </svg>
  );
}

export function Stok({ list, moves, today, shopName, openId }: { list: Ingredient[]; moves: Move[]; today: string; shopName: string; openId: string | null }) {
  const me = useMe();
  const router = useRouter();
  const edit = me.can("garde.kelola");
  const [tab, setTab] = useState<"rak" | "belanja">("rak");
  const [find, setFind] = useState("");
  const [only, setOnly] = useState("Semua");
  const [open, setOpen] = useState<string | null>(openId);
  const [add, setAdd] = useState(false);
  const [log, setLog] = useState(false);
  useEffect(() => { if (openId) setOpen(openId); }, [openId]);
  const low = list.filter((i) => i.stock <= i.min_qty), shop = list.map((i) => ({ i, n: toBuy(i) })).filter((x) => x.n > 0);
  const soon = (i: Ingredient) => (i.next_expiry ? daysBetween(today, i.next_expiry) : 99);
  const cats = ["Semua", "Perlu perhatian", ...new Set(list.map((i) => i.category))];
  const shown = list.filter((i) => i.name.toLowerCase().includes(find.trim().toLowerCase()) && (only === "Semua" || (only === "Perlu perhatian" ? i.stock <= i.min_qty || i.expired > 0 || soon(i) <= 3 : i.category === only))).sort((a, b) => Number(b.stock <= b.min_qty) - Number(a.stock <= a.min_qty));
  const sel = list.find((i) => i.id === open) ?? null;
  const copy = async () => {
    const t = `Belanja ${shopName}, ${shortDate(Date.now())}\n${shop.map(({ i, n }) => `- ${i.name}: ${qtyUnit(n, i.unit)}`).join("\n")}`;
    try { await navigator.clipboard.writeText(t); toast("Daftar belanja disalin", "ok", { sub: "Tempel ke WhatsApp pemasok atau catatanmu." }); } catch { toast("Browser ini tidak mengizinkan salin otomatis", "salah"); }
  };
  return (
    <>
      <Kop k="garde" note={low.length ? `${low.length} dari ${list.length} bahan perlu dibeli` : `${list.length} bahan, semuanya cukup`}><Button look="garis" onClick={() => setLog(true)}><History size={20} />Riwayat</Button>{edit && <Button onClick={() => setAdd(true)}><Plus size={20} />Bahan baru</Button>}</Kop>
      <Segment label="Bagian Stok Bahan" tone="#3f7a34" value={tab} onChange={setTab} options={[{ value: "rak", label: "Bahan" }, { value: "belanja", label: "Daftar belanja", count: shop.length }]} />
      {tab === "rak" && (
        <div className="mt-4">
          <div className="grid gap-2.5 @2xl:grid-cols-[18rem_1fr]"><label className="relative block"><Search size={19} className="absolute top-1/2 left-4 -translate-y-1/2 text-mute" /><input aria-label="Cari bahan" placeholder="Cari bahan" value={find} onChange={(e) => setFind(e.target.value)} className="isian !pl-11" /></label>
            <div className="gulir-x flex items-center gap-1.5">{cats.map((c) => <button key={c} type="button" aria-pressed={only === c} onClick={() => setOnly(c)} className={cx("min-h-11 shrink-0 rounded-[10px] px-3.5 font-medium", only === c ? "bg-pistache-700 text-white" : "bg-white hover:bg-pistache-50")}>{c}</button>)}</div></div>
          <div className="mt-4 grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
            {shown.map((i) => { const d = soon(i); return (
              <button key={i.id} type="button" onClick={() => setOpen(i.id)} className="kartu flex items-center gap-3.5 p-3.5 text-left hover:border-pistache">
                <Jar i={i} />
                <span className="min-w-0 flex-1 leading-snug"><b className="block font-semibold">{i.name}</b><span className="judul angka block text-[1.6rem]">{qtyUnit(i.stock, i.unit)}</span><span className="block text-mute">{i.used7 > 0 && i.stock > 0 ? `Cukup sekitar ${Math.max(1, Math.floor((i.stock / i.used7) * 7))} hari` : `Beli lagi di bawah ${qtyUnit(i.min_qty, i.unit)}`}</span>
                  <span className="mt-1 flex flex-wrap gap-1">{i.stock <= 0.001 ? <Badge tone="merah">Habis</Badge> : i.stock <= i.min_qty && <Badge tone="kuning">Menipis</Badge>}{i.expired > 0 && <Badge tone="merah">{qtyUnit(i.expired, i.unit)} kedaluwarsa</Badge>}{d <= 3 && <Badge tone="bara">{d <= 0 ? "Kedaluwarsa hari ini" : `Kedaluwarsa ${d} hari lagi`}</Badge>}</span></span>
              </button>); })}
          </div>
          {!shown.length && <div className="mt-2"><Empty img="/stasiun/garde.webp?v=2" title={list.length ? "Tidak ada yang cocok" : "Belum ada bahan"} action={edit && !list.length && <Button onClick={() => setAdd(true)}>Catat bahan pertama</Button>}>{list.length ? "Coba kata lain atau pilih kelompok lain." : "Mulai dari tepung, mentega, telur, dan ragi."}</Empty></div>}
        </div>
      )}
      {tab === "belanja" && (shop.length ? (
        <div className="kartu mt-4 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5"><p className="max-w-[56ch] text-mute">Cukup untuk seminggu, dihitung dari pemakaian tujuh hari terakhir. Perkiraan biayanya <b className="angka font-semibold text-ink">{rupiah(shop.reduce((a, { i, n }) => a + n * i.unit_cost, 0))}</b>.</p><Button look="lembut" onClick={copy}><Copy size={19} />Salin daftar</Button></div>
          <ul className="divide-y divide-line border-t border-line">{shop.map(({ i, n }) => <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5"><span className="min-w-44 flex-1 leading-snug"><b className="font-semibold">{i.name}</b><span className="block text-mute">Sisa {qtyUnit(i.stock, i.unit)}, dipakai {qtyUnit(i.used7, i.unit)} seminggu</span></span><span className="judul angka text-xl">{qtyUnit(n, i.unit)}</span><span className="angka w-28 text-right text-mute">{rupiah(n * i.unit_cost)}</span>{edit && <Button size="sm" look="garis" onClick={() => setOpen(i.id)}>Catat belanja</Button>}</li>)}</ul>
        </div>
      ) : <div className="mt-4"><Empty img="/stasiun/garde.webp?v=2" title="Belum perlu belanja">Stok cukup untuk seminggu ke depan menurut pemakaian terakhir.</Empty></div>)}
      {sel && <IngDialog key={sel.id} i={sel} today={today} edit={edit} cats={cats.slice(2)} onClose={() => { setOpen(null); if (openId) router.replace("/dapur/stok", { scroll: false }); }} suggest={toBuy(sel)} />}
      <Dialog open={log} onClose={() => setLog(false)} wide tone="#3f7a34" title="Riwayat bahan" sub="60 catatan terakhir bahan masuk dan keluar.">{moves.length ? <ul className="divide-y divide-line">{moves.map((m) => <li key={m.id} className="flex flex-wrap items-center gap-x-4 py-3"><span className="min-w-36 flex-1 leading-snug"><b className="font-semibold">{m.name}</b><span className="block text-mute">{m.reason}{m.by_name && `, ${m.by_name.split(" ")[0]}`}</span></span><span className={cx("angka font-semibold", m.delta < 0 ? "text-braise-700" : "text-pistache-700")}>{m.delta > 0 ? "+" : ""}{qtyUnit(m.delta, m.unit)}</span><span className="text-mute max-sm:basis-full sm:w-32 sm:text-right" suppressHydrationWarning>{ago(m.at)}</span></li>)}</ul> : <p className="text-mute">Belum ada bahan yang masuk atau keluar.</p>}</Dialog>
      {add && <IngForm cats={cats.slice(2)} onClose={() => setAdd(false)} />}
    </>
  );
}

function IngDialog({ i, today, edit, cats, onClose, suggest }: { i: Ingredient; today: string; edit: boolean; cats: string[]; onClose: () => void; suggest: number }) {
  const { busy, go } = useAct();
  const [tab, setTab] = useState<"beli" | "hitung" | "atur">("beli");
  const [buy, setBuy] = useState({ qty: suggest || pack(Math.max(i.min_qty, 1), i.unit), total: 0, expiresOn: "" });
  const [count, setCount] = useState(i.stock);
  const big = i.unit === "g" ? "kg" : i.unit === "ml" ? "liter" : null, k = big ? 1000 : 1;
  return (
    <Dialog open wide onClose={onClose} tone="#3f7a34" title={i.name} sub={`${i.category}, ${priceUnit(i)}`}>
      <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-pistache-50 p-4"><Jar i={i} /><div className="min-w-40 flex-1"><p className="judul angka text-4xl">{qtyUnit(i.stock, i.unit)}</p><p className="text-mute">Beli lagi bila di bawah {qtyUnit(i.min_qty, i.unit)}. Dipakai {qtyUnit(i.used7, i.unit)} seminggu terakhir</p></div></div>
      {i.lots.length > 0 && <ul className="mt-3 grid gap-1.5">{i.lots.map((l, n) => { const d = l.expires ? daysBetween(today, l.expires) : null; return <li key={n} className="flex justify-between gap-3 border-b border-dashed border-line-deep py-1.5"><span className="angka">{qtyUnit(l.qty, i.unit)}</span><span className={cx(d !== null && d < 0 ? "font-semibold text-framboise-600" : d !== null && d <= 3 ? "font-semibold text-braise-700" : "text-mute")}>{l.expires ? `${d! < 0 ? "Kedaluwarsa" : "Baik sampai"} ${shortDate(`${l.expires}T12:00:00+07:00`)}` : "Tanpa tanggal kedaluwarsa"}</span></li>; })}</ul>}
      {i.expired > 0 && edit && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-rose-50 p-4"><p>{qtyUnit(i.expired, i.unit)} sudah kedaluwarsa dan tidak dihitung sebagai stok.</p><Button look="garis" size="sm" busy={busy} onClick={() => go(() => dropExpired(i.id))}>Sudah disingkirkan</Button></div>}
      {edit && (
        <div className="mt-5">
          <Segment full label="Tindakan" tone="#3f7a34" value={tab} onChange={setTab} options={[{ value: "beli", label: "Belanja" }, { value: "hitung", label: "Koreksi stok" }, { value: "atur", label: "Ubah data" }]} />
          {tab === "beli" && <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); go(() => buyIngredient({ id: i.id, qty: buy.qty, total: buy.total, expiresOn: buy.expiresOn || null }), onClose); }}>
            <Field label="Jumlah dibeli"><NumberInput value={buy.qty / k} step={0.1} max={10_000_000 / k} unit={big ?? i.unit} onChange={(n) => setBuy({ ...buy, qty: n * k })} /></Field>
            <Field label="Total yang dibayar" hint={buy.qty > 0 && buy.total > 0 ? `${rupiah((buy.total / buy.qty) * k)} per ${big ?? i.unit}` : "Tercatat sebagai uang keluar."}><NumberInput prefix="Rp" value={buy.total} max={1_000_000_000} onChange={(total) => setBuy({ ...buy, total })} /></Field>
            <Field label="Tanggal kedaluwarsa" hint="Kosongkan bila tidak tertera."><Input type="date" min={today} value={buy.expiresOn} onChange={(e) => setBuy({ ...buy, expiresOn: e.target.value })} /></Field>
            <Button type="submit" busy={busy} disabled={!buy.qty} className="self-end sm:mb-7"><ShoppingBasket size={20} />Simpan belanja</Button>
          </form>}
          {tab === "hitung" && <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); go(() => countIngredient(i.id, count), onClose); }}>
            <Field label="Isi yang sebenarnya" hint={Math.abs(count - i.stock) > 0.01 ? `Selisih ${count > i.stock ? "+" : ""}${qtyUnit(count - i.stock, i.unit)} dari catatan` : "Timbang sisanya, lalu tulis hasilnya."}><NumberInput value={count / k} step={0.1} max={10_000_000 / k} unit={big ?? i.unit} onChange={(n) => setCount(n * k)} /></Field>
            <Button type="submit" busy={busy} className="self-end sm:mb-7"><ClipboardList size={20} />Simpan koreksi</Button>
          </form>}
          {tab === "atur" && <IngForm inline i={i} cats={cats} onClose={onClose} />}
        </div>
      )}
    </Dialog>
  );
}

function IngForm({ i, cats, onClose, inline }: { i?: Ingredient; cats: string[]; onClose: () => void; inline?: boolean }) {
  const { busy, go } = useAct();
  const [f, setF] = useState({ name: i?.name ?? "", category: i?.category ?? cats[0] ?? "Tepung", unit: i?.unit ?? "g", minQty: i?.min_qty ?? 1000, unitCost: i?.unit_cost ?? 0, startQty: 0, expiresOn: "" });
  const [gone, setGone] = useState(false);
  const big = f.unit === "g" ? "kg" : f.unit === "ml" ? "liter" : null, k = big ? 1000 : 1;
  const save = () => go(() => saveIngredient({ ...f, id: i?.id, expiresOn: f.expiresOn || null }), onClose);
  const body = (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Nama bahan"><Input value={f.name} maxLength={60} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Kelompok"><Input list="kelompok" value={f.category} maxLength={40} onChange={(e) => setF({ ...f, category: e.target.value })} /><datalist id="kelompok">{[...new Set([...cats, "Tepung", "Lemak", "Susu dan telur", "Isian", "Kemasan"])].map((c) => <option key={c} value={c} />)}</datalist></Field>
      <Field label="Dihitung dalam"><Select value={f.unit} disabled={!!i} onChange={(e) => setF({ ...f, unit: e.target.value })}><option value="g">Berat (gram, kg)</option><option value="ml">Cairan (ml, liter)</option><option value="butir">Butir</option><option value="pcs">Buah</option><option value="lembar">Lembar</option></Select></Field>
      <Field label="Beli lagi bila sisa" hint="Kamu diberi tahu saat stok menyentuh angka ini."><NumberInput value={f.minQty / k} step={0.1} max={10_000_000 / k} unit={big ?? f.unit} onChange={(n) => setF({ ...f, minQty: n * k })} /></Field>
      <Field label={`Harga per ${big ?? f.unit}`} hint={i ? "Ikut berubah otomatis saat belanja dicatat." : undefined}><NumberInput prefix="Rp" value={f.unitCost * k} max={10_000_000} onChange={(n) => setF({ ...f, unitCost: n / k })} /></Field>
      {!i && <><Field label="Stok sekarang"><NumberInput value={f.startQty / k} step={0.1} max={10_000_000 / k} unit={big ?? f.unit} onChange={(n) => setF({ ...f, startQty: n * k })} /></Field><Field label="Tanggal kedaluwarsa"><Input type="date" value={f.expiresOn} onChange={(e) => setF({ ...f, expiresOn: e.target.value })} /></Field></>}
    </div>
  );
  const ok = f.name.trim().length > 1;
  if (inline) return <div className="mt-4">{body}<div className="mt-5 flex justify-between gap-3"><IconButton label="Hapus bahan" onClick={() => setGone(true)} className="bg-rose-50 text-framboise-600"><Trash2 size={20} /></IconButton><Button busy={busy} disabled={!ok} onClick={save}>Simpan</Button></div><Confirm open={gone} onClose={() => setGone(false)} busy={busy} yes="Hapus bahan" title={`Hapus ${i!.name}?`} onYes={() => go(() => deleteIngredient(i!.id), onClose)}>Stok dan riwayat keluar masuknya ikut terhapus. Bahan yang masih dipakai resep tidak bisa dihapus.</Confirm></div>;
  return <Dialog open wide onClose={onClose} tone="#3f7a34" title="Bahan baru" sub="Satu bahan bisa dipakai di banyak resep." foot={<Button busy={busy} disabled={!ok} onClick={save}>Simpan bahan</Button>}>{body}</Dialog>;
}
