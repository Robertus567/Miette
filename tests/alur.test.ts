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
let notif: typeof import("../lib/server/notify");
const shop = "demo-toko";
const by = { memberId: "demo-m-owner", name: "Laras" };
const val = async (sql: string, p: unknown[] = []) => Number((await db.one<{ v: number }>(sql, p))?.v ?? 0);
const stockOf = (k: string) => val("select coalesce(sum(qty),0)::float8 as v from ingredient_lots where ingredient_id=$1", [`demo-b-${k}`]);
const shelfOf = (k: string) => val("select coalesce(sum(qty),0)::int as v from product_lots where product_id=$1 and best_until>now() and discount_pct=0", [`demo-p-${k}`]);
const input = (items: { productId: string; qty: number; lotId?: string }[], dueAt = Date.now() + 40 * HOUR) => ({ customer: "Uji", phone: "081200000000", method: "ambil" as const, address: "", note: "", dueAt, source: "website" as const, items });

before(async () => {
  db = await import("../lib/server/db");
  orders = await import("../lib/server/services/orders");
  oven = await import("../lib/server/services/oven");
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
  await assert.rejects(db.tx((q) => orders.pay(q, shop, o.id, o.total)), /Sisa tagihannya/);
  await db.tx((q) => orders.pay(q, shop, o.id, o.total - 100_000));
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

test("roti hemat: stok langsung dipesan dan kembali saat batal", async () => {
  const lot = await db.one<{ id: string; qty: number }>("select id, qty from product_lots where shop_id=$1 and discount_pct>0 limit 1", [shop]);
  const o = await db.tx((q) => orders.createOrder(q, shop, input([{ productId: "demo-p-brioche", lotId: lot!.id, qty: 2 }], Date.now() + HOUR)));
  assert.equal(o.total, 2 * 12_600);
  assert.equal(await val("select qty as v from product_lots where id=$1", [lot!.id]), lot!.qty - 2);
  await assert.rejects(db.tx((q) => orders.createOrder(q, shop, input([{ productId: "demo-p-brioche", lotId: lot!.id, qty: 99 }]))), /keburu habis/);
  await db.tx((q) => orders.moveOrder(q, shop, o.id, "batal", "Laras"));
  assert.equal(await val("select qty as v from product_lots where id=$1", [lot!.id]), lot!.qty);
});

test("kapasitas oven: pesanan mustahil ditolak dengan saran jam", async () => {
  const f = await db.tx((q) => oven.feasible(q, shop, [{ productId: "demo-p-baguette", qty: 80 }], Date.now() + 2 * HOUR));
  assert.equal(f.ok, false);
  assert.ok(!f.ok && f.readyAt! > Date.now());
  const g = await db.tx((q) => oven.feasible(q, shop, [{ productId: "demo-p-kukis", qty: 2 }], Date.now() + 2 * HOUR));
  assert.equal(g.ok, true);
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
