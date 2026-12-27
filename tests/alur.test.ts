import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Pengujian alur lengkap terhadap PostgreSQL lokal (PGlite), memakai layanan yang sama dengan aplikasi. */
const dir = mkdtempSync(join(tmpdir(), "miette-uji-"));
process.env.PGLITE_DIR = dir;
// Isi UJI_DATABASE_URL untuk menguji lewat server PostgreSQL, bukan PGlite. Jangan arahkan ke basis data yang dipakai.
if (process.env.UJI_DATABASE_URL) process.env.DATABASE_URL = process.env.UJI_DATABASE_URL;
else delete process.env.DATABASE_URL;

const HOUR = 3_600_000;
type Db = typeof import("../lib/server/db");
let db: Db;
let orders: typeof import("../lib/server/services/orders");
let oven: typeof import("../lib/server/services/oven");
let lots: typeof import("../lib/server/services/lots");
let notif: typeof import("../lib/server/notify");
const shop = "demo-toko";
const by = { memberId: "demo-m-owner", name: "Laras" };
const val = async (sql: string, p: unknown[] = []) => Number((await db.one<{ v: number }>(sql, p))?.v ?? 0);
const stockOf = (k: string) => val("select coalesce(sum(qty),0)::float8 as v from ingredient_lots where ingredient_id=$1", [`demo-b-${k}`]);
const shelfOf = (k: string) => val("select coalesce(sum(qty),0)::int as v from product_lots where product_id=$1 and sell_until>now() and discount_pct=0", [`demo-p-${k}`]);
const input = (items: { productId: string; qty: number; lotId?: string; price?: number }[], dueAt = Date.now() + 40 * HOUR) => ({ customer: "Uji", phone: "081200000000", note: "", dueAt, source: "website" as const, items });

before(async () => {
  db = await import("../lib/server/db");
  orders = await import("../lib/server/services/orders");
  oven = await import("../lib/server/services/oven");
  lots = await import("../lib/server/services/lots");
  notif = await import("../lib/server/notify");
  await db.getDb();
});
after(() => rmSync(dir, { recursive: true, force: true }));

test("toko contoh terisi dan harganya di atas modal", async () => {
  assert.equal(await val("select count(*)::int as v from products where shop_id=$1", [shop]), 14);
  assert.ok((await val("select count(*)::int as v from orders where shop_id=$1", [shop])) > 60);
});

test("pesanan website -> notifikasi -> jadwal oven -> panggang -> siap -> lunas -> selesai", async () => {
  const o = await db.tx((q) => orders.createOrder(q, shop, input([{ productId: "demo-p-croissant", qty: 36 }], Date.now() + 10 * HOUR)));
  assert.equal(o.total, 36 * 22000);
  const seen = await val("select count(*)::int as v from notifications where shop_id=$1 and dedupe=$2", [shop, `baru:${o.id}`]);
  assert.equal(seen, 3, "pemilik, baker, dan kasir sama-sama boleh melihat pesanan");
  await db.tx((q) => orders.moveOrder(q, shop, o.id, "diproses", "Laras"));

  const plan = await db.tx((q) => oven.suggest(q, shop));
  const mine = plan.filter((l) => l.productId === "demo-p-croissant");
  assert.ok(mine.length > 0);
  await db.tx((q) => oven.addBatches(q, shop, plan, "demo-m-bagas", by));
  assert.equal((await db.tx((q) => oven.suggest(q, shop))).length, 0, "sesudah dijadwalkan tidak ada kebutuhan tersisa");

  await assert.rejects(db.tx((q) => orders.moveOrder(q, shop, o.id, "siap", "Laras")), /masih kurang/);

  await db.q("insert into ingredient_lots (id, ingredient_id, qty) values ('uji-lot','demo-b-mentega',20000)");
  const b = (await db.q<{ id: string; qty: number }>("select id, qty from batches where shop_id=$1 and product_id='demo-p-croissant' and status='rencana'", [shop]));
  for (const x of b) {
    const butter = await stockOf("mentega");
    await db.tx((q) => oven.startMixing(q, shop, x.id, "Bagas"));
    assert.ok(Math.abs(butter - (await stockOf("mentega")) - (560 * x.qty) / 24) < 0.01, "mentega terpotong sesuai resep");
    await db.q("update batches set status='selesai' where shop_id=$1 and status='panggang'", [shop]);
    await db.tx((q) => oven.putInOven(q, shop, x.id));
    await db.tx((q) => oven.finishBatch(q, shop, x.id, x.qty, by));
  }
  assert.ok((await val("select count(*)::int as v from notifications where dedupe=$1", [`cukup:${o.id}`])) > 0, "kabar roti lengkap terkirim");

  const shelf = await shelfOf("croissant");
  await db.tx((q) => orders.moveOrder(q, shop, o.id, "siap", "Laras"));
  assert.equal(await shelfOf("croissant"), shelf - 36);
  const cash = await val("select coalesce(sum(amount),0)::int as v from transactions where order_id=$1 and kind='masuk'", [o.id]);
  assert.equal(cash, 0);
  await db.tx((q) => orders.pay(q, shop, o.id, 100_000));
  await assert.rejects(db.tx((q) => orders.pay(q, shop, o.id, o.total, { method: "QRIS" })), /tidak bisa lebih/);
  const paid = await db.tx((q) => orders.pay(q, shop, o.id, 700_000, { method: "tunai", memberId: "demo-m-nadia" }));
  assert.deepEqual(paid, { full: true, back: 700_000 - (o.total - 100_000) }, "uang lebih menghasilkan kembalian");
  await db.tx((q) => orders.moveOrder(q, shop, o.id, "selesai", "Laras"));
  assert.equal(await val("select coalesce(sum(amount),0)::int as v from transactions where order_id=$1", [o.id]), o.total);
  await assert.rejects(db.tx((q) => orders.moveOrder(q, shop, o.id, "batal", "Laras")), /Tahap pesanan/);
});

test("membatalkan pesanan siap mengembalikan roti, bahan, dan uang", async () => {
  const shelf = await shelfOf("muffin");
  const flour = await stockOf("terigu2");
  const o = await db.tx((q) => orders.createOrder(q, shop, input([{ productId: "demo-p-muffin", qty: shelf + 12 }], Date.now() + 3 * HOUR)));
  await db.tx((q) => orders.moveOrder(q, shop, o.id, "diproses", "Laras"));
  await db.tx((q) => orders.moveOrder(q, shop, o.id, "siap", "Laras", { direct: true }));
  assert.equal(await shelfOf("muffin"), 0);
  assert.ok(Math.abs(flour - (await stockOf("terigu2")) - 360) < 0.01);
  await db.tx((q) => orders.pay(q, shop, o.id, 50_000));
  await db.tx(async (q) => orders.refund(q, shop, await orders.moveOrder(q, shop, o.id, "batal", "Laras")));
  assert.equal(await shelfOf("muffin"), shelf);
  assert.ok(Math.abs(flour - (await stockOf("terigu2"))) < 0.01);
  const net = await val("select sum(case when kind='masuk' then amount else -amount end)::int as v from transactions where order_id=$1", [o.id]);
  assert.equal(net, 0);
});

test("bahan kurang membatalkan seluruh adonan, tidak terpotong sebagian", async () => {
  const [slot] = await db.tx((q) => oven.findSlot(q, shop, "demo-p-macaron", 60, Date.now() + 60 * HOUR));
  await db.tx((q) => oven.addBatches(q, shop, [slot], null, by));
  const b = await db.one<{ id: string }>("select id from batches where product_id='demo-p-macaron' and status='rencana' limit 1");
  await db.q("update ingredient_lots set qty=10 where ingredient_id='demo-b-almond'");
  const sugar = await stockOf("gula");
  await assert.rejects(db.tx((q) => oven.startMixing(q, shop, b!.id, "Bagas")), /Almond bubuk kurang/);
  assert.equal(await stockOf("gula"), sugar);
});

test("roti hemat: diskon jalan sendiri, stok langsung dipesan, dan kembali saat batal", async () => {
  const { lots: all } = await db.tx((q) => lots.liveLots(q, shop));
  const lot = all.find((l) => l.id === "demo-l-brioche-1010")!;
  assert.ok(lot.discount_pct >= 20, "brioche yang hampir 17 jam sudah didiskon otomatis");
  assert.equal(all.find((l) => l.id === "demo-l-brioche-130")!.discount_pct, 0, "kelompok yang baru tetap harga biasa");
  const price = Math.round((18_000 * (1 - lot.discount_pct / 100)) / 100) * 100;
  const o = await db.tx((q) => orders.createOrder(q, shop, input([{ productId: "demo-p-brioche", lotId: lot.id, qty: 2, price }], Date.now() + HOUR)));
  assert.equal(o.total, 2 * price);
  assert.equal(await val("select qty as v from product_lots where id=$1", [lot.id]), lot.qty - 2);
  await assert.rejects(db.tx((q) => orders.createOrder(q, shop, input([{ productId: "demo-p-brioche", lotId: lot.id, qty: 99 }], Date.now() + HOUR))), /sudah habis/);
  await assert.rejects(db.tx((q) => orders.createOrder(q, shop, input([{ productId: "demo-p-brioche", lotId: lot.id, qty: 1 }], Date.now() + 9 * HOUR))), /hanya bisa diambil sampai/);
  await assert.rejects(db.tx((q) => orders.createOrder(q, shop, input([{ productId: "demo-p-brioche", lotId: lot.id, qty: 1, price: price - 500 }], Date.now() + HOUR))), /baru saja berubah/);
  await db.tx((q) => orders.moveOrder(q, shop, o.id, "batal", "Laras"));
  assert.equal(await val("select qty as v from product_lots where id=$1", [lot.id]), lot.qty);
});

test("batas jual: roti yang berhenti dijual tidak bisa masuk pesanan mana pun", async () => {
  await db.q("insert into product_lots (id, shop_id, product_id, qty, made_qty, baked_at, best_until, sell_until) values ('uji-tua','demo-toko','demo-p-bolu',50,50, now()-interval '50 hours', now()+interval '3 hours', now()-interval '1 minute')");
  const { shelfNow, getSellItems } = await import("../lib/server/queries");
  const shelf = await shelfNow(shop);
  assert.ok((shelf.normal.get("demo-p-bolu") ?? 0) <= 2);
  assert.ok(!shelf.cheap.some((l) => l.id === "uji-tua"));
  assert.ok((await getSellItems(shop)).find((i) => i.key === "demo-p-bolu")!.stock <= 2);
  const o = await db.tx((q) => orders.createOrder(q, shop, { ...input([{ productId: "demo-p-bolu", qty: 10 }], Date.now() + HOUR), source: "manual" }));
  await assert.rejects(db.tx((q) => orders.moveOrder(q, shop, o.id, "siap", "Laras")), /masih kurang/);
  await db.q("update shops set swept_at=null where id=$1", [shop]);
  await notif.patrol(shop);
  assert.ok((await val("select count(*)::int as v from notifications where dedupe='simpan:uji-tua'")) > 0, "pemilik diingatkan untuk mendonasikan");
  await db.tx((q) => orders.moveOrder(q, shop, o.id, "batal", "Laras"));
  await db.q("delete from product_lots where id='uji-tua'");
});

test("kasir tidak menjual roti yang sudah disisihkan untuk pesanan", async () => {
  const { shelfNow } = await import("../lib/server/queries");
  const free = (await shelfNow(shop)).normal.get("demo-p-kukis")!;
  const o = await db.tx((q) => orders.createOrder(q, shop, { ...input([{ productId: "demo-p-kukis", qty: free - 1 }], Date.now() + 2 * HOUR), source: "manual" }));
  assert.equal((await shelfNow(shop)).normal.get("demo-p-kukis"), 1);
  const sell = (qty: number) => db.tx(async (q) => { const k = await orders.createOrder(q, shop, { ...input([{ productId: "demo-p-kukis", qty }], Date.now()), source: "kasir" }); await orders.moveOrder(q, shop, k.id, "siap", "Nadia"); });
  await assert.rejects(sell(2), /disisihkan/);
  await sell(1);
  await db.tx((q) => orders.moveOrder(q, shop, o.id, "siap", "Laras"));
});

test("pesanan khusus di luar menu dan harga yang sudah disepakati", async () => {
  const o = await db.tx((q) => orders.createOrder(q, shop, { ...input([]), source: "chat", items: [{ name: "Tart Mangga", price: 45_000, qty: 2 }, { productId: "demo-p-rol", qty: 1 }] }));
  assert.equal(o.total, 90_000 + 21_000);
  await db.q("update products set price=99000 where id='demo-p-rol'");
  await db.tx((q) => orders.editOrder(q, shop, o.id, { ...input([]), items: [{ name: "Tart Mangga", price: 45_000, qty: 2 }, { productId: "demo-p-rol", qty: 2 }] }));
  assert.equal(await val("select total as v from orders where id=$1", [o.id]), 90_000 + 42_000);
  await db.q("update products set price=21000 where id='demo-p-rol'");
  await db.tx((q) => orders.moveOrder(q, shop, o.id, "batal", "Laras"));
});

test("jadwal terlewat disusun ulang hanya setelah disetujui, roti tanpa oven tetap jalan", async () => {
  await db.q("update products set bake_min=0 where id='demo-p-muffin'");
  const list = await db.tx((q) => oven.findSlot(q, shop, "demo-p-muffin", 24, Date.now() + 20 * HOUR));
  assert.deepEqual([list.length, list[0].ovenId], [1, null]);
  await db.tx((q) => oven.addBatches(q, shop, list, null, by));
  const b = (await db.one<{ id: string }>("select id from batches where product_id='demo-p-muffin' and status='rencana'"))!;
  await db.q("update batches set prep_start=now()-interval '2 hours' where id=$1", [b.id]);
  const moves = await db.tx((q) => oven.replan(q, shop));
  assert.ok(moves.some((m) => m.id === b.id && m.why === "lewat"));
  assert.ok((await val("select extract(epoch from prep_start-now())::int as v from batches where id=$1", [b.id])) < 0, "belum berubah sebelum disetujui");
  await db.tx((q) => oven.applyReplan(q, shop, by));
  assert.ok((await val("select extract(epoch from prep_start-now())::int as v from batches where id=$1", [b.id])) > -60);
  assert.equal((await db.tx((q) => oven.replan(q, shop))).filter((m) => m.id === b.id).length, 0);
  await db.q("insert into ingredient_lots (id, ingredient_id, qty) values ('uji-pisang','demo-b-pisang',5000)");
  await db.tx((q) => oven.startMixing(q, shop, b.id, "Bagas"));
  await assert.rejects(db.tx((q) => oven.putInOven(q, shop, b.id)), /tidak memakai oven/);
  const before = await shelfOf("muffin");
  await db.tx((q) => oven.finishBatch(q, shop, b.id, 24, by));
  assert.equal(await shelfOf("muffin"), before + 24);
  await db.q("update products set bake_min=24 where id='demo-p-muffin'");
});

test("kapasitas oven: pesanan mustahil ditolak dengan saran jam", async () => {
  const f = await db.tx((q) => oven.feasible(q, shop, [{ productId: "demo-p-baguette", qty: 80 }], Date.now() + 2 * HOUR));
  assert.equal(f.ok, false);
  assert.ok(!f.ok && f.readyAt! > Date.now());
  const g = await db.tx((q) => oven.feasible(q, shop, [{ productId: "demo-p-kukis", qty: 2 }], Date.now() + 2 * HOUR));
  assert.equal(g.ok, true);
  const again = await db.tx((q) => oven.feasible(q, shop, [{ productId: "demo-p-baguette", qty: 80 }], (f as { readyAt: number }).readyAt));
  assert.equal(again.ok, true, "jam yang disarankan benar-benar bisa dipesan");
});

test("ronda notifikasi: bahan tipis, tidak terkirim dua kali", async () => {
  await db.q("update shops set swept_at=null where id=$1", [shop]);
  await notif.patrol(shop);
  const n1 = await val("select count(*)::int as v from notifications where shop_id=$1", [shop]);
  assert.ok((await val("select count(*)::int as v from notifications where shop_id=$1 and kind='bahan_tipis'", [shop])) > 0);
  await db.q("update shops set swept_at=null where id=$1", [shop]);
  await notif.patrol(shop);
  assert.equal(await val("select count(*)::int as v from notifications where shop_id=$1", [shop]), n1);
});

test("data antar toko terpisah", async () => {
  await assert.rejects(db.tx((q) => orders.moveOrder(q, "toko-lain", "demo-o-1", "diproses", "X")), /tidak ditemukan/);
});
