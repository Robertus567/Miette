import "server-only";
import { dayKey, iso } from "../../core/time";
import { qtyUnit } from "../../core/format";
import { mergeNeeds, scaleRecipe, takeFefo, type NeedLine } from "../../core/stock";
import { Oops } from "../oops";
import { newId, type Q } from "../db";

export type Used = { ingredientId: string; lotId: string; qty: number };

export async function recipeNeeds(q: Q, productId: string, pieces: number): Promise<NeedLine[]> {
  const rows = await q<{ ingredient_id: string; qty: number; yield_pcs: number }>(
    "select r.ingredient_id, r.qty, p.yield_pcs from recipe_items r join products p on p.id=r.product_id where r.product_id=$1",
    [productId],
  );
  return rows.length ? scaleRecipe(rows.map((r) => ({ ingredientId: r.ingredient_id, qty: r.qty })), rows[0].yield_pcs, pieces) : [];
}

/** Kurangi bahan dengan urutan kedaluwarsa. Bila kurang, seluruh transaksi dibatalkan dengan daftar kekurangannya. */
export async function consume(q: Q, shopId: string, lists: NeedLine[][], reason: string, ref: string, by: string): Promise<Used[]> {
  const needs = mergeNeeds(lists);
  if (!needs.size) return [];
  const ids = [...needs.keys()];
  const names = await q<{ id: string; name: string; unit: string }>("select id, name, unit from ingredients where shop_id=$1 and id = any($2::text[]) order by id for update", [shopId, ids]);
  const lots = await q<{ id: string; ingredient_id: string; qty: number; expires: string | null }>(
    `select id, ingredient_id, qty, expires_on::text as expires from ingredient_lots
     where ingredient_id = any($1::text[]) and qty > 0.0001 and (expires_on is null or expires_on >= $2::date) for update`,
    [names.map((n) => n.id), dayKey(Date.now())],
  );
  const used: Used[] = [];
  const short: string[] = [];
  for (const n of names) {
    const need = needs.get(n.id)!;
    const r = takeFefo(lots.filter((l) => l.ingredient_id === n.id), need);
    if (r.short > 0.01) short.push(`${n.name} kurang ${qtyUnit(r.short, n.unit)}`);
    for (const t of r.takes) used.push({ ingredientId: n.id, lotId: t.id, qty: t.qty });
  }
  if (short.length) throw new Oops(`Bahan belum cukup: ${short.join(", ")}. Catat belanjanya di Stok Bahan dulu.`);
  for (const u of used) await q("update ingredient_lots set qty = greatest(0, qty - $2) where id=$1", [u.lotId, u.qty]);
  for (const n of names)
    await q("insert into stock_moves (id, shop_id, ingredient_id, delta, reason, ref, by_name) values ($1,$2,$3,$4,$5,$6,$7)", [newId(), shopId, n.id, -needs.get(n.id)!, reason, ref, by]);
  return used;
}

export async function giveBack(q: Q, shopId: string, used: Used[], reason: string, ref: string, by: string) {
  const total = new Map<string, number>();
  for (const u of used) {
    const back = await q("update ingredient_lots set qty = qty + $2 where id=$1 returning id", [u.lotId, u.qty]);
    if (!back.length) {
      const [alive] = await q("select id from ingredients where id=$1", [u.ingredientId]);
      if (!alive) continue;
      await q("insert into ingredient_lots (id, ingredient_id, qty) values ($1,$2,$3)", [newId(), u.ingredientId, u.qty]);
    }
    total.set(u.ingredientId, (total.get(u.ingredientId) ?? 0) + u.qty);
  }
  for (const [id, qty] of total)
    await q("insert into stock_moves (id, shop_id, ingredient_id, delta, reason, ref, by_name) values ($1,$2,$3,$4,$5,$6,$7)", [newId(), shopId, id, qty, reason, ref, by]);
}

/**
 * Ambil roti jadi dari etalase, yang batas jualnya paling dekat lebih dulu. Rotinya harus masih boleh
 * dijual saat diambil. Roti yang sudah didiskon sebelum pesanan dibuat tidak dipakai untuk harga biasa.
 */
export async function takeBread(q: Q, shopId: string, productId: string, qty: number, o: { dueAt: number; createdAt: number; keep?: Map<string, number> }) {
  const lots = await q<{ id: string; qty: number; sell_until: string }>(
    `select id, qty, sell_until from product_lots where shop_id=$1 and product_id=$2 and qty > 0 and sell_until >= $3::timestamptz
     and (discount_pct = 0 or disc_since > $4::timestamptz) order by sell_until for update`,
    [shopId, productId, iso(Math.max(Date.now(), o.dueAt)), iso(o.createdAt)],
  );
  const r = takeFefo(lots.map((l) => ({ id: l.id, qty: l.qty - (o.keep?.get(l.id) ?? 0), expires: l.sell_until })), qty);
  for (const t of r.takes) await q("update product_lots set qty = qty - $2 where id=$1", [t.id, t.qty]);
  return r;
}

export async function takeLot(q: Q, shopId: string, lotId: string, qty: number, keep = 0) {
  const [l] = await q("update product_lots set qty = qty - $3 where id=$1 and shop_id=$2 and qty - $4 >= $3 and sell_until > now() returning id", [lotId, shopId, qty, keep]);
  if (!l) throw new Oops("Roti hemat yang dipilih sudah habis atau berhenti dijual. Muat ulang untuk melihat sisanya.");
}
export const returnBread = async (q: Q, takes: { id: string; qty: number }[]) => {
  for (const t of takes) await q("update product_lots set qty = qty + $2 where id=$1", [t.id, t.qty]);
};
