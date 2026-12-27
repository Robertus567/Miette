import "server-only";
import { coverage, type Cover, type NeedItem } from "../../core/coverage";
import { HOUR, MIN, clock, dayKey, iso, ms, when } from "../../core/time";
import { planLoads, TURNOVER, type Demand, type Load, type OvenSpec } from "../../core/oven";
import { Oops } from "../oops";
import { newId, type Q } from "../db";
import { checkIngredients, notify } from "../notify";
import { consume, giveBack, recipeNeeds, type Used } from "./stock";

export type Spec = { id: string; name: string; pcs_per_tray: number; prep_min: number; proof_min: number; bake_min: number; cool_min: number; shelf_hours: number };
const SPEC = "id, name, pcs_per_tray, prep_min, proof_min, bake_min, cool_min, shelf_hours";
const toSpec = (p: Spec) => ({ pcsPerTray: p.pcs_per_tray, prepMin: p.prep_min, proofMin: p.proof_min, bakeMin: p.bake_min, coolMin: p.cool_min });

async function kitchen(q: Q, shopId: string) {
  const [s] = await q<{ kitchen_open: string; kitchen_close: string }>("select kitchen_open, kitchen_close from shops where id=$1", [shopId]);
  const ovens = await q<OvenSpec>("select id, name, trays from ovens where shop_id=$1 order by created_at, id", [shopId]);
  const active = await q<{ id: string; product_id: string; oven_id: string; qty: number; bake_start: string; bake_end: string; ready_at: string }>(
    "select id, product_id, oven_id, qty, bake_start, bake_end, ready_at from batches where shop_id=$1 and status in ('rencana','aduk','panggang')",
    [shopId],
  );
  return {
    k: { open: s.kitchen_open, close: s.kitchen_close, now: Date.now() },
    ovens,
    active,
    busy: active.map((b) => ({ ovenId: b.oven_id, start: ms(b.bake_start), end: ms(b.bake_end) })),
  };
}

/** Pesanan terbuka dibandingkan dengan etalase dan jadwal yang sudah ada. */
export async function openNeeds(q: Q, shopId: string, extra: NeedItem[] = []) {
  const items = await q<{ id: string; order_id: string; product_id: string; qty: number; due_at: string }>(
    `select i.id, i.order_id, i.product_id, i.qty, o.due_at from order_items i join orders o on o.id=i.order_id
     where o.shop_id=$1 and o.status in ('baru','diproses') and i.lot_id is null and i.product_id is not null and o.due_at > now() - interval '12 hours'`,
    [shopId],
  );
  const lots = await q<{ product_id: string; qty: number; best_until: string }>("select product_id, qty, best_until from product_lots where shop_id=$1 and qty>0 and best_until > now() and discount_pct = 0", [shopId]);
  const batches = await q<{ product_id: string; qty: number; ready_at: string; shelf_hours: number }>(
    "select b.product_id, b.qty, b.ready_at, p.shelf_hours from batches b join products p on p.id=b.product_id where b.shop_id=$1 and b.status in ('rencana','aduk','panggang')",
    [shopId],
  );
  const needs: NeedItem[] = [...items.map((i) => ({ id: i.id, orderId: i.order_id, productId: i.product_id, qty: i.qty, dueAt: ms(i.due_at) })), ...extra];
  const cover = coverage(
    needs,
    lots.map((l) => ({ productId: l.product_id, qty: l.qty, bestUntil: ms(l.best_until) })),
    // Toleransi 18 jam: roti yang sengaja dipanggang malam sebelumnya untuk pesanan pagi tetap dihitung.
    batches.map((b) => ({ productId: b.product_id, qty: b.qty, readyAt: ms(b.ready_at), freshUntil: ms(b.ready_at) + Math.max(18, b.shelf_hours) * HOUR })),
  );
  return { needs, cover };
}

export type Suggestion = Load & { name: string; oven: string; orders: number };

/** Usulan jadwal: kebutuhan produk yang sama pada hari yang sama digabung menjadi satu fournée. */
export async function suggest(q: Q, shopId: string): Promise<Suggestion[]> {
  const { needs, cover } = await openNeeds(q, shopId);
  const open = needs.filter((n) => (cover.get(n.id)?.missing ?? 0) > 0);
  if (!open.length) return [];
  const { k, ovens, busy } = await kitchen(q, shopId);
  const specs = await q<Spec>(`select ${SPEC} from products where shop_id=$1`, [shopId]);
  const group = new Map<string, Demand & { orders: Set<string> }>();
  for (const n of open) {
    const p = specs.find((s) => s.id === n.productId);
    if (!p) continue;
    const dueAt = Math.max(n.dueAt, k.now);
    const key = `${n.productId}|${dayKey(dueAt)}`;
    const g = group.get(key);
    const miss = cover.get(n.id)!.missing;
    if (g) {
      g.qty += miss;
      g.dueAt = Math.min(g.dueAt, dueAt);
      g.orders.add(n.orderId);
    } else group.set(key, { key, productId: n.productId, qty: miss, dueAt, spec: toSpec(p), orders: new Set([n.orderId]) });
  }
  return planLoads([...group.values()], ovens, busy, k).map((l) => ({
    ...l,
    name: specs.find((s) => s.id === l.productId)!.name,
    oven: ovens.find((o) => o.id === l.ovenId)!.name,
    orders: group.get(l.key)!.orders.size,
  }));
}

/** Dipakai website toko: sanggupkah dapur menyelesaikan barang ini pada jam yang diminta? */
export async function feasible(q: Q, shopId: string, items: { productId: string; qty: number }[], dueAt: number): Promise<{ ok: true } | { ok: false; readyAt: number | null }> {
  const extra = items.map((i, n) => ({ id: `baru-${n}`, orderId: "baru", productId: i.productId, qty: i.qty, dueAt }));
  const { needs, cover } = await openNeeds(q, shopId, extra);
  if (extra.every((e) => cover.get(e.id)!.missing === 0)) return { ok: true };
  const { k, ovens, busy } = await kitchen(q, shopId);
  if (!ovens.length) return { ok: false, readyAt: null };
  const specs = await q<Spec>(`select ${SPEC} from products where shop_id=$1`, [shopId]);
  const demands: Demand[] = [];
  for (const n of needs) {
    const p = specs.find((s) => s.id === n.productId);
    const miss = cover.get(n.id)!.missing;
    if (p && miss) demands.push({ key: n.id, productId: n.productId, qty: miss, dueAt: Math.max(n.dueAt, k.now), spec: toSpec(p) });
  }
  const mine = planLoads(demands, ovens, busy, k).filter((l) => l.key.startsWith("baru-"));
  if (!mine.some((l) => l.late)) return { ok: true };
  return { ok: false, readyAt: Math.max(...mine.map((l) => l.readyAt)) };
}

/** Cari celah untuk panggangan tambahan (mengisi etalase). */
export async function findSlot(q: Q, shopId: string, productId: string, qty: number, readyBy: number): Promise<Suggestion[]> {
  const [p] = await q<Spec>(`select ${SPEC} from products where id=$1 and shop_id=$2 and not archived`, [productId, shopId]);
  if (!p) throw new Oops("Pilih produk yang mau dipanggang.");
  const { k, ovens, busy } = await kitchen(q, shopId);
  if (!ovens.length) throw new Oops("Belum ada oven. Tambahkan dulu di Pengaturan.");
  return planLoads([{ key: "etalase", productId, qty, dueAt: readyBy + 15 * MIN, spec: toSpec(p) }], ovens, busy, k).map((l) => ({ ...l, name: p.name, oven: ovens.find((o) => o.id === l.ovenId)!.name, orders: 0 }));
}

type NewBatch = Pick<Load, "productId" | "ovenId" | "qty" | "trays" | "prepStart" | "bakeStart" | "bakeEnd" | "readyAt" | "overnight">;

export async function addBatches(q: Q, shopId: string, list: NewBatch[], assignee: string | null, actor: { memberId: string }) {
  const names = await q<{ id: string; name: string }>("select id, name from products where shop_id=$1", [shopId]);
  for (const b of list) {
    const id = newId();
    await q(
      `insert into batches (id, shop_id, product_id, oven_id, qty, trays, prep_start, bake_start, bake_end, ready_at, overnight, assignee_id)
       values ($1,$2,$3,$4,$5,$6,$7::timestamptz,$8::timestamptz,$9::timestamptz,$10::timestamptz,$11,$12)`,
      [id, shopId, b.productId, b.ovenId, b.qty, b.trays, iso(b.prepStart), iso(b.bakeStart), iso(b.bakeEnd), iso(b.readyAt), b.overnight, assignee],
    );
    if (assignee) await batchTask(q, shopId, id, names.find((n) => n.id === b.productId)?.name ?? "Roti", b.qty, b.prepStart, b.bakeEnd, assignee, actor.memberId);
  }
}

async function batchTask(q: Q, shopId: string, batchId: string, name: string, qty: number, start: number, end: number, assignee: string, by: string) {
  const id = newId();
  await q("insert into tasks (id, shop_id, title, detail, batch_id, assignee_id, created_by, due_at) values ($1,$2,$3,$4,$5,$6,$7,$8::timestamptz)", [
    id, shopId, `Panggang ${qty} ${name}`, `Mulai mengaduk ${when(start).toLowerCase()}`, batchId, assignee, by, iso(end),
  ]);
  await notify(q, shopId, [{ kind: "tugas_baru", to: assignee, except: by, title: `Tugas baru: panggang ${qty} ${name}`, body: `Mulai mengaduk ${when(start).toLowerCase()}, angkat pukul ${clock(end)}.`, href: "/dapur/brigade", dedupe: `tugas:${id}` }]);
}

type BatchRow = { id: string; product_id: string; oven_id: string; qty: number; trays: number; status: string; used: Used[]; assignee_id: string | null; name: string; bake_min: number; cool_min: number; prep_min: number; proof_min: number; shelf_hours: number; pcs_per_tray: number; bake_start: string; prep_start: string };
async function lockBatch(q: Q, shopId: string, id: string): Promise<BatchRow> {
  const [b] = await q<BatchRow>(
    `select b.id, b.product_id, b.oven_id, b.qty, b.trays, b.status, b.used, b.assignee_id, b.bake_start, b.prep_start,
      p.name, p.bake_min, p.cool_min, p.prep_min, p.proof_min, p.shelf_hours, p.pcs_per_tray
     from batches b join products p on p.id=b.product_id where b.id=$1 and b.shop_id=$2 for update of b`,
    [id, shopId],
  );
  if (!b) throw new Oops("Jadwal ini sudah tidak ada.");
  return b;
}

async function assertFree(q: Q, shopId: string, ovenId: string, start: number, end: number, except: string) {
  const [hit] = await q<{ name: string; bake_start: string; bake_end: string }>(
    `select p.name, b.bake_start, b.bake_end from batches b join products p on p.id=b.product_id
     where b.shop_id=$1 and b.oven_id=$2 and b.id<>$3 and b.status in ('rencana','aduk','panggang')
       and b.bake_start < $5::timestamptz and b.bake_end > $4::timestamptz limit 1`,
    [shopId, ovenId, except, iso(start - TURNOVER), iso(end + TURNOVER)],
  );
  if (hit) throw new Oops(`Oven sedang dipakai ${hit.name} pukul ${clock(hit.bake_start)} sampai ${clock(hit.bake_end)}. Beri jeda minimal 5 menit.`);
}

export async function rescheduleBatch(q: Q, shopId: string, id: string, ovenId: string, bakeStart: number, qty: number) {
  const b = await lockBatch(q, shopId, id);
  if (!["rencana", "aduk"].includes(b.status)) throw new Oops("Roti yang sudah masuk oven tidak bisa digeser.");
  if (b.status === "aduk" && qty !== b.qty) throw new Oops("Adonan sudah dibuat, jadi jumlahnya tidak bisa diubah lagi.");
  const [oven] = await q<{ trays: number; name: string }>("select trays, name from ovens where id=$1 and shop_id=$2", [ovenId, shopId]);
  if (!oven) throw new Oops("Oven tidak ditemukan.");
  const trays = Math.ceil(qty / b.pcs_per_tray);
  if (trays > oven.trays) throw new Oops(`${qty} buah butuh ${trays} loyang, sedangkan ${oven.name} hanya muat ${oven.trays}.`);
  const end = bakeStart + b.bake_min * MIN;
  await assertFree(q, shopId, ovenId, bakeStart, end, id);
  const prep = b.status === "aduk" ? ms(b.prep_start) : bakeStart - (b.prep_min + b.proof_min) * MIN;
  if (b.status === "rencana" && prep < Date.now() - 5 * MIN) throw new Oops(`Untuk masuk oven ${when(bakeStart).toLowerCase()}, adonan harus mulai ${when(prep).toLowerCase()}. Waktunya sudah lewat.`);
  await q("update batches set oven_id=$2, qty=$3, trays=$4, prep_start=$5::timestamptz, bake_start=$6::timestamptz, bake_end=$7::timestamptz, ready_at=$8::timestamptz, overnight=false where id=$1", [id, ovenId, qty, trays, iso(prep), iso(bakeStart), iso(end), iso(end + b.cool_min * MIN)]);
  await q("update tasks set due_at=$2::timestamptz, title=$3 where batch_id=$1 and status<>'beres'", [id, iso(end), `Panggang ${qty} ${b.name}`]);
}

export async function assignBatch(q: Q, shopId: string, id: string, memberId: string | null, by: string) {
  const b = await lockBatch(q, shopId, id);
  if (["selesai", "batal"].includes(b.status)) throw new Oops("Jadwal ini sudah selesai.");
  if (b.assignee_id === memberId) return;
  await q("update batches set assignee_id=$2 where id=$1", [id, memberId]);
  await q("delete from tasks where batch_id=$1 and status<>'beres'", [id]);
  if (memberId) {
    await batchTask(q, shopId, id, b.name, b.qty, ms(b.prep_start), ms(b.bake_start) + b.bake_min * MIN, memberId, by);
    if (b.status !== "rencana") await q("update tasks set status='jalan' where batch_id=$1", [id]);
  }
}

export async function startMixing(q: Q, shopId: string, id: string, by: string) {
  const b = await lockBatch(q, shopId, id);
  if (b.status !== "rencana") throw new Oops("Adonan ini sudah dimulai.");
  const used = await consume(q, shopId, [await recipeNeeds(q, b.product_id, b.qty)], `Adonan ${b.qty} ${b.name}`, id, by);
  await q("update batches set status='aduk', used=$2::text::jsonb where id=$1", [id, JSON.stringify(used)]);
  await q("update tasks set status='jalan' where batch_id=$1 and status='antre'", [id]);
  await checkIngredients(q, shopId);
}

export async function putInOven(q: Q, shopId: string, id: string) {
  const b = await lockBatch(q, shopId, id);
  if (b.status !== "aduk") throw new Oops("Adonannya belum dibuat atau sudah masuk oven.");
  const [other] = await q<{ name: string }>("select p.name from batches b join products p on p.id=b.product_id where b.shop_id=$1 and b.oven_id=$2 and b.status='panggang' limit 1", [shopId, b.oven_id]);
  if (other) throw new Oops(`Oven masih berisi ${other.name}. Angkat dulu sebelum memasukkan yang baru.`);
  const now = Date.now();
  const end = now + b.bake_min * MIN;
  await q("update batches set status='panggang', bake_start=$2::timestamptz, bake_end=$3::timestamptz, ready_at=$4::timestamptz where id=$1", [id, iso(now), iso(end), iso(end + b.cool_min * MIN)]);
}

export async function finishBatch(q: Q, shopId: string, id: string, good: number, by: { memberId: string; name: string }) {
  const b = await lockBatch(q, shopId, id);
  if (b.status !== "panggang") throw new Oops("Roti ini tidak sedang di dalam oven.");
  if (good < 0 || good > b.qty) throw new Oops(`Jumlah yang layak jual antara 0 dan ${b.qty}.`);
  const now = Date.now();
  await q("update batches set status='selesai', good_qty=$2, bake_end=$3::timestamptz, ready_at=$4::timestamptz, finished_at=now() where id=$1", [id, good, iso(now), iso(now + b.cool_min * MIN)]);
  if (good > 0)
    await q("insert into product_lots (id, shop_id, product_id, batch_id, qty, made_qty, baked_at, best_until) values ($1,$2,$3,$4,$5,$5,$6::timestamptz,$7::timestamptz)", [newId(), shopId, b.product_id, id, good, iso(now), iso(now + b.shelf_hours * HOUR)]);
  if (good < b.qty) await q("insert into rescues (id, shop_id, product_id, name, qty, action, note) values ($1,$2,$3,$4,$5,'gagal','Tidak layak jual saat diangkat')", [newId(), shopId, b.product_id, b.name, b.qty - good]);
  await q("update tasks set status='beres', done_at=now() where batch_id=$1 and status<>'beres'", [id]);
  await notify(q, shopId, [{ kind: "oven_selesai", title: `${good} ${b.name} keluar dari oven`, body: `Diangkat oleh ${by.name} pukul ${clock(now)}. Sudah masuk Vitrine.`, href: "/dapur/vitrine", dedupe: `selesai:${id}`, except: by.memberId }]);
  await announceCovered(q, shopId);
}

/** Beri tahu bila semua roti untuk sebuah pesanan sudah tersedia di etalase. */
async function announceCovered(q: Q, shopId: string) {
  const { needs, cover } = await openNeeds(q, shopId);
  const byOrder = new Map<string, Cover[]>();
  for (const n of needs) byOrder.set(n.orderId, [...(byOrder.get(n.orderId) ?? []), cover.get(n.id)!]);
  const full = [...byOrder].filter(([, c]) => c.every((x) => !x.missing && !x.coming)).map(([id]) => id);
  if (!full.length) return;
  const rows = await q<{ id: string; code: string; customer: string; due_at: string }>("select id, code, customer, due_at from orders where id = any($1::text[]) and status='diproses'", [full]);
  await notify(q, shopId, rows.map((o) => ({ kind: "pesanan_cukup" as const, title: `Roti untuk ${o.customer} sudah lengkap`, body: `${o.code} bisa dibungkus sekarang. Diambil ${when(o.due_at).toLowerCase()}.`, href: `/dapur/comptoir?pesanan=${o.id}`, dedupe: `cukup:${o.id}` })));
}

export async function cancelBatch(q: Q, shopId: string, id: string, restore: boolean, by: string) {
  const b = await lockBatch(q, shopId, id);
  if (["selesai", "batal"].includes(b.status)) throw new Oops("Jadwal ini sudah selesai.");
  if (b.status === "aduk" && restore) await giveBack(q, shopId, b.used, `Batal: adonan ${b.name}`, id, by);
  if (b.status === "panggang" || (b.status === "aduk" && !restore))
    await q("insert into rescues (id, shop_id, product_id, name, qty, action, note) values ($1,$2,$3,$4,$5,'gagal','Adonan dibatalkan')", [newId(), shopId, b.product_id, b.name, b.qty]);
  await q("update batches set status='batal' where id=$1", [id]);
  await q("delete from tasks where batch_id=$1 and status<>'beres'", [id]);
}
