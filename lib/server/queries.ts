import "server-only";
import { can } from "../core/perms";
import type { StationKey } from "../core/stations";
import type { NotifItem } from "../core/notif";
import { artSrc } from "../core/art";
import { costOf, overheadPer, type CostResult } from "../core/pricing";
import { cleanHours, type Hours } from "../core/hours";
import { discounted, freshness, suggestBake, type Fresh } from "../core/freshness";
import { loadsFor } from "../core/oven";
import { DAY, HOUR, dayKey, iso, ms, startOfDay } from "../core/time";
import type { Session } from "./auth";
import { one, q, tx } from "./db";
import { liveLots, lotTime, stepsOf, type LotRow } from "./services/lots";
import { openNeeds, replan, suggest, type Move as Replan, type Suggestion } from "./services/oven";

export const photo = (r: { image_id: string | null; art: string }) => (r.image_id ? `/api/gambar/${r.image_id}` : artSrc(r.art));

export type Shop = {
  id: string; name: string; slug: string; tagline: string; phone: string; address: string; city: string; instagram: string;
  kitchen_open: string; kitchen_close: string; hours: Hours; wage_per_hour: number; energy_per_hour: number; loss_pct: number; margin_pct: number; rent_month: number; pieces_month: number;
  disc_auto: boolean; disc_start: number; disc_from: number; disc_to: number; published_at: string | null; is_guest: boolean;
};
export async function getShop(id: string): Promise<Shop> {
  const s = (await one<Shop>("select id, name, slug, tagline, phone, address, city, instagram, kitchen_open, kitchen_close, hours, wage_per_hour, energy_per_hour, loss_pct, margin_pct, rent_month, pieces_month, disc_auto, disc_start, disc_from, disc_to, published_at, is_guest from shops where id=$1", [id]))!;
  return { ...s, hours: cleanHours(s.hours) };
}

export type MemberLite = { id: string; name: string; title: string; role: string };
export const getMembers = (shopId: string) => q<MemberLite>("select m.id, u.name, m.title, m.role from members m join users u on u.id=m.user_id where m.shop_id=$1 and m.active order by m.role desc, m.created_at, m.id", [shopId]);

export type Counts = Partial<Record<StationKey, number>>;
export async function getCounts(s: Session): Promise<Counts> {
  const r = (await one<Record<"baru" | "oven" | "garde" | "sisa" | "tugas", number>>(
    `select
      (select count(*) from orders where shop_id=$1 and status='baru')::int as baru,
      (select count(*) from batches where shop_id=$1 and ((status='rencana' and prep_start < now() + interval '15 minutes') or (status='aduk' and bake_start < now() + interval '10 minutes') or (status='panggang' and bake_end < now() + interval '1 minute')))::int as oven,
      (select count(*) from ingredients i where i.shop_id=$1 and coalesce((select sum(l.qty) from ingredient_lots l where l.ingredient_id=i.id and (l.expires_on is null or l.expires_on >= $3::date)),0) <= i.min_qty)::int as garde,
      (select count(*) from product_lots l where l.shop_id=$1 and l.qty>0 and l.sell_until <= now())::int as sisa,
      (select count(*) from tasks where shop_id=$1 and assignee_id=$2 and status<>'beres')::int as tugas`,
    [s.shopId, s.memberId, dayKey(Date.now())],
  ))!;
  return {
    comptoir: can(s, "comptoir.lihat") ? r.baru : 0, fournee: can(s, "fournee.lihat") ? r.oven : 0, garde: can(s, "garde.lihat") ? r.garde : 0,
    sisa: can(s, "sisa.kelola") ? r.sisa : 0, brigade: r.tugas,
  };
}
export const getNotifs = (memberId: string, limit = 40) => q<NotifItem>("select id, kind, title, body, href, read_at, created_at from notifications where member_id=$1 order by created_at desc, id limit $2", [memberId, limit]);

/* ---------- Biaya produk ---------- */
export type Costed = {
  id: string; name: string; category: string; image: string; price: number; yield_pcs: number; pcs_per_tray: number; labor_min: number; bake_min: number; packaging_cost: number;
  loads: number; materials: number; cost: CostResult; lines: { id: string; name: string; unit: string; qty: number; unit_cost: number }[];
};
export async function getCosts(shopId: string): Promise<Costed[]> {
  const [products, lines, rate, tray] = await Promise.all([
    q<Omit<Costed, "image" | "loads" | "materials" | "cost" | "lines"> & { art: string; image_id: string | null }>("select id, name, category, art, image_id, price, yield_pcs, pcs_per_tray, labor_min, bake_min, packaging_cost from products where shop_id=$1 and not archived order by created_at, id", [shopId]),
    q<{ product_id: string; id: string; name: string; unit: string; qty: number; unit_cost: number }>("select r.product_id, i.id, i.name, i.unit, r.qty, i.unit_cost from recipe_items r join ingredients i on i.id=r.ingredient_id where i.shop_id=$1 order by r.qty * i.unit_cost desc", [shopId]),
    one<{ wage_per_hour: number; energy_per_hour: number; loss_pct: number; rent_month: number; pieces_month: number }>("select wage_per_hour, energy_per_hour, loss_pct, rent_month, pieces_month from shops where id=$1", [shopId]),
    one<{ n: number }>("select coalesce(max(trays),1)::int as n from ovens where shop_id=$1", [shopId]),
  ]);
  return products.map((p) => {
    const mine = lines.filter((l) => l.product_id === p.id);
    const materials = mine.reduce((a, l) => a + l.qty * l.unit_cost, 0);
    const loads = loadsFor(p.yield_pcs, p.pcs_per_tray, tray!.n);
    return {
      id: p.id, name: p.name, category: p.category, image: photo(p), price: p.price, yield_pcs: p.yield_pcs, pcs_per_tray: p.pcs_per_tray, labor_min: p.labor_min, bake_min: p.bake_min, packaging_cost: p.packaging_cost,
      loads, materials, lines: mine.map((l) => ({ id: l.id, name: l.name, unit: l.unit, qty: l.qty, unit_cost: l.unit_cost })),
      cost: costOf({ materials, yield: p.yield_pcs, laborMin: p.labor_min, wagePerHour: rate!.wage_per_hour, bakeMin: p.bake_min, ovenLoads: loads, energyPerHour: rate!.energy_per_hour, packaging: p.packaging_cost, overhead: overheadPer(rate!.rent_month, rate!.pieces_month), lossPct: rate!.loss_pct }),
    };
  });
}

/* ---------- Pesanan ---------- */
export type OrderItem = { id: string; productId: string | null; name: string; image: string; qty: number; price: number; note: string; surplus: boolean; shelf: number; coming: number; late: number; missing: number };
export type Order = {
  id: string; code: string; customer: string; phone: string; note: string; due_at: string; status: "baru" | "diproses" | "siap" | "selesai" | "batal";
  source: "website" | "chat" | "manual" | "kasir"; total: number; paid: number; created_at: string; completed_at: string | null; items: OrderItem[]; tasks: { title: string; name: string | null; status: string }[];
};
export async function getOrders(shopId: string, scope: "jalan" | "riwayat"): Promise<Order[]> {
  const rows = await q<Omit<Order, "items" | "tasks">>(
    scope === "jalan"
      ? "select id, code, customer, phone, note, due_at, status, source, total, paid, created_at, completed_at from orders where shop_id=$1 and status in ('baru','diproses','siap') order by due_at, id"
      : "select id, code, customer, phone, note, due_at, status, source, total, paid, created_at, completed_at from orders where shop_id=$1 and status in ('selesai','batal') order by coalesce(completed_at, created_at) desc limit 80",
    [shopId],
  );
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [items, tasks, need] = await Promise.all([
    q<{ id: string; order_id: string; product_id: string | null; name: string; qty: number; price: number; note: string; lot_id: string | null; art: string | null; image_id: string | null }>(
      "select i.id, i.order_id, i.product_id, i.name, i.qty, i.price, i.note, i.lot_id, p.art, p.image_id from order_items i left join products p on p.id=i.product_id where i.order_id = any($1::text[]) order by i.price*i.qty desc, i.id", [ids]),
    q<{ order_id: string; title: string; name: string | null; status: string }>("select t.order_id, t.title, u.name, t.status from tasks t left join members m on m.id=t.assignee_id left join users u on u.id=m.user_id where t.order_id = any($1::text[]) order by t.created_at", [ids]),
    scope === "jalan" ? openNeeds(q, shopId) : null,
  ]);
  return rows.map((o) => ({
    ...o,
    tasks: tasks.filter((t) => t.order_id === o.id),
    items: items.filter((i) => i.order_id === o.id).map((i) => {
      const c = need?.cover.get(i.id);
      return { id: i.id, productId: i.product_id, name: i.name, image: photo({ art: i.art ?? "croissant", image_id: i.image_id }), qty: i.qty, price: i.price, note: i.note, surplus: !!i.lot_id, shelf: c?.shelf ?? 0, coming: c?.coming ?? 0, late: c?.late ?? 0, missing: c?.missing ?? 0 };
    }),
  }));
}
export type SellItem = { key: string; productId: string; lotId: string | null; name: string; category: string; image: string; price: number; was: number; stock: number; leadHours: number; until: string | null };

/**
 * Isi etalase yang benar-benar bisa dijual saat ini. Roti yang disisihkan untuk pesanan dan roti
 * yang lewat batas jual tidak dihitung. Dipakai bersama oleh kasir, formulir pesanan, dan website.
 */
export async function shelfNow(shopId: string) {
  const { cover, lots } = await openNeeds(q, shopId);
  const now = Date.now();
  const free = lots.filter((l) => ms(l.sell_until) > now).map((l) => ({ ...l, qty: l.qty - (cover.reserved.get(l.id) ?? 0) })).filter((l) => l.qty > 0);
  const normal = new Map<string, number>();
  for (const l of free) if (!l.discount_pct) normal.set(l.product_id, (normal.get(l.product_id) ?? 0) + l.qty);
  return { normal, cheap: free.filter((l) => l.discount_pct > 0), reserved: cover.reserved, booked: cover.booked };
}
/** Barang yang bisa dipilih di formulir pesanan dan kasir, termasuk roti hemat. */
export async function getSellItems(shopId: string): Promise<SellItem[]> {
  const [products, shelf] = await Promise.all([
    q<{ id: string; name: string; category: string; art: string; image_id: string | null; price: number; lead_hours: number }>("select id, name, category, art, image_id, price, lead_hours from products where shop_id=$1 and not archived order by created_at, id", [shopId]),
    shelfNow(shopId),
  ]);
  return [
    ...shelf.cheap.map((l) => ({ key: `${l.product_id}:${l.id}`, productId: l.product_id, lotId: l.id, name: l.name, category: "Roti hemat", image: photo(l), price: discounted(l.price, l.discount_pct), was: l.price, stock: l.qty, leadHours: 0, until: l.sell_until })),
    ...products.map((p) => ({ key: p.id, productId: p.id, lotId: null, name: p.name, category: p.category, image: photo(p), price: p.price, was: p.price, stock: shelf.normal.get(p.id) ?? 0, leadHours: p.lead_hours, until: null })),
  ];
}
/** Uang yang diterima satu orang hari ini, dipisah menurut cara bayarnya. */
export async function getMyCash(shopId: string, memberId: string) {
  const rows = await q<{ method: string; kind: string; n: number; total: number }>(
    "select method, kind, count(*)::int as n, sum(amount)::int as total from transactions where shop_id=$1 and by_id=$2 and order_id is not null and at >= $3::timestamptz group by method, kind", [shopId, memberId, iso(startOfDay(Date.now()))]);
  const of = (m: string) => rows.filter((r) => r.method === m).reduce((a, r) => a + (r.kind === "masuk" ? r.total : -r.total), 0);
  return { n: rows.filter((r) => r.kind === "masuk").reduce((a, r) => a + r.n, 0), tunai: of("tunai"), qris: of("QRIS"), transfer: of("transfer") };
}
export type MyCash = Awaited<ReturnType<typeof getMyCash>>;

/* ---------- Oven ---------- */
export type Batch = {
  id: string; product_id: string; name: string; image: string; oven_id: string | null; oven: string | null; qty: number; trays: number; pcs_per_tray: number; bake_temp: number; bake_min: number;
  prep_start: string; prep_min: number; bake_start: string; bake_end: string; ready_at: string; due_at: string | null; status: "rencana" | "aduk" | "panggang" | "selesai"; overnight: boolean; assignee_id: string | null; assignee: string | null; good_qty: number | null;
};
export async function getBatches(shopId: string, from: number, to: number): Promise<Batch[]> {
  const rows = await q<Omit<Batch, "image"> & { art: string; image_id: string | null }>(
    `select b.id, b.product_id, p.name, p.art, p.image_id, b.oven_id, o.name as oven, b.qty, b.trays, p.pcs_per_tray, p.bake_temp, p.bake_min, b.prep_start, p.prep_min, b.bake_start, b.bake_end, b.ready_at, b.due_at, b.status, b.overnight, b.assignee_id, u.name as assignee, b.good_qty
     from batches b join products p on p.id=b.product_id left join ovens o on o.id=b.oven_id left join members m on m.id=b.assignee_id left join users u on u.id=m.user_id
     where b.shop_id=$1 and b.status<>'batal' and ((b.bake_end >= $2::timestamptz and b.prep_start < $3::timestamptz) or b.status in ('aduk','panggang') or (b.status='rencana' and b.bake_end < $2::timestamptz)) order by b.bake_start, b.id`,
    [shopId, iso(from), iso(to)],
  );
  return rows.map(({ art, image_id, ...r }) => ({ ...r, image: photo({ art, image_id }) }));
}
export type Oven = { id: string; name: string; trays: number };
export const getOvens = (shopId: string) => q<Oven>("select id, name, trays from ovens where shop_id=$1 order by created_at, id", [shopId]);
export const getSuggestions = (shopId: string): Promise<Suggestion[]> => tx((t) => suggest(t, shopId));
export const getReplan = (shopId: string): Promise<Replan[]> => tx((t) => replan(t, shopId));

/* ---------- Etalase dan produk ---------- */
export type Lot = {
  id: string; product_id: string; name: string; image: string; qty: number; made_qty: number; baked_at: string; best_until: string; sell_until: string; discount_pct: number; manual: boolean;
  price: number; now: number; state: Fresh; ratio: number; reserved: number; next: { at: string; price: number } | null; material: number;
};
export async function getLots(shopId: string): Promise<Lot[]> {
  const [{ cover }, live] = await Promise.all([openNeeds(q, shopId), liveLots(q, shopId)]);
  const now = Date.now();
  return live.lots.map((l: LotRow) => {
    const f = freshness(lotTime(l), now, live.rule);
    const up = live.rule.auto && !l.disc_manual ? stepsOf(l, live.rule).find((x) => x.from > now) : undefined;
    return {
      id: l.id, product_id: l.product_id, name: l.name, image: photo(l), qty: l.qty, made_qty: l.made_qty, baked_at: l.baked_at, best_until: l.best_until, sell_until: l.sell_until, discount_pct: l.discount_pct, manual: l.disc_manual,
      price: l.price, now: l.discount_pct ? discounted(l.price, l.discount_pct) : l.price, state: f.state, ratio: f.ratio, reserved: cover.reserved.get(l.id) ?? 0, next: up ? { at: iso(up.from), price: up.price } : null, material: l.material,
    };
  });
}
export type Product = {
  id: string; name: string; category: string; description: string; price: number; art: string; image_id: string | null; yield_pcs: number; pcs_per_tray: number; prep_min: number; bake_min: number; cool_min: number; chill_ok: boolean; bake_temp: number;
  labor_min: number; packaging_cost: number; shelf_hours: number; sell_gap: number | null; discountable: boolean; lead_hours: number; visible: boolean; stock: number; recipe: { ingredientId: string; qty: number }[];
};
export async function getProducts(shopId: string): Promise<Product[]> {
  const [rows, rec] = await Promise.all([
    q<Omit<Product, "recipe">>(
      `select p.id, p.name, p.category, p.description, p.price, p.art, p.image_id, p.yield_pcs, p.pcs_per_tray, p.prep_min, p.bake_min, p.cool_min, p.chill_ok, p.bake_temp, p.labor_min, p.packaging_cost, p.shelf_hours, p.sell_gap, p.discountable, p.lead_hours, p.visible,
        coalesce((select sum(l.qty) from product_lots l where l.product_id=p.id and l.sell_until>now()),0)::int as stock from products p where p.shop_id=$1 and not p.archived order by p.created_at, p.id`, [shopId]),
    q<{ product_id: string; ingredient_id: string; qty: number }>("select r.product_id, r.ingredient_id, r.qty from recipe_items r join products p on p.id=r.product_id where p.shop_id=$1 order by r.qty desc", [shopId]),
  ]);
  return rows.map((p) => ({ ...p, recipe: rec.filter((r) => r.product_id === p.id).map((r) => ({ ingredientId: r.ingredient_id, qty: r.qty })) }));
}

/* ---------- Bahan ---------- */
export type Ingredient = { id: string; name: string; category: string; unit: string; min_qty: number; unit_cost: number; stock: number; expired: number; next_expiry: string | null; used7: number; lots: { qty: number; expires: string | null }[] };
export async function getIngredients(shopId: string): Promise<Ingredient[]> {
  const today = dayKey(Date.now());
  const [rows, lots, used] = await Promise.all([
    q<{ id: string; name: string; category: string; unit: string; min_qty: number; unit_cost: number }>("select id, name, category, unit, min_qty, unit_cost from ingredients where shop_id=$1 order by category, name", [shopId]),
    q<{ ingredient_id: string; qty: number; expires: string | null }>("select l.ingredient_id, l.qty, l.expires_on::text as expires from ingredient_lots l join ingredients i on i.id=l.ingredient_id where i.shop_id=$1 and l.qty>0.0001 order by l.expires_on nulls last", [shopId]),
    q<{ ingredient_id: string; n: number }>("select ingredient_id, sum(-delta)::float8 as n from stock_moves where shop_id=$1 and delta<0 and reason like 'Adonan%' and at > now() - interval '7 days' group by ingredient_id", [shopId]),
  ]);
  return rows.map((r) => {
    const mine = lots.filter((l) => l.ingredient_id === r.id);
    const good = mine.filter((l) => !l.expires || l.expires >= today);
    return {
      ...r, stock: good.reduce((a, l) => a + l.qty, 0), expired: mine.filter((l) => l.expires && l.expires < today).reduce((a, l) => a + l.qty, 0),
      next_expiry: good.find((l) => l.expires)?.expires ?? null, used7: used.find((u) => u.ingredient_id === r.id)?.n ?? 0, lots: mine.map((l) => ({ qty: l.qty, expires: l.expires })),
    };
  });
}
export type Move = { id: string; name: string; unit: string; delta: number; reason: string; by_name: string; at: string };
export const getMoves = (shopId: string) => q<Move>("select m.id, i.name, i.unit, m.delta, m.reason, m.by_name, m.at from stock_moves m join ingredients i on i.id=m.ingredient_id where m.shop_id=$1 order by m.at desc, m.id limit 60", [shopId]);

/* ---------- Uang ---------- */
export type Trx = { id: string; kind: "masuk" | "keluar"; category: string; amount: number; note: string; auto: boolean; at: string; order_id: string | null };
export const getTrx = (shopId: string, from: number) => q<Trx>("select id, kind, category, amount, note, auto, at, order_id from transactions where shop_id=$1 and at >= $2::timestamptz order by at desc, id", [shopId, iso(from)]);
export const getUnpaid = async (shopId: string) => (await one<{ n: number; total: number }>("select count(*)::int as n, coalesce(sum(total-paid),0)::int as total from orders where shop_id=$1 and status<>'batal' and paid<total", [shopId]))!;

export const getMuted = async (memberId: string) => (await one<{ muted: string[] }>("select muted from members where id=$1", [memberId]))?.muted ?? [];

/* ---------- Tugas ---------- */
export type Task = { id: string; title: string; detail: string; status: "antre" | "jalan" | "beres"; due_at: string | null; done_at: string | null; assignee_id: string | null; assignee: string | null; batch_id: string | null; order_id: string | null; order_code: string | null; by: string | null };
export const getTasks = (shopId: string, only: string | null) =>
  q<Task>(
    `select t.id, t.title, t.detail, t.status, t.due_at, t.done_at, t.assignee_id, u.name as assignee, t.batch_id, t.order_id, o.code as order_code, cu.name as by
     from tasks t left join members m on m.id=t.assignee_id left join users u on u.id=m.user_id left join orders o on o.id=t.order_id left join members cm on cm.id=t.created_by left join users cu on cu.id=cm.user_id
     where t.shop_id=$1 and ($2::text is null or t.assignee_id=$2) and (t.status<>'beres' or t.done_at > now() - interval '3 days') order by (t.status='beres'), t.due_at nulls last, t.created_at, t.id limit 200`,
    [shopId, only],
  );
export type MemberFull = { id: string; name: string; username: string | null; email: string | null; title: string; role: string; perms: string[]; active: boolean; open: number; done7: number };
export const getTeam = (shopId: string) =>
  q<MemberFull>(
    `select m.id, u.name, u.username, u.email, m.title, m.role, m.perms, m.active,
      (select count(*) from tasks t where t.assignee_id=m.id and t.status<>'beres')::int as open, (select count(*) from tasks t where t.assignee_id=m.id and t.status='beres' and t.done_at > now() - interval '7 days')::int as done7
     from members m join users u on u.id=m.user_id where m.shop_id=$1 order by m.role desc, m.created_at, m.id`, [shopId]);

/* ---------- Roti sisa ---------- */
export type Advice = { id: string; name: string; image: string; sold: number; left: number; advice: number };
export type RescueSum = { action: string; n: number; value: number };
export async function getLeftovers(shopId: string) {
  const [list, log, sums] = await Promise.all([
    getLots(shopId),
    q<{ id: string; name: string; qty: number; action: string; note: string; at: string }>("select id, name, qty, action, note, at from rescues where shop_id=$1 order by at desc, id limit 30", [shopId]),
    q<RescueSum>("select action, sum(qty)::int as n, sum(value)::int as value from rescues where shop_id=$1 and at > now() - interval '30 days' group by action", [shopId]),
  ]);
  return { list, log, sums };
}
/** Saran jumlah untuk mengisi etalase, dari penjualan dan sisa 14 hari terakhir. */
export async function getAdvice(shopId: string): Promise<Advice[]> {
  const days = (sql: string) => q<{ product_id: string; n: number }>(sql, [shopId]);
  const [products, sold, lost] = await Promise.all([
    q<{ id: string; name: string; art: string; image_id: string | null; pcs_per_tray: number }>("select id, name, art, image_id, pcs_per_tray from products where shop_id=$1 and not archived order by created_at, id", [shopId]),
    days("select i.product_id, sum(i.qty)::int as n from order_items i join orders o on o.id=i.order_id where o.shop_id=$1 and o.status='selesai' and o.completed_at > now() - interval '14 days' and i.lot_id is null and i.product_id is not null group by i.product_id"),
    days("select product_id, sum(qty)::int as n from rescues where shop_id=$1 and at > now() - interval '14 days' and action<>'gagal' and product_id is not null group by product_id"),
  ]);
  const per = (l: { product_id: string; n: number }[], id: string) => (l.find((x) => x.product_id === id)?.n ?? 0) / 14;
  return products.flatMap((p) => { const s = per(sold, p.id), left = per(lost, p.id); return s > 0 ? [{ id: p.id, name: p.name, image: photo(p), sold: s, left, advice: suggestBake(s, left, p.pcs_per_tray) }] : []; }).sort((a, b) => b.sold - a.sold);
}

/* ---------- Ringkasan ---------- */
export async function getToday(s: Session) {
  const now = Date.now(), t0 = startOfDay(now);
  const see = (p: Parameters<typeof can>[1]) => can(s, p);
  const [orders, batches, tasks, money, shelf, low, plan] = await Promise.all([
    see("comptoir.lihat") ? getOrders(s.shopId, "jalan") : [],
    see("fournee.lihat") ? getBatches(s.shopId, now - 2 * HOUR, t0 + DAY) : [],
    getTasks(s.shopId, s.memberId),
    see("caisse.lihat") ? one<{ masuk: number; keluar: number }>("select coalesce(sum(amount) filter (where kind='masuk'),0)::int as masuk, coalesce(sum(amount) filter (where kind='keluar'),0)::int as keluar from transactions where shop_id=$1 and at >= $2::timestamptz", [s.shopId, iso(t0)]) : null,
    see("vitrine.lihat") ? getLots(s.shopId) : [],
        see("garde.lihat") ? getIngredients(s.shopId).then((x) => x.filter((i) => i.stock <= i.min_qty)) : [],
    see("fournee.kelola") ? getReplan(s.shopId) : [],
  ]);
  const live = shelf.filter((l) => ms(l.sell_until) > now);
  return {
    orders, batches: batches.filter((b) => b.status !== "selesai"), tasks: tasks.filter((t) => t.status !== "beres" && !t.batch_id), money, replan: plan.length,
    shelf: live.reduce((a, l) => a + l.qty, 0), cheap: live.filter((l) => l.discount_pct).reduce((a, l) => a + l.qty, 0), stopped: shelf.filter((l) => ms(l.sell_until) <= now), low: low.map((i) => ({ id: i.id, name: i.name, stock: i.stock, unit: i.unit })),
  };
}
export type Today = Awaited<ReturnType<typeof getToday>>;

/* ---------- Pelacakan untuk pembeli ---------- */
/** Hanya mengembalikan yang boleh dilihat siapa pun yang memegang kodenya: tanpa nomor, alamat, dan nama belakang. */
export async function trackOrder(shopId: string, code: string) {
  if (!/^[A-Z0-9-]{4,20}$/i.test(code)) return null;
  const o = await one<{ id: string; code: string; customer: string; status: string; due_at: string; total: number; paid: number }>("select id, code, customer, status, due_at, total, paid from orders where shop_id=$1 and code=$2", [shopId, code.toUpperCase()]);
  if (!o) return null;
  const [items, bake] = await Promise.all([
    q<{ name: string; qty: number; price: number }>("select name, qty, price from order_items where order_id=$1 order by id", [o.id]),
    one<{ n: number }>("select count(*)::int as n from batches b where b.shop_id=$1 and b.status in ('panggang','selesai') and b.bake_end between $3::timestamptz - interval '20 hours' and $3::timestamptz and b.product_id in (select product_id from order_items where order_id=$2)", [shopId, o.id, o.due_at]),
  ]);
  return { ...o, customer: o.customer.split(" ")[0], items, baking: o.status === "diproses" && (bake?.n ?? 0) > 0 };
}

/* ---------- Website ---------- */
export const getSite = async (shopId: string) => (await one<{ site_draft: unknown; site_live: unknown }>("select site_draft, site_live from shops where id=$1", [shopId]))!;
