import test from "node:test";
import assert from "node:assert/strict";
import { cashChips, change, costOf, overheadPer, roundUp, splitPrice, suggestPrice, verdict } from "../lib/core/pricing";
import { discountNow, discountSteps, discounted, freshness, sellGapHours, sellUntil, suggestBake } from "../lib/core/freshness";
import { findClashes, planLoads, type Demand } from "../lib/core/oven";
import { coverage } from "../lib/core/coverage";
import { mergeNeeds, scaleRecipe, takeFefo } from "../lib/core/stock";
import { costOfParts, priceTag, split } from "../lib/core/cart";
import { readTarget, safeUrl } from "../lib/core/site";
import { EGG, bakerPercent, doughFeel, eggCount, gramsOf, readIngredient, scaleTo, unitsOf } from "../lib/core/baker";
import { cleanHours, closedReason, lastOpen, openLabel, sameHours } from "../lib/core/hours";
import { HOUR, MIN, atClock, clock, dayKey, duration, fromLocalInput, relDay, toLocalInput } from "../lib/core/time";

const T = (s: string) => Date.parse(`${s}+07:00`);
const now = T("2027-01-05T06:00:00");
const spec = { pcsPerTray: 12, prepMin: 100, bakeMin: 20, afterMin: 30, chill: true, sellHours: 12 };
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

test("harga: pembulatan, putusan, dan bagian-bagian yang jumlahnya pas", () => {
  assert.equal(suggestPrice(7_950, 60), 13_000);
  assert.equal(roundUp(20_000), 20_000);
  assert.equal(verdict(7_000, 7_950).state, "rugi");
  assert.equal(verdict(9_000, 7_950).state, "tipis");
  assert.equal(verdict(13_000, 7_950).state, "sehat");
  const c = costOf({ materials: 101_111, yield: 23, laborMin: 95, wagePerHour: 17_000, bakeMin: 18, ovenLoads: 1, energyPerHour: 11_000, packaging: 600, overhead: overheadPer(1_800_000, 3_000), lossPct: 4 });
  const x = splitPrice(c, 22_000);
  assert.equal(Object.values(x.parts).reduce((a, n) => a + n, 0) + x.profit, 22_000);
  assert.equal(overheadPer(1_000_000, 0), 0);
});

test("bayar: kurang, pas, dan kembalian", () => {
  assert.deepEqual(change(134_000, 100_000), { state: "kurang", paid: 100_000, back: 0, left: 34_000 });
  assert.equal(change(134_000, 134_000).state, "pas");
  assert.deepEqual(change(134_000, 150_000), { state: "lebih", paid: 134_000, back: 16_000, left: 0 });
  assert.deepEqual(cashChips(134_000), [134_000, 135_000, 140_000, 150_000, 200_000]);
  assert.ok(cashChips(134_000).every((n) => n >= 134_000));
});

test("kesegaran: roti berhenti dijual sebelum batas segarnya", () => {
  assert.ok(Math.abs(sellGapHours(14) - 2.8) < 1e-9);
  assert.equal(sellGapHours(3), 1.5);
  assert.equal(sellGapHours(168), 12);
  const l = { baked: now, best: now + 10 * HOUR, sell: sellUntil(now, 10) };
  assert.equal(l.sell, now + 8 * HOUR);
  const at = (h: number) => freshness(l, now + h * HOUR).state;
  assert.deepEqual([1, 4, 6.5, 8, 10].map(at), ["hangat", "segar", "hemat", "simpan", "lewat"]);
});

test("diskon: naik bertahap, tidak menembus modal bahan, berhenti di batas jual", () => {
  for (const shelf of [4, 10, 14, 24, 72, 168]) {
    const l = { baked: now, best: now + shelf * HOUR, sell: sellUntil(now, shelf) };
    const s = discountSteps(l, 20_000, 5_000);
    assert.deepEqual(s.map((x) => x.pct), [20, 25, 30, 35, 40, 45, 50]);
    assert.ok(s.every((x, i) => x.from < l.sell && (!i || x.from > s[i - 1].from)));
    assert.equal(discountNow(s, l, s[0].from - 1), 0);
    assert.equal(discountNow(s, l, l.sell - 1), 50);
    assert.equal(discountNow(s, l, l.sell), 0);
  }
  const l = { baked: now, best: now + 10 * HOUR, sell: sellUntil(now, 10) };
  assert.equal(discountSteps(l, 20_000, 14_000).at(-1)!.pct, 30);
  assert.equal(discountSteps(l, 10_000, 12_000).length, 0);
  assert.equal(discounted(18_500, 20), 14_800);
  assert.equal(suggestBake(0, 0, 12), 0);
  assert.equal(suggestBake(20, 0, 12), 24);
});

test("jam buka: tiap hari bisa berbeda", () => {
  const h = sameHours("07:00", "19:00", [1]);
  h[2] = { open: "10:00", close: "15:00", off: false };
  assert.match(closedReason(h, T("2027-01-04T10:00:00")), /tutup setiap hari Senin/);
  assert.match(closedReason(h, T("2027-01-05T16:00:00")), /buka pukul 10\.00 sampai 15\.00/);
  assert.equal(closedReason(h, T("2027-01-06T19:00:00")), "");
  assert.equal(openLabel(h, T("2027-01-03T20:00:00")).text, "Tutup, buka lagi Selasa 10.00");
  assert.equal(openLabel(h, T("2027-01-05T06:00:00")).text, "Tutup, buka lagi hari ini 10.00");
  assert.equal(openLabel(h, T("2027-01-05T11:00:00")).open, true);
  assert.equal(cleanHours([{ open: "x" }, 1, 2, 3, 4, 5, 6])[0].open, "07:00");
});

test("stok: yang cepat kedaluwarsa dipakai dulu", () => {
  const r = takeFefo([{ id: "b", qty: 5, expires: "2027-02-01" }, { id: "c", qty: 9, expires: null }, { id: "a", qty: 2, expires: "2027-01-10" }], 6);
  assert.deepEqual(r.takes, [{ id: "a", qty: 2 }, { id: "b", qty: 4 }]);
  assert.equal(r.short, 0);
  assert.equal(takeFefo([{ id: "a", qty: 1, expires: null }], 3).short, 2);
  const m = mergeNeeds([scaleRecipe([{ ingredientId: "t", qty: 1000 }], 24, 12), [{ ingredientId: "t", qty: 100 }]]);
  assert.equal(m.get("t"), 600);
});

test("jadwal: dihitung mundur dari jam ambil", () => {
  const [l] = planLoads([demand("a", 12, "2027-01-05T12:00:00")], [{ id: "o", name: "Oven", trays: 2 }], [], kitchen);
  assert.equal(l.readyAt, T("2027-01-05T12:00:00"));
  assert.equal(l.bakeStart - l.prepStart, 100 * MIN);
  assert.equal(l.late, false);
  assert.equal(l.shiftMin, 0);
});

test("jadwal: oven yang sibuk membuat jadwal dimajukan, lengkap dengan alasannya", () => {
  const end = T("2027-01-05T12:00:00") - 30 * MIN;
  const [l] = planLoads([demand("a", 12, "2027-01-05T12:00:00")], [{ id: "o", name: "Oven", trays: 2 }], [{ ovenId: "o", start: end - 15 * MIN, end: end + 10 * MIN, label: "Baguette" }], kitchen);
  assert.equal(l.shiftBy, "Baguette");
  assert.equal(l.shiftMin, 20);
  assert.equal(l.late, false);
});

test("jadwal: kue kulkas dan donat goreng tidak memakai oven", () => {
  const cold = { ...spec, bakeMin: 0 };
  const loads = planLoads([demand("a", 100, "2027-01-05T12:00:00", cold), demand("b", 12, "2027-01-05T12:00:00")], [{ id: "o", name: "Oven", trays: 1 }], [], kitchen);
  const a = loads.filter((l) => l.key === "a");
  assert.deepEqual([a.length, a[0].ovenId, a[0].qty, a[0].late], [1, null, 100, false]);
  assert.equal(planLoads([demand("a", 9, "2027-01-05T12:00:00", cold)], [], [], kitchen).length, 1);
});

test("jadwal: pesanan mustahil ditandai terlambat, bukan disembunyikan", () => {
  const [l] = planLoads([demand("a", 12, "2027-01-05T06:30:00")], [{ id: "o", name: "Oven", trays: 2 }], [], kitchen);
  assert.equal(l.late, true);
  assert.ok(l.prepStart >= now);
});

test("jadwal: pesanan subuh memakai adonan malam hanya bila tahan di kulkas", () => {
  const ov = [{ id: "o", name: "Oven", trays: 2 }];
  const [l] = planLoads([demand("a", 12, "2027-01-06T05:15:00")], ov, [], kitchen);
  assert.deepEqual([l.overnight, l.late], [true, false]);
  assert.ok(l.prepStart + spec.prepMin * MIN <= atClock(T("2027-01-05T12:00:00"), "21:00"));
  const [m] = planLoads([demand("a", 12, "2027-01-06T05:15:00", { ...spec, chill: false, sellHours: 6 })], ov, [], kitchen);
  assert.deepEqual([m.overnight, m.late], [false, true]);
});

/** Banyak dapur acak: apa pun isinya, aturan dasarnya tidak boleh dilanggar. */
test("jadwal: 400 dapur acak yang ramai tetap masuk akal", () => {
  let seed = 11;
  const rnd = (n: number) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  for (let round = 0; round < 400; round++) {
    const at = now + rnd(24 * 60) * MIN;
    const k = { open: ["03:00", "04:00", "07:00"][rnd(3)], close: ["18:00", "21:00", "23:00"][rnd(3)], now: at };
    const ovens = Array.from({ length: 1 + rnd(3) }, (_, i) => ({ id: `o${i}`, name: `Oven ${i}`, trays: 1 + rnd(5) }));
    const busy = Array.from({ length: rnd(5) }, () => { const start = at + rnd(30 * 60) * MIN; return { ovenId: `o${rnd(ovens.length)}`, start, end: start + (10 + rnd(50)) * MIN, label: "lama" }; });
    const ds: Demand[] = Array.from({ length: 1 + rnd(12) }, (_, i) => {
      const sellHours = 5 + rnd(60);
      return { key: `k${i}`, productId: `p${i}`, qty: 1 + rnd(120), dueAt: at + rnd(72 * 60) * MIN, spec: { pcsPerTray: 1 + rnd(16), prepMin: 10 + rnd(200), bakeMin: rnd(6) ? 8 + rnd(50) : 0, afterMin: rnd(90), chill: rnd(2) === 0, sellHours } };
    });
    const loads = planLoads(ds, ovens, busy, k);
    const slots = [...loads.map((l, i) => ({ id: `l${i}`, ...l }))];
    for (const l of slots) {
      const d = ds.find((x) => x.key === l.key)!;
      assert.ok(l.prepStart >= at, "tidak dimulai di masa lalu");
      assert.ok(l.prepStart + d.spec.prepMin * MIN <= l.bakeStart, "adonan selesai sebelum dipanggang");
      assert.equal(l.bakeEnd - l.bakeStart, d.spec.bakeMin * MIN);
      assert.equal(l.readyAt, l.bakeEnd + d.spec.afterMin * MIN);
      assert.equal(l.late, l.readyAt > d.dueAt, "terlambat selalu ditandai");
      if (!l.late) assert.ok(l.bakeEnd + d.spec.sellHours * HOUR >= d.dueAt, "masih dijual saat diambil");
      if (d.spec.bakeMin) assert.ok(l.bakeStart >= atClock(l.bakeStart, k.open) && l.bakeEnd <= atClock(l.bakeStart, k.close), "di dalam jam dapur");
      if (l.ovenId) {
        assert.ok(l.trays <= ovens.find((o) => o.id === l.ovenId)!.trays, "loyang muat");
        assert.ok(!busy.some((b) => b.ovenId === l.ovenId && l.bakeStart < b.end && l.bakeEnd > b.start), "tidak menabrak jadwal lama");
      }
    }
    assert.equal(findClashes(slots).size, 0, "tidak ada yang bertabrakan");
    for (const d of ds) assert.equal(loads.filter((l) => l.key === d.key).reduce((a, l) => a + l.qty, 0), d.qty, "jumlahnya utuh");
  }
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

test("takaran: isian aneh tidak merusak halaman", () => {
  for (const lines of [[], [{ name: "Ragi", grams: 9, flour: true }, { name: "Air", grams: 1050, flour: false, water: 100 }], [{ name: "Terigu", grams: 1, flour: true }, { name: "Susu", grams: 900, flour: false, water: 87 }], [{ name: "Air", grams: 500, flour: false, water: 100 }], [{ name: "x", grams: 0, flour: true }]]) {
    const p = bakerPercent(lines);
    const f = doughFeel(p.hydration, p.flour);
    assert.ok(f.title && f.text && !f.ok);
  }
  assert.equal(doughFeel(65, 1000).title, "Lembut");
});

test("takaran: bahan dikenali, yang asing ditanyakan", () => {
  const f = (n: string) => { const r = readIngredient(n); return [r.known, r.flour, r.water]; };
  assert.deepEqual(f("Tepung terigu protein tinggi"), [true, true, 0]);
  assert.deepEqual(f("Terigu"), [true, true, 0]);
  assert.deepEqual(f("Maizena"), [true, true, 0]);
  assert.deepEqual(f("Susu segar"), [true, false, 87]);
  assert.deepEqual(f("Susu bubuk"), [true, false, 0]);
  assert.deepEqual(f("Air es"), [true, false, 100]);
  assert.deepEqual(f("Telur"), [true, false, 75]);
  assert.deepEqual(f("Ragi instan"), [true, false, 0]);
  assert.deepEqual(f("Garam"), [true, false, 0]);
  assert.deepEqual(f("Mentega tawar"), [true, false, 16]);
  assert.deepEqual(f("Kayu manis bubuk"), [true, false, 0]);
  assert.equal(f("Serbuk ajaib")[0], false);
  assert.equal(f("")[0], false);
});

test("kecukupan: roti yang tidak lagi dijual saat diambil tidak dihitung", () => {
  const items = [{ id: "i1", orderId: "o1", productId: "c", qty: 10, dueAt: 100 }, { id: "i2", orderId: "o2", productId: "c", qty: 10, dueAt: 300 }];
  const c = coverage(items, [{ id: "L", productId: "c", qty: 12, sellUntil: 200 }], [{ productId: "c", qty: 5, readyAt: 250, freshUntil: 900 }, { productId: "c", qty: 50, readyAt: 50, freshUntil: 90 }]);
  assert.deepEqual(c.get("i1"), { shelf: 10, coming: 0, late: 0, missing: 0 });
  assert.deepEqual(c.get("i2"), { shelf: 0, coming: 5, late: 0, missing: 5 });
  assert.equal(c.reserved.get("L"), 10);
});

test("kecukupan: roti hemat hanya dipakai pesanan yang datang sebelum diskonnya, jadwal terlambat tidak dihitung dua kali", () => {
  const it = (id: string, createdAt: number) => ({ id, orderId: id, productId: "c", qty: 4, dueAt: 100, createdAt });
  const lot = [{ id: "L", productId: "c", qty: 9, sellUntil: 500, discSince: 50 }];
  assert.equal(coverage([it("lama", 10)], lot, []).get("lama")!.shelf, 4);
  assert.equal(coverage([it("baru", 60)], lot, []).get("baru")!.missing, 4);
  const late = coverage([it("x", 60)], [], [{ productId: "c", qty: 4, readyAt: 180, freshUntil: 900, dueAt: 100 }]);
  assert.deepEqual(late.get("x"), { shelf: 0, coming: 0, late: 4, missing: 0 });
});

test("pesanan: jadwal yang terlambat tetap milik pesanan yang memintanya", () => {
  const items = [{ id: "A", orderId: "a", productId: "c", qty: 24, dueAt: 100 * MIN }, { id: "B", orderId: "b", productId: "c", qty: 10, dueAt: 300 * MIN }];
  const c = coverage(items, [], [{ productId: "c", qty: 34, readyAt: 200 * MIN, freshUntil: 900 * MIN, dueAt: 100 * MIN }]);
  assert.deepEqual([c.get("A")!.late, c.get("A")!.missing], [24, 0]);
  assert.deepEqual([c.get("B")!.coming, c.get("B")!.missing], [10, 0]);
});

test("keranjang: harga hemat hanya untuk roti yang diambil sebelum batasnya", () => {
  const lot = (lotId: string, qty: number, price: number, until: string) => ({ lotId, qty, price, until: `2027-01-05T${until}:00+07:00` });
  const p = { price: 18_000, stock: 5, cheap: [lot("a", 3, 14_000, "20:00"), lot("b", 2, 12_000, "12:00")] };
  assert.deepEqual(split(p, 7, T("2027-01-05T10:00:00"), now).map((x) => [x.lotId, x.qty]), [["b", 2], ["a", 3], [null, 2]]);
  assert.deepEqual(split(p, 4, T("2027-01-05T15:00:00"), now).map((x) => [x.lotId, x.qty]), [["a", 3], [null, 1]]);
  assert.deepEqual(split(p, 4, T("2027-01-06T08:00:00"), now), [{ lotId: null, qty: 4, price: 18_000 }]);
  assert.equal(costOfParts(split(p, 7, T("2027-01-05T10:00:00"), now)), 2 * 12_000 + 3 * 14_000 + 2 * 18_000);
  assert.deepEqual(priceTag(p, now).cheap, { price: 12_000, qty: 2, until: T("2027-01-05T12:00:00") });
  assert.equal(priceTag(p, T("2027-01-05T21:00:00")).cheap, null, "sesudah batasnya harga kembali biasa");
  assert.equal(priceTag({ ...p, stock: 0 }, now).only, true);
});

test("jam buka: batas jual tidak melewati jam tutup terakhir", () => {
  const h = sameHours("07:00", "20:00", [0]);
  assert.equal(lastOpen(h, T("2027-01-05T23:00:00")), T("2027-01-05T20:00:00"));
  assert.equal(lastOpen(h, T("2027-01-05T15:00:00")), T("2027-01-05T15:00:00"));
  assert.equal(lastOpen(h, T("2027-01-05T05:00:00")), T("2027-01-04T20:00:00"));
  assert.equal(lastOpen(h, T("2027-01-03T12:00:00")), T("2027-01-02T20:00:00"), "Minggu libur, jadi mundur ke Sabtu");
});

test("editor: alamat tombol dibaca aman", () => {
  assert.equal(safeUrl("instagram.com/kenanga"), "https://instagram.com/kenanga");
  assert.equal(safeUrl("toko@contoh.id"), "mailto:toko@contoh.id");
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "//jahat.com", "/\\jahat.com", "halo dunia", ""]) assert.equal(safeUrl(bad), "", bad);
  assert.deepEqual(readTarget("hal:abc"), { kind: "hal", id: "abc" });
  assert.deepEqual(readTarget("url:x.id"), { kind: "url", url: "x.id" });
  assert.deepEqual(readTarget(undefined), { kind: "pesan" });
});

test("takaran: telur dihitung butir, bahan lain gram", () => {
  assert.equal(gramsOf(2, "butir"), 2 * EGG);
  assert.equal(unitsOf(2 * EGG, "butir"), 2);
  assert.equal(gramsOf(3, "lembar"), null);
  assert.equal(eggCount("Telur", 4 * EGG), 4);
  assert.equal(eggCount("Kuning telur", 100), 0);
  assert.equal(eggCount("Tepung", 100), 0);
});
