import "server-only";
import { coverage, type Cover, type NeedItem } from "../../core/coverage";
import { HOUR, MIN, clock, dayKey, iso, ms, whenIn } from "../../core/time";
import { sellLifeHours } from "../../core/freshness";
import { findClashes, planLoads, TURNOVER, type BakeSpec, type Busy, type Demand, type Load, type OvenSpec } from "../../core/oven";
import { Oops } from "../oops";
import { newId, type Q } from "../db";
import { checkIngredients, notify } from "../notify";
import { liveLots, sellLimit } from "./lots";
import { consume, giveBack, recipeNeeds, type Used } from "./stock";

export type Spec = { id: string; name: string; pcs_per_tray: number; prep_min: number; bake_min: number; cool_min: number; chill_ok: boolean; shelf_hours: number; sell_gap: number | null };
const SPEC = "id, name, pcs_per_tray, prep_min, bake_min, cool_min, chill_ok, shelf_hours, sell_gap";
const toSpec = (p: Spec): BakeSpec => ({ pcsPerTray: p.pcs_per_tray, prepMin: p.prep_min, bakeMin: p.bake_min, afterMin: p.cool_min, chill: p.chill_ok, sellHours: sellLifeHours(p.shelf_hours, p.sell_gap) });

async function kitchen(q: Q, shopId: string, skip: string[] = []) {
  const now = Date.now();
  const [s] = await q<{ kitchen_open: string; kitchen_close: string }>("select kitchen_open, kitchen_close from shops where id=$1", [shopId]);
  const ovens = await q<OvenSpec>("select id, name, trays from ovens where shop_id=$1 order by created_at, id", [shopId]);
  const active = await q<{ id: string; name: string; oven_id: string | null; status: string; bake_start: string; bake_end: string }>(
    "select b.id, p.name, b.oven_id, b.status, b.bake_start, b.bake_end from batches b join products p on p.id=b.product_id where b.shop_id=$1 and b.status in ('rencana','aduk','panggang')",
    [shopId],
  );
  return {
    k: { open: s.kitchen_open, close: s.kitchen_close, now },
    ovens,
    // Yang belum masuk oven padahal jamnya sudah lewat tetap akan memakai oven sebentar lagi.
    busy: active.filter((b) => b.oven_id && !skip.includes(b.id)).map((b): Busy => {
      const start = ms(b.bake_start), end = ms(b.bake_end);
      if (b.status === "panggang") return { ovenId: b.oven_id!, start, end: Math.max(end, now + 2 * MIN), label: b.name };
      const lag = Math.max(0, now - start);
      return { ovenId: b.oven_id!, start: start + lag, end: end + lag, label: b.name };
    }),
  };
}

/** Pesanan terbuka dibandingkan dengan etalase dan jadwal yang sudah ada. */
export async function openNeeds(q: Q, shopId: string, extra: NeedItem[] = [], exceptOrder = "") {
  const items = await q<{ id: string; order_id: string; product_id: string; qty: number; due_at: string; created_at: string }>(
    `select i.id, i.order_id, i.product_id, i.qty, o.due_at, o.created_at from order_items i join orders o on o.id=i.order_id
     where o.shop_id=$1 and o.id<>$2 and o.status in ('baru','diproses') and i.lot_id is null and i.product_id is not null and o.due_at > now() - interval '12 hours' order by o.due_at, o.created_at, i.id`,
    [shopId, exceptOrder],
  );
  const { lots } = await liveLots(q, shopId);
  const batches = await q<{ id: string; product_id: string; qty: number; bake_end: string; ready_at: string; due_at: string | null; shelf_hours: number; sell_gap: number | null }>(
    "select b.id, b.product_id, b.qty, b.bake_end, b.ready_at, b.due_at, p.shelf_hours, p.sell_gap from batches b join products p on p.id=b.product_id where b.shop_id=$1 and b.status in ('rencana','aduk','panggang')",
    [shopId],
  );
  const now = Date.now();
  const needs: NeedItem[] = [...items.map((i) => ({ id: i.id, orderId: i.order_id, productId: i.product_id, qty: i.qty, dueAt: ms(i.due_at), createdAt: ms(i.created_at) })), ...extra];
  const cover = coverage(
    needs,
    lots.filter((l) => ms(l.sell_until) > now).map((l) => ({ id: l.id, productId: l.product_id, qty: l.qty, sellUntil: ms(l.sell_until), discSince: l.disc_since && l.discount_pct ? ms(l.disc_since) : null })),
    batches.map((b) => ({ id: b.id, productId: b.product_id, qty: b.qty, readyAt: ms(b.ready_at), freshUntil: sellLimit(ms(b.bake_end), b), dueAt: b.due_at ? ms(b.due_at) : null })),
  );
  return { needs, cover, lots };
}

export type Buyer = { id: string; code: string; customer: string; phone: string; due: number };
export type Suggestion = Load & { name: string; oven: string | null; orders: Buyer[]; due: number | null };

/**
 * Usulan jadwal. Pesanan roti yang sama digabung selama satu panggangan masih segar untuk semuanya,
 * supaya oven tidak dinyalakan berkali-kali untuk roti yang sama.
 */
export async function suggest(q: Q, shopId: string): Promise<Suggestion[]> {
  const { needs, cover } = await openNeeds(q, shopId);
  const open = needs.filter((n) => (cover.get(n.id)?.missing ?? 0) > 0).sort((a, b) => a.dueAt - b.dueAt);
  if (!open.length) return [];
  const { k, ovens, busy } = await kitchen(q, shopId);
  const specs = await q<Spec>(`select ${SPEC} from products where shop_id=$1`, [shopId]);
  const buyers = await q<{ id: string; code: string; customer: string; phone: string; due_at: string }>("select id, code, customer, phone, due_at from orders where id = any($1::text[])", [open.map((n) => n.orderId)]);
  type Group = Demand & { first: number; lastDue: number; who: Set<string> };
  const groups: Group[] = [];
  for (const n of open) {
    const p = specs.find((s) => s.id === n.productId);
    if (!p) continue;
    const spec = toSpec(p), dueAt = Math.max(n.dueAt, k.now), miss = cover.get(n.id)!.missing;
    const g = groups.findLast((x) => x.productId === n.productId);
    // Jarak antara jam ambil pertama dan terakhir dibatasi, supaya rotinya masih dijual sampai yang terakhir.
    if (g && dayKey(g.dueAt) === dayKey(dueAt) && dueAt - g.dueAt <= (spec.sellHours * HOUR) / 2) {
      g.qty += miss;
      g.lastDue = dueAt;
      g.who.add(n.orderId);
    } else groups.push({ key: `${n.productId}|${dueAt}`, productId: n.productId, qty: miss, dueAt, lastDue: dueAt, first: n.dueAt, spec, who: new Set([n.orderId]) });
  }
  // Kunci tidak memakai jam sekarang supaya usulan yang sama dikenali lagi saat disetujui.
  for (const g of groups) g.key = `${g.productId}|${g.first}`;
  return planLoads(groups, ovens, busy, k, Object.fromEntries(specs.map((s) => [s.id, s.name]))).map((l) => {
    const g = groups.find((x) => x.key === l.key)!;
    return {
      ...l,
      name: specs.find((s) => s.id === l.productId)!.name,
      oven: ovens.find((o) => o.id === l.ovenId)?.name ?? null,
      due: g.first,
      orders: buyers.filter((b) => g.who.has(b.id)).map((b) => ({ id: b.id, code: b.code, customer: b.customer, phone: b.phone, due: ms(b.due_at) })).sort((a, b) => a.due - b.due),
    };
  });
}

/**
 * Dipakai website toko: sanggupkah dapur menyelesaikan barang ini pada jam yang diminta, tanpa
 * membuat pesanan lain terlambat? Bila tidak, `earliest` mencari jam pertama yang benar-benar bisa.
 */
export async function feasible(q: Q, shopId: string, items: { productId: string; qty: number }[], dueAt: number, accept: (t: number) => boolean = () => true): Promise<{ ok: true } | { ok: false; readyAt: number | null }> {
  const extraAt = (t: number) => items.map((i, n): NeedItem => ({ id: `baru-${n}`, orderId: "baru", productId: i.productId, qty: i.qty, dueAt: t, createdAt: Date.now() }));
  const { k, ovens, busy } = await kitchen(q, shopId);
  const specs = await q<Spec>(`select ${SPEC} from products where shop_id=$1`, [shopId]);
  const plan = async (extra: NeedItem[]) => {
    const { needs, cover } = await openNeeds(q, shopId, extra);
    const demands: Demand[] = [];
    for (const n of needs) {
      const p = specs.find((s) => s.id === n.productId);
      const c = cover.get(n.id)!;
      const miss = n.orderId === "baru" ? c.missing + c.late : c.missing;
      if (p && miss) demands.push({ key: n.id, productId: n.productId, qty: miss, dueAt: Math.max(n.dueAt, k.now), spec: toSpec(p) });
    }
    const loads = planLoads(demands, ovens, busy, k);
    const bad = new Set(loads.filter((l) => l.late).map((l) => l.key));
    for (const d of demands) if (!loads.some((l) => l.key === d.key)) bad.add(d.key);
    return { bad, need: demands.some((d) => d.key.startsWith("baru-")) };
  };
  const first = await plan(extraAt(dueAt));
  if (!first.need) return { ok: true };
  const before = (await plan([])).bad;
  const fits = (bad: Set<string>) => [...bad].every((x) => before.has(x));
  if (fits(first.bad)) return { ok: true };
  if (!ovens.length && items.some((i) => (specs.find((s) => s.id === i.productId)?.bake_min ?? 0) > 0)) return { ok: false, readyAt: null };
  // Dicoba tiap 30 menit di hari yang sama dan besok, lalu tiap jam sampai lima hari.
  let t = Math.ceil((dueAt + MIN) / (30 * MIN)) * 30 * MIN;
  for (let i = 0, tried = 0; i < 260 && tried < 60; i++, t += (i < 72 ? 30 : 60) * MIN) {
    if (!accept(t)) continue;
    tried++;
    if (fits((await plan(extraAt(t))).bad)) return { ok: false, readyAt: t };
  }
  return { ok: false, readyAt: null };
}

/** Cari celah untuk panggangan tambahan (mengisi etalase). */
export async function findSlot(q: Q, shopId: string, productId: string, qty: number, readyBy: number): Promise<Suggestion[]> {
  const [p] = await q<Spec>(`select ${SPEC} from products where id=$1 and shop_id=$2 and not archived`, [productId, shopId]);
  if (!p) throw new Oops("Pilih produk yang mau dipanggang.");
  const { k, ovens, busy } = await kitchen(q, shopId);
  if (!ovens.length && p.bake_min > 0) throw new Oops("Belum ada oven. Tambahkan dulu di Pengaturan.");
  return planLoads([{ key: "etalase", productId, qty, dueAt: readyBy, spec: toSpec(p) }], ovens, busy, k).map((l) => ({ ...l, name: p.name, oven: ovens.find((o) => o.id === l.ovenId)?.name ?? null, orders: [], due: null }));
}

export type Move = { id: string; name: string; why: "lewat" | "bentrok"; before: { start: number; oven: string | null; ready: number }; after: Load & { oven: string | null }; buyers: { customer: string; phone: string; code: string; due: number }[] };
/**
 * Jadwal yang belum dikerjakan tetapi sudah lewat jam mulainya, atau memakai oven yang sama dengan
 * jadwal lain, disusun ulang. Hasilnya hanya usulan: jadwal lama baru diganti setelah disetujui.
 */
export async function replan(q: Q, shopId: string): Promise<Move[]> {
  const now = Date.now();
  const rows = await q<Spec & { bid: string; qty: number; oven_id: string | null; status: string; prep_start: string; bake_start: string; bake_end: string; ready_at: string; due_at: string | null }>(
    `select b.id as bid, b.qty, b.oven_id, b.status, b.prep_start, b.bake_start, b.bake_end, b.ready_at, b.due_at, p.${SPEC.replaceAll(", ", ", p.")}
     from batches b join products p on p.id=b.product_id where b.shop_id=$1 and b.status in ('rencana','aduk','panggang') order by b.bake_start, b.id`,
    [shopId],
  );
  const overdue = new Set(rows.filter((r) => r.status === "rencana" && ms(r.prep_start) < now - 15 * MIN).map((r) => r.bid));
  const clash = findClashes(rows.map((r) => ({ id: r.bid, ovenId: r.oven_id, bakeStart: ms(r.bake_start), bakeEnd: ms(r.bake_end) })));
  const move = rows.filter((r) => r.status === "rencana" && (overdue.has(r.bid) || clash.has(r.bid)));
  if (!move.length) return [];
  const { k, ovens, busy } = await kitchen(q, shopId, move.map((m) => m.bid));
  const loads = planLoads(
    move.map((r) => ({ key: r.bid, productId: r.id, qty: r.qty, dueAt: Math.max(now, ms(r.due_at ?? r.ready_at)), spec: toSpec(r) })), ovens, busy, k, Object.fromEntries(rows.map((r) => [r.id, r.name])),
  );
  const ovenName = (id: string | null) => ovens.find((o) => o.id === id)?.name ?? null;
  const buyers = await q<{ product_id: string; code: string; customer: string; phone: string; due_at: string }>(
    "select i.product_id, o.code, o.customer, o.phone, o.due_at from order_items i join orders o on o.id=i.order_id where o.shop_id=$1 and o.status in ('baru','diproses') and i.product_id = any($2::text[]) and i.lot_id is null order by o.due_at",
    [shopId, move.map((m) => m.id)],
  );
  return loads.flatMap((l): Move[] => {
    const r = move.find((m) => m.bid === l.key)!;
    if (!overdue.has(r.bid) && l.qty === r.qty && l.ovenId === r.oven_id && Math.abs(l.bakeStart - ms(r.bake_start)) < MIN) return [];
    // Jadwal yang disusun untuk pesanan: siapa yang jam ambilnya terkena bila siapnya mundur.
    const hit = r.due_at && l.late ? buyers.filter((b) => b.product_id === r.id && ms(b.due_at) >= ms(r.due_at!) - MIN && ms(b.due_at) < l.readyAt) : [];
    return [{
      id: r.bid, name: r.name, why: overdue.has(r.bid) ? "lewat" : "bentrok", before: { start: ms(r.prep_start), oven: ovenName(r.oven_id), ready: ms(r.ready_at) }, after: { ...l, oven: ovenName(l.ovenId) },
      buyers: hit.map((b) => ({ customer: b.customer, phone: b.phone, code: b.code, due: ms(b.due_at) })),
    }];
  });
}
export async function applyReplan(q: Q, shopId: string, by: { memberId: string }) {
  const list = await replan(q, shopId);
  const done = new Set<string>();
  for (const { id, name, after: a } of list) {
    if (done.has(id)) {
      // Tidak muat dalam satu oven: sisanya menjadi jadwal kedua.
      const [b] = await q<{ due_at: string | null; assignee_id: string | null }>("select due_at, assignee_id from batches where id=$1", [id]);
      await addBatches(q, shopId, [{ ...a, due: b.due_at ? ms(b.due_at) : null }], b.assignee_id, by);
      continue;
    }
    done.add(id);
    await q("update batches set oven_id=$2, qty=$3, trays=$4, prep_start=$5::timestamptz, bake_start=$6::timestamptz, bake_end=$7::timestamptz, ready_at=$8::timestamptz, overnight=$9 where id=$1 and shop_id=$10", [
      id, a.ovenId, a.qty, a.trays, iso(a.prepStart), iso(a.bakeStart), iso(a.bakeEnd), iso(a.readyAt), a.overnight, shopId,
    ]);
    await q("update tasks set due_at=$2::timestamptz, title=$3, detail=$4 where batch_id=$1 and status<>'beres'", [id, iso(a.bakeEnd), `Buat ${a.qty} ${name}`, `Mulai ${whenIn(a.prepStart)}`]);
  }
  return done.size;
}

type NewBatch = Pick<Load, "productId" | "ovenId" | "qty" | "trays" | "prepStart" | "bakeStart" | "bakeEnd" | "readyAt" | "overnight"> & { due: number | null };

export async function addBatches(q: Q, shopId: string, list: NewBatch[], assignee: string | null, actor: { memberId: string }) {
  const names = await q<{ id: string; name: string }>("select id, name from products where shop_id=$1", [shopId]);
  for (const b of list) {
    const id = newId();
    await q(
      `insert into batches (id, shop_id, product_id, oven_id, qty, trays, prep_start, bake_start, bake_end, ready_at, overnight, assignee_id, due_at)
       values ($1,$2,$3,$4,$5,$6,$7::timestamptz,$8::timestamptz,$9::timestamptz,$10::timestamptz,$11,$12,$13::timestamptz)`,
      [id, shopId, b.productId, b.ovenId, b.qty, b.trays, iso(b.prepStart), iso(b.bakeStart), iso(b.bakeEnd), iso(b.readyAt), b.overnight, assignee, b.due === null ? null : iso(b.due)],
    );
    if (assignee) await batchTask(q, shopId, id, names.find((n) => n.id === b.productId)?.name ?? "Roti", b.qty, b.prepStart, b.bakeEnd, assignee, actor.memberId);
  }
}

async function batchTask(q: Q, shopId: string, batchId: string, name: string, qty: number, start: number, end: number, assignee: string, by: string) {
  const id = newId();
  await q("insert into tasks (id, shop_id, title, detail, batch_id, assignee_id, created_by, due_at) values ($1,$2,$3,$4,$5,$6,$7,$8::timestamptz)", [
    id, shopId, `Buat ${qty} ${name}`, `Mulai ${whenIn(start)}`, batchId, assignee, by, iso(end),
  ]);
  await notify(q, shopId, [{ kind: "tugas_baru", to: assignee, except: by, title: `Tugas baru: buat ${qty} ${name}`, body: `Mulai ${whenIn(start)}, matang pukul ${clock(end)}.`, href: "/dapur/tim", dedupe: `tugas:${id}` }]);
}

type BatchRow = { id: string; product_id: string; oven_id: string | null; qty: number; trays: number; status: string; used: Used[]; assignee_id: string | null; name: string; bake_min: number; cool_min: number; prep_min: number; shelf_hours: number; sell_gap: number | null; pcs_per_tray: number; bake_start: string; prep_start: string };
async function lockBatch(q: Q, shopId: string, id: string): Promise<BatchRow> {
  const [b] = await q<BatchRow>(
    `select b.id, b.product_id, b.oven_id, b.qty, b.trays, b.status, b.used, b.assignee_id, b.bake_start, b.prep_start,
      p.name, p.bake_min, p.cool_min, p.prep_min, p.shelf_hours, p.sell_gap, p.pcs_per_tray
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

/** Menggeser jadwal. `start` adalah jam mulai menyiapkan; jam lainnya mengikuti. */
export async function rescheduleBatch(q: Q, shopId: string, id: string, ovenId: string | null, start: number, qty: number) {
  const b = await lockBatch(q, shopId, id);
  if (!["rencana", "aduk"].includes(b.status)) throw new Oops("Roti yang sudah masuk oven tidak bisa digeser.");
  if (b.status === "aduk" && qty !== b.qty) throw new Oops("Adonan sudah dibuat, jadi jumlahnya tidak bisa diubah lagi.");
  const mixing = b.status === "aduk";
  if (!mixing && start < Date.now() - 5 * MIN) throw new Oops("Jam mulai sudah lewat. Pilih jam yang belum lewat.");
  const bakeStart = start + b.prep_min * MIN;
  const end = bakeStart + b.bake_min * MIN;
  let trays = 0;
  if (b.bake_min > 0) {
    const [oven] = await q<{ trays: number; name: string }>("select trays, name from ovens where id=$1 and shop_id=$2", [ovenId, shopId]);
    if (!oven) throw new Oops("Pilih oven yang dipakai.");
    trays = Math.ceil(qty / b.pcs_per_tray);
    if (trays > oven.trays) throw new Oops(`${qty} buah butuh ${trays} loyang, sedangkan ${oven.name} hanya muat ${oven.trays}. Pakai oven lain atau bagi menjadi dua jadwal.`);
    await assertFree(q, shopId, ovenId!, bakeStart, end, id);
  }
  await q("update batches set oven_id=$2, qty=$3, trays=$4, prep_start=$5::timestamptz, bake_start=$6::timestamptz, bake_end=$7::timestamptz, ready_at=$8::timestamptz, overnight=false where id=$1", [id, b.bake_min > 0 ? ovenId : null, qty, trays, iso(start), iso(bakeStart), iso(end), iso(end + b.cool_min * MIN)]);
  await q("update tasks set due_at=$2::timestamptz, title=$3, detail=$4 where batch_id=$1 and status<>'beres'", [id, iso(end), `Buat ${qty} ${b.name}`, `Mulai ${whenIn(start)}`]);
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
  await q("update batches set status='aduk', prep_start=least(now(), bake_start), used=$2::text::jsonb where id=$1", [id, JSON.stringify(used)]);
  await q("update tasks set status='jalan' where batch_id=$1 and status='antre'", [id]);
  await checkIngredients(q, shopId);
}

export async function putInOven(q: Q, shopId: string, id: string) {
  const b = await lockBatch(q, shopId, id);
  if (b.status !== "aduk") throw new Oops("Adonannya belum dibuat atau sudah masuk oven.");
  if (!b.oven_id) throw new Oops("Roti ini tidak memakai oven. Langsung tandai selesai bila sudah jadi.");
  const [other] = await q<{ name: string }>("select p.name from batches b join products p on p.id=b.product_id where b.shop_id=$1 and b.oven_id=$2 and b.status='panggang' limit 1", [shopId, b.oven_id]);
  if (other) throw new Oops(`Oven masih berisi ${other.name}. Angkat dulu sebelum memasukkan yang baru.`);
  const now = Date.now();
  const end = now + b.bake_min * MIN;
  await q("update batches set status='panggang', prep_start=least(prep_start, $2::timestamptz), bake_start=$2::timestamptz, bake_end=$3::timestamptz, ready_at=$4::timestamptz where id=$1", [id, iso(now), iso(end), iso(end + b.cool_min * MIN)]);
}

export async function finishBatch(q: Q, shopId: string, id: string, good: number, by: { memberId: string; name: string }) {
  const b = await lockBatch(q, shopId, id);
  if (b.status !== (b.oven_id ? "panggang" : "aduk")) throw new Oops(b.oven_id ? "Roti ini tidak sedang di dalam oven." : "Roti ini belum mulai dibuat.");
  if (good < 0 || good > b.qty) throw new Oops(`Jumlah yang layak jual antara 0 dan ${b.qty}.`);
  const now = Date.now();
  await q("update batches set status='selesai', good_qty=$2, bake_end=$3::timestamptz, ready_at=$4::timestamptz, finished_at=now() where id=$1", [id, good, iso(now), iso(now + b.cool_min * MIN)]);
  if (good > 0)
    await q("insert into product_lots (id, shop_id, product_id, batch_id, qty, made_qty, baked_at, best_until, sell_until) values ($1,$2,$3,$4,$5,$5,$6::timestamptz,$7::timestamptz,$8::timestamptz)", [newId(), shopId, b.product_id, id, good, iso(now), iso(now + b.shelf_hours * HOUR), iso(sellLimit(now, b))]);
  if (good < b.qty) await q("insert into rescues (id, shop_id, product_id, name, qty, action, note) values ($1,$2,$3,$4,$5,'gagal','Tidak layak jual saat diangkat')", [newId(), shopId, b.product_id, b.name, b.qty - good]);
  await q("update tasks set status='beres', done_at=now() where batch_id=$1 and status<>'beres'", [id]);
  await notify(q, shopId, [{ kind: "oven_selesai", title: `${good} ${b.name} sudah jadi`, body: `Diselesaikan ${by.name} pukul ${clock(now)}. Sudah masuk etalase.`, href: "/dapur/etalase", dedupe: `selesai:${id}`, except: by.memberId }]);
  await announceCovered(q, shopId);
}

/** Beri tahu bila semua roti untuk sebuah pesanan sudah tersedia di etalase. */
async function announceCovered(q: Q, shopId: string) {
  const { needs, cover } = await openNeeds(q, shopId);
  const byOrder = new Map<string, Cover[]>();
  for (const n of needs) byOrder.set(n.orderId, [...(byOrder.get(n.orderId) ?? []), cover.get(n.id)!]);
  const full = [...byOrder].filter(([, c]) => c.every((x) => !x.missing && !x.coming && !x.late)).map(([id]) => id);
  if (!full.length) return;
  const rows = await q<{ id: string; code: string; customer: string; due_at: string }>("select id, code, customer, due_at from orders where id = any($1::text[]) and status='diproses'", [full]);
  await notify(q, shopId, rows.map((o) => ({ kind: "pesanan_cukup" as const, title: `Roti untuk ${o.customer} sudah lengkap`, body: `${o.code} bisa dibungkus sekarang. Diambil ${whenIn(o.due_at)}.`, href: `/dapur/pesanan?pesanan=${o.id}`, dedupe: `cukup:${o.id}` })));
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
