"use client";
import { CircleCheck, CircleHelp, MessageCircle, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { closedReason, type Hours } from "@/lib/core/hours";
import { cx, rupiah, waLink } from "@/lib/core/format";
import type { ChatDraft } from "@/lib/core/parseChat";
import { HOUR, fromLocalInput, toLocalInput } from "@/lib/core/time";
import type { Order, SellItem } from "@/lib/server/queries";
import { saveOrder } from "@/lib/actions/orders";
import { readChat } from "@/lib/actions/ai";
import { Area, Badge, Button, Dialog, Field, IconButton, Input, NumberInput, Select, Stepper, useAct } from "@/components/ui";
import { useMe } from "./ctx";
import { ProductPick, cartLines, cartTotal, type Cart } from "./ProductPick";

/** Satu baris yang diketik pembeli di chat, atau pesanan khusus. `mode` kosong berarti belum diputuskan. */
type Row = { id: number; raw: string; qty: number; mode: "" | "menu" | "khusus" | "lewat"; pick: string; name: string; price: number; why: string; choices: string[]; ok: boolean };
let nextId = 1;
const fromChat = (d: ChatDraft): Row[] => d.items.map((i) => ({
  id: nextId++, raw: i.raw, qty: i.qty, mode: i.match.id ? "menu" : "", pick: i.match.id ?? "", name: i.raw, price: 0, why: [i.match.why, i.qtyCheck].filter(Boolean).join(". "), choices: i.match.choices, ok: i.match.state === "cocok" && !i.qtyCheck,
}));

export function PesananForm({ order, draft, items, hours, shopName, onClose, onSaved }: { order?: Order; draft?: ChatDraft; items: SellItem[]; hours: Hours; shopName: string; onClose: () => void; onSaved: (id: string) => void }) {
  const me = useMe();
  const { busy, go } = useAct();
  const [cart, setCart] = useState<Cart>(() => Object.fromEntries(order ? order.items.filter((i) => i.productId && !i.surplus).map((i) => [i.productId!, i.qty]) : []));
  const [rows, setRows] = useState<Row[]>(() => (draft ? fromChat(draft) : (order?.items ?? []).filter((i) => !i.productId).map((i) => ({ id: nextId++, raw: "", qty: i.qty, mode: "khusus", pick: "", name: i.name, price: i.price, why: "", choices: [], ok: true }))));
  const [f, setF] = useState({
    customer: order?.customer ?? draft?.customer ?? "", phone: order?.phone ?? draft?.phone ?? "", note: order?.note ?? draft?.note ?? "",
    due: order ? toLocalInput(order.due_at) : draft ? (draft.dueAt ? toLocalInput(draft.dueAt) : "") : toLocalInput(Math.ceil((Date.now() + 24 * HOUR) / HOUR) * HOUR),
  });
  const usable = useMemo(() => (order ? items.filter((i) => !i.lotId) : items), [items, order]);
  const menu = useMemo(() => items.filter((i) => !i.lotId), [items]);
  // Pesanan yang sudah disepakati memakai harga lamanya, bukan harga menu yang terbaru.
  const agreed = new Map(order?.items.filter((i) => i.productId && !i.surplus).map((i) => [i.productId!, i.price]));
  const shown = agreed.size ? usable.map((i) => (agreed.has(i.productId) ? { ...i, price: agreed.get(i.productId)!, was: agreed.get(i.productId)! } : i)) : usable;
  const kept = order?.items.filter((i) => i.surplus) ?? [];
  const lines = cartLines(shown, cart);
  const priceOf = (r: Row) => (r.mode === "khusus" ? r.price : r.mode === "menu" ? (menu.find((m) => m.productId === r.pick)?.price ?? 0) : 0);
  const total = cartTotal(shown, cart) + kept.reduce((a, i) => a + i.price * i.qty, 0) + rows.reduce((a, r) => a + priceOf(r) * r.qty, 0);
  const due = fromLocalInput(f.due), open = rows.filter((r) => !r.mode), closed = due ? closedReason(hours, due) : "";
  const live = rows.filter((r) => r.mode === "menu" || r.mode === "khusus");
  const problem = !f.customer.trim() ? "Isi nama pemesan" : open.length ? `${open.length} baris dari chat belum diputuskan` : live.some((r) => r.mode === "khusus" && (r.name.trim().length < 2 || !r.price)) ? "Isi nama dan harga pesanan khusus" : !lines.length && !kept.length && !live.length ? "Belum ada roti dipilih" : !due ? "Isi waktu ambil" : "";
  const put = (id: number, x: Partial<Row>) => setRows((l) => l.map((r) => (r.id === id ? { ...r, ...x } : r)));
  const save = () => go(() => saveOrder({
    id: order?.id, customer: f.customer, phone: f.phone, note: f.note, dueAt: due ?? 0, source: draft ? "chat" : "manual",
    items: [...lines.map((l) => ({ productId: l.productId, lotId: l.lotId, qty: l.qty })), ...live.map((r) => (r.mode === "menu" ? { productId: r.pick, qty: r.qty } : { name: r.name.trim(), price: r.price, qty: r.qty }))],
  }), (d) => onSaved(d.id));
  return (
    <Dialog open wide onClose={onClose} tone="#c22852" title={order ? `Ubah ${order.code}` : "Pesanan baru"} sub={draft ? "Diisi dari chat. Periksa lagi sebelum disimpan." : "Pilih roti, lalu tentukan kapan diambil."}
      foot={<><p className="mr-auto leading-snug"><span className={problem ? "font-medium text-beurre-700" : "text-mute"}>{problem || "Total"}</span><b className="judul angka block text-2xl font-normal">{rupiah(total)}</b></p><Button size="lg" busy={busy} disabled={!!problem} onClick={save}>Simpan pesanan</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama pemesan"><Input value={f.customer} maxLength={60} onChange={(e) => setF({ ...f, customer: e.target.value })} /></Field>
        <Field label="WhatsApp"><Input inputMode="tel" value={f.phone} maxLength={20} placeholder="08" onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Diambil kapan" hint={closed ? <span className="font-medium text-beurre-700">{closed}</span> : draft && !f.due ? <span className="font-medium text-beurre-700">Waktunya tidak disebut di chat. Tanyakan ke pembeli.</span> : draft?.dueCheck ? <span className="font-medium text-beurre-700">Perlu dicek: {draft.dueCheck.toLowerCase()}</span> : undefined}><Input type="datetime-local" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field>
        <Field label="Catatan"><Input value={f.note} maxLength={400} placeholder="Misalnya tulisan di kue" onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      </div>

      {rows.length > 0 && (
        <section className="mt-6">
          <h3 className="judul judul-3 mb-2">{draft ? "Dari chat" : "Pesanan khusus"}</h3>
          <ul className="grid gap-2.5">
            {rows.map((r) => {
              const m = menu.find((x) => x.productId === r.pick), near = r.choices.map((c) => menu.find((x) => x.productId === c)).filter((x): x is SellItem => !!x && x.productId !== r.pick);
              const ask = !r.mode || (r.mode === "menu" && !r.ok);
              return (
                <li key={r.id} className={cx("rounded-2xl border-[1.5px] p-3.5", r.mode === "lewat" ? "border-line bg-milk" : ask ? "border-beurre bg-beurre-50" : "border-line")}>
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 shrink-0">{r.mode === "lewat" ? <Trash2 size={20} className="text-mute" /> : ask ? <CircleHelp size={21} className="text-beurre-700" /> : <CircleCheck size={21} className="text-pistache" />}</span>
                    <div className="min-w-0 flex-1 leading-snug">
                      <p className={cx("font-semibold", r.mode === "lewat" && "text-mute line-through")}>{r.mode === "menu" ? m?.name : r.name || "Pesanan khusus"}{r.mode === "menu" && m && <span className="angka font-normal text-mute"> {rupiah(m.price)}</span>}</p>
                      {r.raw && <p className="text-mute">Di chat: “{r.raw}”</p>}
                      {ask && r.why && <p className="mt-0.5 font-medium text-beurre-700">{r.mode ? "Perlu dicek. " : ""}{r.why}</p>}
                    </div>
                    {r.mode !== "lewat" && <Stepper small min={1} max={1000} label={r.name || "pesanan khusus"} value={r.qty} onChange={(qty) => put(r.id, { qty })} />}
                  </div>
                  {r.mode === "khusus" && <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_12rem]"><Field label="Nama"><Input value={r.name} maxLength={80} onChange={(e) => put(r.id, { name: e.target.value })} /></Field><Field label="Harga satuan"><NumberInput prefix="Rp" value={r.price} max={100_000_000} onChange={(price) => put(r.id, { price })} /></Field></div>}
                  {r.mode === "lewat" ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2"><Button size="sm" look="garis" onClick={() => put(r.id, { mode: "" })}>Urungkan</Button>{f.phone && <a className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-pistache-50 px-3.5 font-semibold text-pistache-700" target="_blank" rel="noopener" href={waLink(f.phone, `Halo ${f.customer || "kak"}, maaf, ${r.raw || r.name} belum tersedia di ${shopName}.${near.length ? ` Yang mirip ada ${near.map((x) => `${x.name} ${rupiah(x.price)}`).join(", ")}.` : ""} Mau diganti yang lain?`)}><MessageCircle size={18} />Kabari pembeli</a>}</div>
                  ) : ask && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {r.mode === "menu" && <Button size="sm" onClick={() => put(r.id, { ok: true })}>Sudah betul</Button>}
                      {near.map((x) => <Button key={x.productId} size="sm" look="garis" onClick={() => put(r.id, { mode: "menu", pick: x.productId, ok: true })}>{x.name}</Button>)}
                      <Select aria-label={`Pilih menu untuk ${r.raw}`} className="!min-h-10 !w-auto max-w-full !py-1" value="" onChange={(e) => e.target.value && put(r.id, { mode: "menu", pick: e.target.value, ok: true })}><option value="">{near.length ? "Menu lain" : "Pilih dari menu"}</option>{menu.map((x) => <option key={x.productId} value={x.productId}>{x.name}</option>)}</Select>
                      <Button size="sm" look="garis" onClick={() => put(r.id, { mode: "khusus", pick: "", ok: true })}>Pesanan khusus</Button>
                      {me.can("vitrine.kelola") && !r.mode && <a href={`/dapur/etalase?baru=${encodeURIComponent(r.raw)}`} target="_blank" rel="noopener" className="inline-flex min-h-10 items-center rounded-xl border-[1.5px] border-line-deep bg-white px-3.5 font-semibold hover:border-bleu hover:text-bleu">Tambah ke menu</a>}
                      <Button size="sm" look="polos" onClick={() => put(r.id, { mode: "lewat" })}>Tidak bisa dibuat</Button>
                    </div>
                  )}
                  {!ask && r.mode !== "lewat" && <div className="mt-1 flex justify-end gap-1">{r.raw && <Button size="sm" look="polos" onClick={() => put(r.id, { mode: "", pick: "", ok: false, why: "" })}>Ganti</Button>}{!r.raw && <IconButton label="Hapus baris" onClick={() => setRows((l) => l.filter((x) => x.id !== r.id))}><Trash2 size={18} /></IconButton>}</div>}
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-mute">Pesanan khusus tidak punya resep, jadi tidak masuk Jadwal Produksi dan stok bahannya dicatat sendiri.</p>
        </section>
      )}
      <section className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="judul judul-3">{draft ? "Tambah roti lain" : "Roti yang dipesan"}</h3><Button size="sm" look="garis" onClick={() => setRows((l) => [...l, { id: nextId++, raw: "", qty: 1, mode: "khusus", pick: "", name: "", price: 0, why: "", choices: [], ok: true }])}><Plus size={18} />Pesanan khusus</Button></div>
        {kept.length > 0 && <p className="mb-3 rounded-xl bg-beurre-50 px-4 py-3 leading-snug">{kept.map((k) => `${k.qty} ${k.name}`).join(", ")} dari roti hemat sudah disisihkan dan tidak bisa diubah di sini.</p>}
        <ProductPick items={shown} cart={cart} setCart={setCart} />
      </section>
    </Dialog>
  );
}

const CONTOH = "Halo kak, saya Rini 081234567890. Mau pesan croissant 12, brioche 6, sama tart stroberi 1 buat besok jam 9 pagi ya. Tolong dipisah dua kotak.";
export function TempelChat({ onClose, onDraft }: { onClose: () => void; onDraft: (d: ChatDraft) => void }) {
  const { busy, go } = useAct();
  const [t, setT] = useState("");
  const [asks, setAsks] = useState<ChatDraft | null>(null);
  return (
    <Dialog open onClose={onClose} tone="#c22852" title="Tempel chat pesanan" sub="Nama, nomor, roti, jumlah, dan waktu ambil diisikan ke formulir. Kamu yang memeriksa dan menyimpan."
      foot={<><Button look="garis" onClick={() => { setT(CONTOH); setAsks(null); }}>Isi contoh</Button><Button busy={busy} disabled={t.trim().length < 8} onClick={() => go(() => readChat(t), (d) => (d.question ? setAsks(d) : onDraft(d)))}>Baca chat</Button></>}>
      <Field label="Isi chat"><Area rows={8} value={t} maxLength={4000} onChange={(e) => { setT(e.target.value); setAsks(null); }} placeholder="Salin chat pembeli dari WhatsApp, lalu tempel di sini" /></Field>
      {asks && <div className="mt-3 grid gap-3 rounded-2xl bg-beurre-50 p-4"><p><Badge tone="kuning">Belum memesan</Badge></p><p className="leading-snug">Chat ini sepertinya baru bertanya, jadi belum ada pesanan yang dibuat. Balas dulu pertanyaannya.</p><Button size="sm" look="garis" className="justify-self-start" onClick={() => onDraft(asks)}>Tetap buat pesanan</Button></div>}
      <p className="mt-3 text-mute">Bila isinya sulit dibaca, teks ini dikirim ke layanan AI. Hapus dulu bagian yang tidak perlu, misalnya alamat rumah.</p>
    </Dialog>
  );
}
