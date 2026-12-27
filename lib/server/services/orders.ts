import "server-only";
import { discounted } from "../../core/freshness";
import { rupiah, sum } from "../../core/format";
import { change } from "../../core/pricing";
import { ms, whenIn } from "../../core/time";
import { Oops } from "../oops";
import { newId, type Q } from "../db";
import { checkIngredients, notify } from "../notify";
import { liveLots } from "./lots";
import { openNeeds } from "./oven";
import { consume, giveBack, recipeNeeds, returnBread, takeBread, takeLot, type Used } from "./stock";

/** Baris tanpa `productId` adalah pesanan khusus: namanya dan harganya diketik sendiri oleh toko. */
export type ItemInput = { productId?: string | null; lotId?: string | null; name?: string; price?: number; qty: number; note?: string };
export type OrderInput = {
  customer: string;
  phone: string;
  note: string;
  dueAt: number;
  source: "website" | "chat" | "manual" | "kasir";
  items: ItemInput[];
};
export const METHODS = ["tunai", "QRIS", "transfer"] as const;
export type Method = (typeof METHODS)[number];
export type Taken = { lots?: { id: string; qty: number }[]; used?: Used[] };
type ItemRow = { id: string; product_id: string | null; name: string; qty: number; price: number; lot_id: string | null; taken: Taken };
type OrderRow = { id: string; code: string; customer: string; status: string; total: number; paid: number; source: string; due_at: string; created_at: string };

/** Kode pendek yang mudah dieja lewat telepon: tanpa huruf dan angka yang mirip. */
const makeCode = () => {
  const abc = "ACDEFHJKLMNPRTUVWXY3479";
  const r = crypto.getRandomValues(new Uint8Array(5));
  return `MT-${[...r].map((n) => abc[n % abc.length]).join("")}`;
};

type Priced = { productId: string | null; lotId: string | null; name: string; qty: number; price: number; note: string };

/**
 * Harga selalu diambil dari basis data, bukan dari browser. Pembeli website mengirim harga yang ia
 * lihat, dan bila harganya baru saja berubah, pesanannya ditahan supaya ia bisa memutuskan lagi.
 */
async function priceItems(q: Q, shopId: string, d: Pick<OrderInput, "items" | "dueAt" | "source">, locked = new Map<string, number>()): Promise<Priced[]> {
  if (!d.items.length) throw new Oops("Pilih minimal satu produk.");
  const web = d.source === "website";
  const products = await q<{ id: string; name: string; price: number }>(
    `select id, name, price from products where shop_id=$1 and id = any($2::text[]) and not archived ${web ? "and visible" : ""}`,
    [shopId, d.items.map((i) => i.productId ?? "")],
  );
  const lots = d.items.some((i) => i.lotId) ? (await liveLots(q, shopId)).lots : [];
  const merged = new Map<string, Priced>();
  for (const i of d.items) {
    const p = products.find((x) => x.id === i.productId);
    if (!p && (i.productId || web)) throw new Oops("Ada produk yang sudah tidak dijual. Muat ulang halaman lalu pilih lagi.");
    if (!p) {
      const name = (i.name ?? "").trim();
      if (name.length < 2) throw new Oops("Isi nama untuk pesanan khusus.");
      if (!i.price || i.price < 0) throw new Oops(`Isi harga untuk ${name}.`);
      merged.set(`khusus|${merged.size}`, { productId: null, lotId: null, name, qty: i.qty, price: i.price, note: i.note ?? "" });
      continue;
    }
    const lot = i.lotId ? lots.find((l) => l.id === i.lotId && l.product_id === p.id && l.discount_pct > 0) : null;
    if (i.lotId && !lot) throw new Oops(`Harga hemat ${p.name} sudah berakhir. Muat ulang lalu pilih lagi.`);
    if (lot && Math.max(Date.now(), d.dueAt) > ms(lot.sell_until)) throw new Oops(`${p.name} harga hemat hanya bisa diambil sampai ${whenIn(lot.sell_until)}.`);
    const price = lot ? discounted(p.price, lot.discount_pct) : (locked.get(p.id) ?? p.price);
    if (web && i.price !== undefined && i.price !== price) throw new Oops(`Harga ${p.name} baru saja berubah menjadi ${rupiah(price)}. Periksa lagi, lalu kirim ulang.`);
    const key = `${p.id}|${lot?.id ?? ""}|${i.note ?? ""}`;
    const prev = merged.get(key);
    if (prev) prev.qty += i.qty;
    else merged.set(key, { productId: p.id, lotId: lot?.id ?? null, name: p.name, qty: i.qty, price, note: i.note ?? "" });
  }
  return [...merged.values()];
}

async function insertItems(q: Q, shopId: string, orderId: string, items: Priced[]) {
  // Roti yang sudah disisihkan untuk pesanan lain tidak ikut dijual sebagai roti hemat.
  const kept = items.some((i) => i.lotId) ? (await openNeeds(q, shopId)).cover.reserved : new Map<string, number>();
  for (const i of items) {
    let taken: Taken = {};
    if (i.lotId) {
      await takeLot(q, shopId, i.lotId, i.qty, kept.get(i.lotId));
      taken = { lots: [{ id: i.lotId, qty: i.qty }] };
    }
    await q("insert into order_items (id, order_id, product_id, name, qty, price, lot_id, note, taken) values ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::jsonb)", [
      newId(), orderId, i.productId, i.name, i.qty, i.price, i.lotId, i.note, JSON.stringify(taken),
    ]);
  }
}

export async function createOrder(q: Q, shopId: string, d: OrderInput, actor?: { memberId: string }) {
  const items = await priceItems(q, shopId, d);
  const total = sum(items, (i) => i.price * i.qty);
  const id = newId();
  let code = makeCode();
  for (let i = 0; i < 5 && (await q("select 1 from orders where shop_id=$1 and code=$2", [shopId, code])).length; i++) code = makeCode();
  await q("insert into orders (id, shop_id, code, customer, phone, note, due_at, source, total, status) values ($1,$2,$3,$4,$5,$6,to_timestamp($7::float8/1000),$8,$9,$10)", [
    id, shopId, code, d.customer, d.phone, d.note, d.dueAt, d.source, total, d.source === "website" ? "baru" : "diproses",
  ]);
  await insertItems(q, shopId, id, items);
  if (d.source !== "kasir")
    await notify(q, shopId, [
      {
        kind: "pesanan_baru",
        title: `Pesanan baru dari ${d.customer}`,
        body: `${items.map((i) => `${i.qty} ${i.name}`).join(", ")}. ${rupiah(total)}, diambil ${whenIn(d.dueAt)}.`,
        href: `/dapur/pesanan?pesanan=${id}`,
        dedupe: `baru:${id}`,
        except: actor?.memberId,
      },
    ]);
  return { id, code, total };
}

export async function lockOrder(q: Q, shopId: string, id: string): Promise<OrderRow> {
  const [o] = await q<OrderRow>("select id, code, customer, status, total, paid, source, due_at, created_at from orders where id=$1 and shop_id=$2 for update", [id, shopId]);
  if (!o) throw new Oops("Pesanan tidak ditemukan. Mungkin sudah dihapus.");
  return o;
}
const itemsOf = (q: Q, orderId: string) => q<ItemRow>("select id, product_id, name, qty, price, lot_id, taken from order_items where order_id=$1 order by id", [orderId]);

export async function editOrder(q: Q, shopId: string, id: string, d: Omit<OrderInput, "source">) {
  const o = await lockOrder(q, shopId, id);
  if (!["baru", "diproses"].includes(o.status)) throw new Oops("Pesanan yang sudah siap tidak bisa diubah. Kembalikan ke Diproses dulu.");
  // Roti hemat sudah disisihkan dari kelompoknya, jadi barisnya dipertahankan apa adanya.
  const kept = (await itemsOf(q, id)).filter((i) => i.lot_id);
  // Harga yang sudah disepakati tidak ikut berubah saat pesanan disunting.
  const locked = new Map((await itemsOf(q, id)).filter((i) => i.product_id && !i.lot_id).map((i) => [i.product_id!, i.price]));
  await q("delete from order_items where order_id=$1 and lot_id is null", [id]);
  const items = d.items.length || !kept.length ? await priceItems(q, shopId, { ...d, source: "manual" }, locked) : [];
  await insertItems(q, shopId, id, items);
  const total = sum(items, (i) => i.price * i.qty) + sum(kept, (i) => i.price * i.qty);
  if (total < o.paid) throw new Oops(`Total baru ${rupiah(total)} lebih kecil dari uang yang sudah diterima (${rupiah(o.paid)}).`);
  await q("update orders set customer=$2, phone=$3, note=$4, due_at=to_timestamp($5::float8/1000), total=$6 where id=$1", [id, d.customer, d.phone, d.note, d.dueAt, total]);
}

/** Siapkan roti: ambil dari etalase; kekurangannya, bila diizinkan, dianggap dibuat langsung dan memotong bahan. */
export async function fulfil(q: Q, shopId: string, o: OrderRow, by: string, direct: boolean) {
  const orderId = o.id;
  const items = await itemsOf(q, orderId);
  // Pembeli yang datang langsung tidak mengambil roti yang sudah disisihkan untuk pesanan lain.
  const keep = o.source === "kasir" ? (await openNeeds(q, shopId, [], orderId)).cover.reserved : undefined;
  const short: string[] = [];
  for (const i of items) {
    if (i.lot_id || !i.product_id) continue;
    const r = await takeBread(q, shopId, i.product_id, i.qty, { dueAt: ms(o.due_at), createdAt: ms(o.created_at), keep });
    const taken: Taken = { lots: r.takes };
    if (r.short) {
      if (!direct) {
        short.push(`${r.short} ${i.name}`);
        continue;
      }
      taken.used = await consume(q, shopId, [await recipeNeeds(q, i.product_id, r.short)], "Dibuat langsung untuk pesanan", orderId, by);
    }
    await q("update order_items set taken=$2::text::jsonb where id=$1", [i.id, JSON.stringify(taken)]);
  }
  if (short.length)
    throw new Oops(
      o.source === "kasir"
        ? `Di etalase kurang ${short.join(", ")}. Sisanya sudah disisihkan untuk pesanan lain atau sudah masuk harga hemat.`
        : `Di etalase masih kurang ${short.join(", ")} yang segar sampai jam ambil. Panggang dulu lewat Jadwal Produksi, atau pilih "Rotinya sudah jadi" bila memang sudah dibuat.`,
    );
}

async function release(q: Q, shopId: string, orderId: string, by: string, includeSurplus: boolean) {
  for (const i of await itemsOf(q, orderId)) {
    if (i.lot_id && !includeSurplus) continue;
    if (i.taken.lots) await returnBread(q, i.taken.lots);
    if (i.taken.used?.length) await giveBack(q, shopId, i.taken.used, "Pesanan dikembalikan", orderId, by);
    await q("update order_items set taken='{}'::jsonb where id=$1", [i.id]);
  }
}

const NEXT: Record<string, string[]> = { baru: ["diproses", "batal"], diproses: ["siap", "batal"], siap: ["selesai", "diproses", "batal"], selesai: [], batal: [] };

export async function moveOrder(q: Q, shopId: string, id: string, to: string, by: string, opt: { direct?: boolean } = {}) {
  const o = await lockOrder(q, shopId, id);
  if (o.status === to) return o;
  if (!NEXT[o.status]?.includes(to)) throw new Oops("Tahap pesanan sudah berubah. Muat ulang untuk melihat keadaan terbaru.");
  if (to === "siap") await fulfil(q, shopId, o, by, !!opt.direct);
  if (o.status === "siap" && to === "diproses") await release(q, shopId, id, by, false);
  if (to === "batal") await release(q, shopId, id, by, true);
  await q("update orders set status=$2, completed_at = case when $2='selesai' then now() else null end where id=$1", [id, to]);
  if (to === "selesai") {
    await q("update tasks set status='beres', done_at=now() where order_id=$1 and status<>'beres'", [id]);
    for (const i of await itemsOf(q, id))
      if (i.lot_id) await q("insert into rescues (id, shop_id, product_id, name, qty, action, value, note) values ($1,$2,$3,$4,$5,'diskon',$6,$7)", [newId(), shopId, i.product_id, i.name, i.qty, i.price * i.qty, `Terjual lewat ${o.code}`]);
  }
  if (to === "batal") await q("delete from tasks where order_id=$1 and status<>'beres'", [id]);
  if (opt.direct) await checkIngredients(q, shopId);
  return o;
}

/**
 * Mencatat uang yang diterima. Bila uangnya lebih dari tagihan, yang masuk pembukuan hanya sebesar
 * tagihan, dan kembaliannya dicatat di keterangan.
 */
export async function pay(q: Q, shopId: string, id: string, received: number, o2: { method?: Method; memberId?: string } = {}) {
  const o = await lockOrder(q, shopId, id);
  const method = o2.method ?? "tunai";
  if (o.status === "batal") throw new Oops("Pesanan ini sudah dibatalkan.");
  const left = o.total - o.paid;
  if (left <= 0) throw new Oops("Pesanan ini sudah lunas.");
  const c = change(left, received);
  if (c.back > 0 && method !== "tunai") throw new Oops(`Pembayaran ${method} tidak bisa lebih dari tagihan (${rupiah(left)}).`);
  await q("update orders set paid = paid + $2 where id=$1", [id, c.paid]);
  const label = c.left ? "Uang muka" : o.paid ? "Pelunasan" : "Pembayaran";
  await q("insert into transactions (id, shop_id, kind, category, amount, note, order_id, auto, method, by_id) values ($1,$2,'masuk','Penjualan',$3,$4,$5,true,$6,$7)", [
    newId(), shopId, c.paid, `${label} ${o.code} (${o.customer})${c.back ? `. Diterima ${rupiah(received)}, kembali ${rupiah(c.back)}` : ""}`, id, method, o2.memberId ?? null,
  ]);
  return { full: c.left === 0, back: c.back };
}

export async function refund(q: Q, shopId: string, o: OrderRow, memberId?: string) {
  if (o.paid <= 0) return;
  await q("update orders set paid=0 where id=$1", [o.id]);
  await q("insert into transactions (id, shop_id, kind, category, amount, note, order_id, auto, by_id) values ($1,$2,'keluar','Pengembalian dana',$3,$4,$5,true,$6)", [newId(), shopId, o.paid, `Pengembalian ${o.code} (${o.customer})`, o.id, memberId ?? null]);
}
