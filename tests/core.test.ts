import test from "node:test";
import assert from "node:assert/strict";
import { costOf, pricesFor, roundUp, verdict } from "../lib/core/pricing";
import { discounted, freshness, suggestBake, suggestDiscount } from "../lib/core/freshness";
import { findClashes, planLoads, PACKING, type Demand } from "../lib/core/oven";
import { coverage } from "../lib/core/coverage";
import { mergeNeeds, scaleRecipe, takeFefo } from "../lib/core/stock";
import { bakerPercent, scaleTo } from "../lib/core/baker";
import { parseChat } from "../lib/core/parseChat";
import { HOUR, MIN, atClock, clock, dayKey, duration, fromLocalInput, relDay, toLocalInput } from "../lib/core/time";

const T = (s: string) => Date.parse(`${s}+07:00`);
const now = T("2027-01-05T06:00:00");
const spec = { pcsPerTray: 12, prepMin: 40, proofMin: 60, bakeMin: 20, coolMin: 15 };
const demand = (key: string, qty: number, due: string, s = spec): Demand => ({ key, productId: key, qty, dueAt: T(due), spec: s });
const kitchen = { open: "04:00", close: "21:00", now };

test("waktu: jam WIB tidak bergantung zona server", () => {
  assert.equal(clock("2027-01-05T00:30:00Z"), "07.30");
  assert.equal(dayKey("2027-01-04T18:00:00Z"), "2027-01-05");
  assert.equal(fromLocalInput(toLocalInput(now)), now);
  assert.equal(relDay(now + 24 * HOUR, now), "Besok");
  assert.equal(duration(95), "1 jam 35 menit");
});

test("harga: HPP dibagi per buah dari satu adonan", () => {
  const r = costOf({ materials: 120_000, yield: 24, laborMin: 120, wagePerHour: 18_000, bakeMin: 30, ovenLoads: 2, energyPerHour: 12_000, packaging: 700, lossPct: 5 });
  assert.equal(r.perPiece.materials, 5_250);
  assert.equal(r.perPiece.labor, 1_500);
  assert.equal(r.perPiece.energy, 500);
  assert.equal(r.hpp, 7_950);
});

test("harga: titip jual tidak melebihi harga toko, harga aplikasi menutup komisi", () => {
  const p = pricesFor(7_950, 60, 20);
  assert.equal(p.store, 13_000);
  assert.ok(p.reseller <= p.store && p.reseller > 7_950);
  assert.ok(p.app * 0.8 >= p.store);
  assert.equal(roundUp(20_000), 20_000);
  assert.equal(verdict(7_000, 7_950).state, "rugi");
  assert.equal(verdict(9_000, 7_950).state, "tipis");
  assert.equal(verdict(13_000, 7_950).state, "sehat");
});

test("kesegaran: berubah dari hangat sampai lewat", () => {
  const baked = now;
  const best = now + 10 * HOUR;
  assert.equal(freshness(baked, best, now + HOUR).state, "hangat");
  assert.equal(freshness(baked, best, now + 5 * HOUR).state, "segar");
  assert.equal(freshness(baked, best, now + 8 * HOUR).state, "segera");
  assert.equal(freshness(baked, best, best).state, "lewat");
});

test("diskon: naik mendekati batas, tidak menembus modal bahan", () => {
  assert.equal(suggestDiscount(0.3, 20_000, 5_000), 20);
  assert.equal(suggestDiscount(0, 20_000, 5_000), 50);
  assert.equal(suggestDiscount(0, 20_000, 14_000), 30);
  assert.equal(suggestDiscount(0, 10_000, 12_000), 0);
  assert.equal(discounted(18_500, 20), 14_800);
  assert.equal(suggestBake(0, 0, 12), 0);
  assert.equal(suggestBake(20, 0, 12), 24);
});

test("stok: yang cepat kedaluwarsa dipakai dulu", () => {
  const r = takeFefo([{ id: "b", qty: 5, expires: "2027-02-01" }, { id: "c", qty: 9, expires: null }, { id: "a", qty: 2, expires: "2027-01-10" }], 6);
  assert.deepEqual(r.takes, [{ id: "a", qty: 2 }, { id: "b", qty: 4 }]);
  assert.equal(r.short, 0);
  assert.equal(takeFefo([{ id: "a", qty: 1, expires: null }], 3).short, 2);
  const m = mergeNeeds([scaleRecipe([{ ingredientId: "t", qty: 1000 }], 24, 12), [{ ingredientId: "t", qty: 100 }]]);
  assert.equal(m.get("t"), 600);
});

test("oven: dihitung mundur dari jam ambil", () => {
  const [l] = planLoads([demand("a", 12, "2027-01-05T12:00:00")], [{ id: "o", name: "Oven", trays: 2 }], [], kitchen);
  assert.equal(l.readyAt, T("2027-01-05T12:00:00") - PACKING);
  assert.equal(l.bakeStart - l.prepStart, 100 * MIN);
  assert.equal(l.late, false);
});

test("oven: tidak pernah bertabrakan dan jumlahnya utuh", () => {
  const ds = [demand("a", 60, "2027-01-05T14:00:00"), demand("b", 36, "2027-01-05T14:00:00"), demand("c", 24, "2027-01-06T08:00:00")];
  const loads = planLoads(ds, [{ id: "o1", name: "1", trays: 2 }, { id: "o2", name: "2", trays: 1 }], [], kitchen);
  assert.equal(findClashes(loads.map((l, i) => ({ id: String(i), ...l }))).size, 0);
  for (const d of ds) assert.equal(loads.filter((l) => l.key === d.key).reduce((s, l) => s + l.qty, 0), d.qty);
  assert.ok(loads.every((l) => l.prepStart >= now));
});

test("oven: pesanan mustahil ditandai terlambat, bukan disembunyikan", () => {
  const [l] = planLoads([demand("a", 12, "2027-01-05T06:30:00")], [{ id: "o", name: "Oven", trays: 2 }], [], kitchen);
  assert.equal(l.late, true);
  assert.ok(l.prepStart >= now);
});

test("oven: pesanan subuh memakai adonan yang diinapkan", () => {
  const [l] = planLoads([demand("a", 12, "2027-01-06T05:15:00")], [{ id: "o", name: "Oven", trays: 2 }], [], kitchen);
  assert.equal(l.overnight, true);
  assert.equal(l.late, false);
  assert.ok(l.prepStart < atClock(T("2027-01-05T12:00:00"), "21:00"));
});

test("oven: jadwal yang bertabrakan terdeteksi", () => {
  const bad = findClashes([{ id: "x", ovenId: "o", bakeStart: 0, bakeEnd: 10 }, { id: "y", ovenId: "o", bakeStart: 5, bakeEnd: 12 }, { id: "z", ovenId: "p", bakeStart: 5, bakeEnd: 12 }]);
  assert.deepEqual([...bad].sort(), ["x", "y"]);
});

test("takaran: persen tukang roti dan hidrasi", () => {
  const lines = [{ name: "Tepung", grams: 1000, flour: true }, { name: "Air", grams: 650, flour: false, water: 100 }, { name: "Garam", grams: 20, flour: false }];
  const p = bakerPercent(lines);
  assert.equal(p.hydration, 65);
  assert.equal(p.rows[2].pct, 2);
  const s = scaleTo(lines, 10, 100, 0);
  assert.ok(Math.abs(s.lines.reduce((a, l) => a + l.grams, 0) - 1000) < 1e-6);
});

test("baca chat tanpa AI", () => {
  const products = [{ id: "c", name: "Croissant Mentega" }, { id: "s", name: "Roti Sobek Cokelat" }];
  const d = parseChat("Halo kak, nama Dewi Lestari, mau pesan 12 croissant mentega sama 2 roti sobek cokelat buat besok jam 3 sore ya. WA 0812-3456-7890", products, now);
  assert.equal(d.customer, "Dewi Lestari");
  assert.equal(d.phone, "081234567890");
  assert.deepEqual(d.items.sort((a, b) => a.productId.localeCompare(b.productId)), [{ productId: "c", qty: 12 }, { productId: "s", qty: 2 }]);
  assert.equal(d.dueAt, T("2027-01-06T15:00:00"));
});

test("kecukupan: roti yang sudah tidak segar saat diambil tidak dihitung", () => {
  const items = [{ id: "i1", orderId: "o1", productId: "c", qty: 10, dueAt: 100 }, { id: "i2", orderId: "o2", productId: "c", qty: 10, dueAt: 300 }];
  const c = coverage(items, [{ productId: "c", qty: 12, bestUntil: 200 }], [{ productId: "c", qty: 5, readyAt: 250, freshUntil: 900 }, { productId: "c", qty: 50, readyAt: 50, freshUntil: 90 }]);
  assert.deepEqual(c.get("i1"), { shelf: 10, coming: 0, missing: 0 });
  assert.deepEqual(c.get("i2"), { shelf: 0, coming: 5, missing: 5 });
});
