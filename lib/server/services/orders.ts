import "server-only";
import { discounted } from "../../core/freshness";
import { rupiah, sum } from "../../core/format";
import { when } from "../../core/time";
import { Oops } from "../oops";
import { newId, type Q } from "../db";
import { checkIngredients, notify } from "../notify";
import { consume, giveBack, recipeNeeds, returnBread, takeBread, takeLot, type Used } from "./stock";

export type OrderInput = {
  customer: string;
  phone: string;
  method: "ambil" | "antar";
  address: string;
  note: string;
  dueAt: number;
  source: "website" | "chat" | "manual" | "kasir";
  items: { productId: string; lotId?: string | null; qty: number; note?: string }[];
};
export type Taken = { lots?: { id: string; qty: number }[]; used?: Used[] };
type ItemRow = { id: string; product_id: string | null; name: string; qty: number; price: number; lot_id: string | null; taken: Taken };
type OrderRow = { id: string; code: string; customer: string; status: string; total: number; paid: number; source: string; due_at: string; delivery_fee: number };

/** Kode pendek yang mudah dieja lewat telepon: tanpa huruf dan angka yang mirip. */
const makeCode = () => {
  const abc = "ACDEFHJKLMNPRTUVWXY3479";
  const r = crypto.getRandomValues(new Uint8Array(5));
  return `MT-${[...r].map((n) => abc[n % abc.length]).join("")}`;
};

type Priced = { productId: string; lotId: string | null; name: string; qty: number; price: number; note: string };

/** Harga selalu diambil dari basis data, bukan dari browser. */
async function priceItems(q: Q, shopId: string, items: OrderInput["items"], publicOnly: boolean): Promise<Priced[]> {
  if (!items.length) throw new Oops("Pilih minimal satu produk.");
  const products = await q<{ id: string; name: string; price: number }>(
    `select id, name, price from products where shop_id=$1 and id = any($2::text[]) and not archived ${publicOnly ? "and visible" : ""}`,
    [shopId, items.map((i) => i.productId)],
  );
  const lots = await q<{ id: string; product_id: string; discount_pct: number }>("select id, product_id, discount_pct from product_lots where shop_id=$1 and id = any($2::text[])", [shopId, items.map((i) => i.lotId ?? "")]);
  const merged = new Map<string, Priced>();
  for (const i of items) {
    const p = products.find((x) => x.id === i.productId);
    if (!p) throw new Oops("Ada produk yang sudah tidak dijual. Muat ulang halaman lalu pilih lagi.");
    const lot = i.lotId ? lots.find((l) => l.id === i.lotId && l.product_id === p.id && l.discount_pct > 0) : null;
    if (i.lotId && !lot) throw new Oops("Penawaran roti sisa itu sudah berakhir.");
    const key = `${p.id}|${lot?.id ?? ""}|${i.note ?? ""}`;
    const prev = merged.get(key);
    if (prev) prev.qty += i.qty;
    else merged.set(key, { productId: p.id, lotId: lot?.id ?? null, name: p.name, qty: i.qty, price: lot ? discounted(p.price, lot.discount_pct) : p.price, note: i.note ?? "" });
  }
  return [...merged.values()];
}

async function insertItems(q: Q, shopId: string, orderId: string, items: Priced[]) {
  for (const i of items) {
    let taken: Taken = {};
    if (i.lotId) {
      await takeLot(q, shopId, i.lotId, i.qty);
      taken = { lots: [{ id: i.lotId, qty: i.qty }] };
    }
    await q("insert into order_items (id, order_id, product_id, name, qty, price, lot_id, note, taken) values ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::jsonb)", [
      newId(), orderId, i.productId, i.name, i.qty, i.price, i.lotId, i.note, JSON.stringify(taken),
    ]);
  }
}

export async function createOrder(q: Q, shopId: string, d: OrderInput, actor?: { memberId: string }) {
  const items = await priceItems(q, shopId, d.items, d.source === "website");
  const [shop] = await q<{ delivery_fee: number }>("select delivery_fee from shops where id=$1", [shopId]);
  const fee = d.method === "antar" ? shop.delivery_fee : 0;
  const total = sum(items, (i) => i.price * i.qty) + fee;
  const id = newId();
  let code = makeCode();
  for (let i = 0; i < 5 && (await q("select 1 from orders where shop_id=$1 and code=$2", [shopId, code])).length; i++) code = makeCode();
  await q(
    `insert into orders (id, shop_id, code, customer, phone, method, address, note, due_at, source, delivery_fee, total, status)
     values ($1,$2,$3,$4,$5,$6,$7,$8,to_timestamp($9::float8/1000),$10,$11,$12,$13)`,
    [id, shopId, code, d.customer, d.phone, d.method, d.address, d.note, d.dueAt, d.source, fee, total, d.source === "website" ? "baru" : "diproses"],
  );
  await insertItems(q, shopId, id, items);
  if (d.source !== "kasir")
    await notify(q, shopId, [
      {
        kind: "pesanan_baru",
        title: `Pesanan baru dari ${d.customer}`,
        body: `${items.map((i) => `${i.qty} ${i.name}`).join(", ")}. ${rupiah(total)}, ${d.method === "antar" ? "diantar" : "diambil"} ${when(d.dueAt).toLowerCase()}.`,
        href: `/dapur/comptoir?pesanan=${id}`,
        dedupe: `baru:${id}`,
        except: actor?.memberId,
      },
    ]);
  return { id, code, total };
}

export async function lockOrder(q: Q, shopId: string, id: string): Promise<OrderRow> {
  const [o] = await q<OrderRow>("select id, code, customer, status, total, paid, source, due_at, delivery_fee from orders where id=$1 and shop_id=$2 for update", [id, shopId]);
  if (!o) throw new Oops("Pesanan tidak ditemukan. Mungkin sudah dihapus.");
  return o;
}
const itemsOf = (q: Q, orderId: string) => q<ItemRow>("select id, product_id, name, qty, price, lot_id, taken from order_items where order_id=$1 order by id", [orderId]);

export async function editOrder(q: Q, shopId: string, id: string, d: Omit<OrderInput, "source">) {
  const o = await lockOrder(q, shopId, id);
  if (!["baru", "diproses"].includes(o.status)) throw new Oops("Pesanan yang sudah siap tidak bisa diubah. Kembalikan ke Diproses dulu.");
  // Roti hemat sudah disisihkan dari kelompoknya, jadi barisnya dipertahankan apa adanya.
  const kept = (await itemsOf(q, id)).filter((i) => i.lot_id);
  await q("delete from order_items where order_id=$1 and lot_id is null", [id]);
  const items = d.items.length || !kept.length ? await priceItems(q, shopId, d.items, false) : [];
  await insertItems(q, shopId, id, items);
  const [shop] = await q<{ delivery_fee: number }>("select delivery_fee from shops where id=$1", [shopId]);
  const fee = d.method === "antar" ? o.delivery_fee || shop.delivery_fee : 0;
  const total = sum(items, (i) => i.price * i.qty) + sum(kept, (i) => i.price * i.qty) + fee;
  if (total < o.paid) throw new Oops(`Total baru ${rupiah(total)} lebih kecil dari uang yang sudah diterima (${rupiah(o.paid)}).`);
  await q("update orders set customer=$2, phone=$3, method=$4, address=$5, note=$6, due_at=to_timestamp($7::float8/1000), delivery_fee=$8, total=$9 where id=$1", [id, d.customer, d.phone, d.method, d.address, d.note, d.dueAt, fee, total]);
}

/** Siapkan roti: ambil dari etalase; kekurangannya, bila diizinkan, dianggap dibuat langsung dan memotong bahan. */
export async function fulfil(q: Q, shopId: string, orderId: string, by: string, direct: boolean) {
  const items = await itemsOf(q, orderId);
  const short: string[] = [];
  for (const i of items) {
    if (i.lot_id || !i.product_id) continue;
    const r = await takeBread(q, shopId, i.product_id, i.qty);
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
  if (short.length) throw new Oops(`Di etalase masih kurang ${short.join(", ")}. Panggang dulu lewat Fournée, atau pilih "Dibuat langsung" bila rotinya memang sudah jadi.`);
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
  if (to === "siap") await fulfil(q, shopId, id, by, !!opt.direct);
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

export async function pay(q: Q, shopId: string, id: string, amount: number) {
  const o = await lockOrder(q, shopId, id);
  if (o.status === "batal") throw new Oops("Pesanan ini sudah dibatalkan.");
  const left = o.total - o.paid;
  if (left <= 0) throw new Oops("Pesanan ini sudah lunas.");
  if (amount > left) throw new Oops(`Sisa tagihannya hanya ${rupiah(left)}.`);
  await q("update orders set paid = paid + $2 where id=$1", [id, amount]);
  await q("insert into transactions (id, shop_id, kind, category, amount, note, order_id, auto) values ($1,$2,'masuk','Penjualan',$3,$4,$5,true)", [
    newId(), shopId, amount, `${amount < left ? "Uang muka" : o.paid ? "Pelunasan" : "Pembayaran"} ${o.code} (${o.customer})`, id,
  ]);
  return amount === left;
}

export async function refund(q: Q, shopId: string, o: OrderRow) {
  if (o.paid <= 0) return;
  await q("update orders set paid=0 where id=$1", [o.id]);
  await q("insert into transactions (id, shop_id, kind, category, amount, note, order_id, auto) values ($1,$2,'keluar','Pengembalian dana',$3,$4,$5,true)", [newId(), shopId, o.paid, `Pengembalian ${o.code} (${o.customer})`, o.id]);
}
