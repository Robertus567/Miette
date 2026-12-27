import "server-only";
import bcrypt from "bcryptjs";
import { DAY, HOUR, MIN, addDays, atClock, dayKey, iso, minuteOfDay, startOfDay } from "../core/time";
import { discounted, sellLifeHours, sellUntil } from "../core/freshness";
import { sameHours } from "../core/hours";
import type { BakeSpec } from "../core/oven";
import { sum } from "../core/format";
import { costOf, overheadPer, type CostInput } from "../core/pricing";
import { PRESETS } from "../core/perms";
import { makeBlock, type SiteDoc } from "../core/site";
import { insertMany, type Q, type Row } from "./db";

/**
 * Toko contoh "Kenanga Boulangerie". Semua nama orang dan nomor adalah rekaan.
 * Jadwal disusun relatif terhadap jam saat ini, jadi dapurnya selalu terlihat sedang bekerja.
 */
export const DEMO = { email: "juri@miette.id", password: "remahroti9", baker: "bagas.kenanga", kasir: "nadia.kenanga", slug: "kenanga", prefix: "demo" };

type Ing = [key: string, name: string, cat: string, unit: string, min: number, cost: number, lots: [qty: number, days: number | null][]];
const INGREDIENTS: Ing[] = [
  ["terigu", "Terigu protein tinggi", "Tepung", "g", 5000, 14, [[7200, 120], [10000, 160]]],
  ["terigu2", "Terigu protein sedang", "Tepung", "g", 3000, 12, [[8400, 110]]],
  ["almond", "Almond bubuk", "Tepung", "g", 400, 210, [[950, 60]]],
  ["mentega", "Mentega tawar", "Susu dan lemak", "g", 3000, 128, [[2600, 24]]],
  ["susu", "Susu segar", "Susu dan lemak", "ml", 2000, 19, [[1800, 2], [3000, 6]]],
  ["krim", "Krim kental", "Susu dan lemak", "ml", 1000, 72, [[1600, 9]]],
  ["keju", "Keju krim", "Susu dan lemak", "g", 500, 118, [[1100, 18]]],
  ["telur", "Telur", "Susu dan lemak", "butir", 30, 2100, [[74, 12]]],
  ["gula", "Gula pasir", "Pemanis", "g", 2000, 17.5, [[9200, null]]],
  ["aren", "Gula aren", "Pemanis", "g", 500, 38, [[1900, 200]]],
  ["ragi", "Ragi instan", "Pengembang", "g", 100, 115, [[82, 45]]],
  ["garam", "Garam laut", "Bumbu", "g", 300, 9, [[1800, null]]],
  ["kayumanis", "Kayu manis bubuk", "Bumbu", "g", 80, 165, [[260, 150]]],
  ["cokelat", "Cokelat batang 60%", "Isian", "g", 800, 158, [[2900, 180]]],
  ["pandan", "Sari pandan", "Isian", "ml", 100, 45, [[420, 30]]],
  ["stroberi", "Stroberi", "Buah", "g", 500, 68, [[1250, 3]]],
  ["pisang", "Pisang matang", "Buah", "g", 600, 16, [[1700, 3]]],
];

type Prod = { key: string; name: string; cat: string; art: string; price: number; desc: string; y: number; tray: number; prep: number; bake: number; after: number; chill: boolean; temp: number; labor: number; pack: number; shelf: number; lead: number; recipe: Record<string, number>; daily: number };
const P = (key: string, name: string, cat: string, art: string, price: number, desc: string, t: number[], recipe: Record<string, number>): Prod => {
  const [y, tray, prep, bake, after, temp, labor, pack, shelf, lead, daily] = t;
  return { key, name, cat, art, price, desc, y, tray, prep, bake, after, chill: "ragi" in recipe || key === "kukis", temp, labor, pack, shelf, lead, recipe, daily };
};
// [isi adonan, isi loyang, menyiapkan, oven, sampai siap, suhu, menit kerja, kemasan, segar (jam), minimal pesan (jam), laku per hari]
const PRODUCTS: Prod[] = [
  P("croissant", "Croissant Mentega", "Roti lipat", "croissant", 22000, "Dilipat tiga kali dengan mentega, renyah di luar dan berongga di dalam.", [24, 12, 120, 18, 30, 190, 95, 600, 14, 0, 26], { terigu: 1000, mentega: 560, susu: 480, gula: 110, ragi: 18, garam: 20, telur: 1 }),
  P("pain", "Pain au Chocolat", "Roti lipat", "pain", 26000, "Adonan croissant dengan dua batang cokelat 60% di tengahnya.", [20, 10, 120, 18, 30, 190, 95, 600, 14, 0, 14], { terigu: 900, mentega: 500, susu: 430, gula: 100, ragi: 16, garam: 18, cokelat: 400, telur: 1 }),
  P("rol", "Rol Kayu Manis", "Roti lipat", "rol", 21000, "Gulungan lembut berisi gula aren dan kayu manis, disiram krim keju.", [16, 8, 95, 20, 30, 180, 70, 700, 20, 0, 12], { terigu: 760, mentega: 210, susu: 360, telur: 2, aren: 220, kayumanis: 24, ragi: 12, keju: 220 }),
  P("baguette", "Baguette Tradisi", "Roti", "baguette", 28000, "Hanya tepung, air, ragi, dan garam. Diistirahatkan lama agar kulitnya garing.", [8, 4, 180, 25, 35, 230, 45, 800, 12, 0, 8], { terigu: 1500, ragi: 9, garam: 30 }),
  P("tawar", "Roti Tawar Susu", "Roti", "tawar", 34000, "Seratnya halus, cocok untuk sarapan anak-anak. Dipotong 10 lembar.", [4, 4, 120, 32, 55, 180, 45, 1200, 72, 0, 7], { terigu: 1100, susu: 720, mentega: 90, gula: 90, ragi: 13, garam: 20 }),
  P("sobek", "Roti Sobek Cokelat", "Roti", "sobek", 42000, "Delapan bantalan roti lembut berisi cokelat lumer, untuk dibagi.", [4, 2, 105, 24, 35, 175, 60, 2500, 48, 0, 6], { terigu: 800, susu: 380, telur: 2, mentega: 120, gula: 110, ragi: 12, cokelat: 320 }),
  P("brioche", "Brioche Gula Aren", "Roti", "brioche", 18000, "Roti kaya mentega dan telur dengan kerak gula aren.", [18, 9, 120, 16, 25, 180, 55, 500, 24, 0, 12], { terigu: 750, mentega: 330, telur: 6, aren: 160, susu: 140, ragi: 12, garam: 12 }),
  P("eclair", "Éclair Vanila", "Kue", "eclair", 19000, "Kulit sus tipis, vla vanila, dan lapisan cokelat mengilap.", [18, 9, 40, 28, 40, 185, 75, 700, 10, 0, 9], { terigu2: 260, mentega: 200, telur: 9, susu: 900, gula: 210, cokelat: 180 }),
  P("tart", "Tart Stroberi Mini", "Kue", "tart", 32000, "Kulit tart almond, krim vanila, dan stroberi segar dari Bandungan.", [12, 6, 45, 18, 45, 170, 80, 1200, 12, 6, 6], { terigu2: 330, almond: 120, mentega: 210, telur: 4, gula: 160, krim: 300, stroberi: 480 }),
  P("kue", "Kue Stroberi Ulang Tahun", "Kue pesanan", "kue", 295000, "Diameter 18 cm, tiga lapis bolu dengan krim segar. Tulisan di atas kue gratis.", [1, 1, 50, 35, 75, 170, 75, 9000, 36, 24, 0], { terigu2: 180, telur: 6, gula: 190, mentega: 80, susu: 90, krim: 520, stroberi: 320 }),
  P("bolu", "Bolu Pandan", "Kue", "bolu", 68000, "Loyang cincin 20 cm dengan sari pandan asli, tanpa pewarna.", [2, 2, 30, 40, 45, 165, 40, 3000, 60, 0, 3], { terigu2: 380, telur: 10, gula: 340, susu: 180, mentega: 150, pandan: 70 }),
  P("muffin", "Muffin Pisang", "Kue", "muffin", 16000, "Memakai pisang yang sudah sangat matang, jadi manisnya alami.", [12, 12, 20, 24, 25, 180, 30, 500, 48, 0, 9], { terigu2: 360, pisang: 520, telur: 3, gula: 170, mentega: 140, susu: 120 }),
  P("kukis", "Kukis Cokelat Garam", "Kue kering", "kukis", 14000, "Pinggir garing, tengah kenyal, ditabur garam laut.", [24, 12, 55, 12, 30, 175, 40, 400, 168, 0, 15], { terigu2: 620, mentega: 340, gula: 260, aren: 180, telur: 3, cokelat: 380, garam: 8 }),
  P("macaron", "Macaron Isi Enam", "Kue kering", "macaron", 78000, "Enam keping: frambos, pistachio, dan vanila.", [6, 2, 100, 15, 75, 145, 90, 4500, 96, 24, 2], { almond: 300, telur: 5, gula: 380, mentega: 180 }),
];

/** Sewa tempat dan perkiraan roti terjual sebulan di toko contoh: Rp600 per roti. */
const RENT = { month: 1_800_000, pieces: 3000 };

export type MenuItem = { key: string; name: string; art: string; price: number; cost: CostInput; recipe: { key: string; name: string; unit: string; qty: number; unitCost: number }[]; spec: BakeSpec & { temp: number; shelf: number } };
/** Resep toko contoh untuk peraga di halaman publik. Angkanya sama dengan yang muncul di mode coba. */
export const demoMenu = (keys: string[]): MenuItem[] => keys.map((k) => {
  const p = PRODUCTS.find((x) => x.key === k)!;
  const recipe = Object.entries(p.recipe).map(([key, qty]) => { const i = INGREDIENTS.find((x) => x[0] === key)!; return { key, name: i[1], unit: i[3], qty, unitCost: i[5] }; });
  return { key: k, name: p.name, art: p.art, price: p.price, recipe, spec: { pcsPerTray: p.tray, prepMin: p.prep, bakeMin: p.bake, afterMin: p.after, chill: p.chill, sellHours: sellLifeHours(p.shelf), temp: p.temp, shelf: p.shelf },
    cost: { materials: sum(recipe, (r) => r.qty * r.unitCost), yield: p.y, laborMin: p.labor, wagePerHour: 17000, bakeMin: p.bake, ovenLoads: Math.ceil(Math.ceil(p.y / p.tray) / 4), energyPerHour: 11000, packaging: p.pack, overhead: overheadPer(RENT.month, RENT.pieces), lossPct: 4 } };
});
export const menuCost = (m: MenuItem) => costOf(m.cost);

const pseudo = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};

export function demoSite(): SiteDoc {
  return {
    theme: { palette: "kobalt", font: "yeseva", corner: "bulat" },
    pages: [
      {
        id: "beranda", title: "Beranda", slug: "",
        blocks: [
          makeBlock("pengumuman", { text: "Pesanan kue ulang tahun paling lambat sehari sebelumnya." }),
          makeBlock("sampul", { eyebrow: "Kenanga Boulangerie, Semarang", title: "Croissant keluar oven saat kota baru bangun", text: "Kami memanggang dalam jumlah kecil, beberapa kali sehari, supaya yang kamu bawa pulang selalu masih hangat.", button: "Pesan untuk besok", target: "pesan", image: "art:croissant", side: "kanan", ratio: 50 }),
          makeBlock("vitrine"),
          makeBlock("jadwal"),
          makeBlock("sisa"),
          makeBlock("katalog", { title: "Semua yang kami panggang", columns: "4" }),
          makeBlock("cerita", { title: "Berawal dari satu oven di garasi", text: "Tahun 2019 Laras memanggang delapan baguette setiap Sabtu untuk tetangga di Jalan Kenanga. Sekarang ovennya dua dan yang mengantre dari luar kelurahan, tetapi adonannya masih diistirahatkan semalaman seperti dulu.", image: "art:boule", side: "kiri", ratio: 55 }),
          makeBlock("pesan"),
          makeBlock("kontak", { title: "Mampir ke Jalan Kenanga", text: "Parkir motor ada di samping toko." }),
        ],
      },
      {
        id: "pesanan-acara", title: "Pesanan acara", slug: "pesanan-acara",
        blocks: [
          makeBlock("cerita", { title: "Untuk rapat, syukuran, dan ulang tahun", text: "Kami melayani pesanan mulai 20 buah. Jadwal oven kami periksa dulu supaya semua roti matang di hari yang sama.", image: "art:kue", side: "kanan", ratio: 50 }, { bg: "lembut", space: "lega" }),
          makeBlock("langkah"),
          makeBlock("faq", { items: [{ q: "Berapa hari sebelumnya harus memesan?", a: "Roti biasa cukup beberapa jam sebelumnya. Kue ulang tahun dan macaron minimal sehari sebelumnya." }, { q: "Apakah boleh diambil orang lain?", a: "Boleh. Cukup sebutkan nama pemesan atau kode pesanannya." }, { q: "Apakah ada pilihan tanpa telur?", a: "Baguette dan roti tawar susu kami dibuat tanpa telur, tetapi dapurnya sama dengan produk yang memakai telur." }] }),
          makeBlock("ajakan"),
        ],
      },
    ],
  };
}

export async function seedShop(q: Q, o: { prefix: string; slug: string; guest: boolean; ownerId: string; ownerName: string }) {
  const id = (k: string) => `${o.prefix}-${k}`;
  const shop = id("toko");
  const now = Date.now();
  const today = dayKey(now);
  const rnd = pseudo(97);
  const site = demoSite();

  await insertMany(q, "shops", [{
    id: shop, owner_id: o.ownerId, name: "Kenanga Boulangerie", slug: o.slug, tagline: "Roti Prancis dari dapur kecil di Semarang", phone: "081200004321",
    address: "Jalan Kenanga No. 9, Semarang Tengah", city: "Semarang", instagram: "kenanga.boulangerie", kitchen_open: "04:00", kitchen_close: "21:30", hours: sameHours("07:00", "20:00"),
    wage_per_hour: 17000, energy_per_hour: 11000, loss_pct: 4, margin_pct: 70, rent_month: RENT.month, pieces_month: RENT.pieces, disc_auto: true, site_draft: site, site_live: site, published_at: iso(now), is_guest: o.guest, seeded_on: today,
  }], ["site_draft", "site_live", "hours"]);

  const staff = [
    { k: "bagas", name: "Bagas Pratama", username: DEMO.baker, title: "Baker", perms: PRESETS[0].perms },
    { k: "nadia", name: "Nadia Putri", username: DEMO.kasir, title: "Kasir", perms: PRESETS[1].perms },
  ];
  const hash = o.guest ? "" : await bcrypt.hash(DEMO.password, 10);
  await insertMany(q, "users", staff.map((s) => ({ id: id(`u-${s.k}`), username: o.guest ? null : s.username, name: s.name, pass_hash: hash, is_guest: o.guest })));
  await insertMany(q, "members", [
    { id: id("m-owner"), shop_id: shop, user_id: o.ownerId, role: "pemilik", title: "Pemilik", perms: [] },
    ...staff.map((s) => ({ id: id(`m-${s.k}`), shop_id: shop, user_id: id(`u-${s.k}`), role: "anggota", title: s.title, perms: s.perms })),
  ], ["perms"]);
  await insertMany(q, "ovens", [{ id: id("oven1"), shop_id: shop, name: "Oven Dek", trays: 4, created_at: iso(now - 2000) }, { id: id("oven2"), shop_id: shop, name: "Oven Kecil", trays: 2, created_at: iso(now - 1000) }]);

  await insertMany(q, "ingredients", INGREDIENTS.map(([k, name, category, unit, min_qty, unit_cost]) => ({ id: id(`b-${k}`), shop_id: shop, name, category, unit, min_qty, unit_cost })));
  await insertMany(q, "ingredient_lots", INGREDIENTS.flatMap(([k, , , , , , lots]) => lots.map(([qty, days], n) => ({ id: id(`bl-${k}-${n}`), ingredient_id: id(`b-${k}`), qty, expires_on: days === null ? null : addDays(today, days), bought_at: iso(now - 4 * DAY) }))));
  await insertMany(q, "products", PRODUCTS.map((p, n) => ({
    id: id(`p-${p.key}`), shop_id: shop, name: p.name, category: p.cat, description: p.desc, price: p.price, art: p.art, yield_pcs: p.y, pcs_per_tray: p.tray, prep_min: p.prep, bake_min: p.bake,
    cool_min: p.after, chill_ok: p.chill, bake_temp: p.temp, labor_min: p.labor, packaging_cost: p.pack, shelf_hours: p.shelf, lead_hours: p.lead, created_at: iso(now - (60 - n) * DAY),
  })));
  await insertMany(q, "recipe_items", PRODUCTS.flatMap((p) => Object.entries(p.recipe).map(([k, qty]) => ({ product_id: id(`p-${p.key}`), ingredient_id: id(`b-${k}`), qty }))));

  /* Isi etalase sekarang: ada yang baru, ada yang mendekati batas segar. */
  const lot = (k: string, qty: number, made: number, agoMin: number) => {
    const p = PRODUCTS.find((x) => x.key === k)!;
    const at = now - agoMin * MIN;
    return { id: id(`l-${k}-${agoMin}`), shop_id: shop, product_id: id(`p-${k}`), qty, made_qty: made, baked_at: iso(at), best_until: iso(at + p.shelf * HOUR), sell_until: iso(sellUntil(at, p.shelf)) };
  };
  await insertMany(q, "product_lots", [
    lot("croissant", 11, 24, 95), lot("pain", 6, 20, 80), lot("tawar", 5, 8, 900), lot("brioche", 7, 18, 1010), lot("brioche", 9, 18, 130), lot("rol", 4, 16, 840), lot("muffin", 8, 12, 500), lot("kukis", 21, 48, 2900), lot("bolu", 2, 4, 1300), lot("eclair", 5, 18, 370), lot("baguette", 2, 8, 600),
  ]);

  /* Jadwal oven. Di luar jam dapur, jadwalnya pindah ke pagi berikutnya. */
  const m = minuteOfDay(now);
  const live = m >= 5 * 60 && m <= 18 * 60;
  const morning = m < 5 * 60 ? startOfDay(now) : startOfDay(now) + DAY;
  const batch = (k: string, qty: number, oven: string, bakeStart: number, status: string, who: string) => {
    const p = PRODUCTS.find((x) => x.key === k)!;
    const end = bakeStart + p.bake * MIN;
    return { id: id(`f-${k}`), shop_id: shop, product_id: id(`p-${k}`), oven_id: id(oven), qty, trays: Math.ceil(qty / p.tray), prep_start: iso(bakeStart - p.prep * MIN), bake_start: iso(bakeStart), bake_end: iso(end), ready_at: iso(end + p.after * MIN), status, assignee_id: who ? id(who) : null };
  };
  const batches = live
    ? [batch("baguette", 8, "oven1", now - 13 * MIN, "panggang", "m-bagas"), batch("sobek", 4, "oven2", now + 32 * MIN, "aduk", "m-bagas"), batch("croissant", 24, "oven1", now + 155 * MIN, "rencana", "m-bagas")]
    : [batch("croissant", 24, "oven1", morning + 6.5 * HOUR, "rencana", "m-bagas"), batch("sobek", 4, "oven2", morning + 6.2 * HOUR, "rencana", "m-bagas"), batch("baguette", 8, "oven1", morning + 7.3 * HOUR, "rencana", "")];
  await insertMany(q, "batches", batches);

  /* Pesanan. Jam ambil selalu di jam buka toko. */
  const soon = (hoursAhead: number) => {
    const t = Math.ceil((now + hoursAhead * HOUR) / (30 * MIN)) * 30 * MIN;
    return t <= atClock(t, "19:30") && t >= atClock(t, "07:30") ? t : atClock(startOfDay(now) + DAY * (m > 12 * 60 ? 1 : 0), "09:00") + hoursAhead * 30 * MIN;
  };
  const day = (n: number, hhmm: string) => atClock(now + n * DAY, hhmm);
  type O = { k: string; c: string; ph: string; due: number; st: string; src: string; items: [string, number, string?][]; paid?: number; note?: string; ago: number };
  const open: O[] = [
    { k: "1", c: "Dewi Anggraini", ph: "081355502211", due: day(1, "15:00"), st: "baru", src: "website", items: [["kue", 1, "Selamat ulang tahun Raka"], ["macaron", 1]], note: "Tolong lilinnya angka 7.", ago: 25 },
    { k: "2", c: "Kedai Kopi Tuju", ph: "085700113344", due: day(1, "07:30"), st: "baru", src: "website", items: [["croissant", 30], ["pain", 12]], note: "Diambil kurir kedai, tolong dibungkus per 6.", ago: 70 },
    { k: "3", c: "Ratna Sari", ph: "087812340098", due: soon(4), st: "diproses", src: "chat", items: [["sobek", 2], ["brioche", 4]], paid: 1, ago: 240 },
    { k: "4", c: "SD Pelita Harapan", ph: "0243540011", due: day(2, "08:00"), st: "diproses", src: "manual", items: [["muffin", 40], ["rol", 24]], paid: 0.5, note: "Untuk rapat orang tua murid. Minta kuitansi.", ago: 1500 },
    { k: "5", c: "Hendra Wijaya", ph: "081900778812", due: soon(2), st: "siap", src: "website", items: [["tawar", 2], ["kukis", 6]], paid: 0, ago: 600 },
  ];
  const orders: Row[] = [];
  const items: Row[] = [];
  const txs: Row[] = [];
  const priceOf = (k: string) => PRODUCTS.find((p) => p.key === k)!;
  for (const x of open) {
    const total = sum(x.items, ([k, n]) => priceOf(k).price * n);
    const paid = Math.round((total * (x.paid ?? 0)) / 1000) * 1000;
    const oid = id(`o-${x.k}`);
    const code = `MT-K${x.k}7RA`;
    orders.push({ id: oid, shop_id: shop, code, customer: x.c, phone: x.ph, note: x.note ?? "", due_at: iso(x.due), status: x.st, source: x.src, total, paid, created_at: iso(now - x.ago * MIN), completed_at: null });
    x.items.forEach(([k, qty, note], n) => items.push({ id: id(`oi-${x.k}-${n}`), order_id: oid, product_id: id(`p-${k}`), name: priceOf(k).name, qty, price: priceOf(k).price, note: note ?? "", taken: {} }));
    if (paid) txs.push({ id: id(`t-o${x.k}`), shop_id: shop, kind: "masuk", category: "Penjualan", amount: paid, note: `${paid < total ? "Uang muka" : "Pembayaran"} ${code} (${x.c})`, order_id: oid, auto: true, method: "transfer", by_id: id("m-owner"), at: iso(now - x.ago * MIN + 10 * MIN) });
  }

  /* Riwayat 21 hari: penjualan kasir, belanja, dan roti yang diselamatkan. */
  const rescues: Row[] = [];
  const buyers = ["Pembeli toko", "Bu Tutik", "Pak Yusuf", "Mbak Ayu", "Pembeli toko", "Pembeli toko"];
  for (let d = 21; d >= 1; d--) {
    const base = startOfDay(now) - d * DAY;
    const busy = [0, 6].includes(new Date(base + 7 * HOUR).getUTCDay()) ? 1.35 : 1;
    const sold = new Map(PRODUCTS.filter((p) => p.daily).map((p) => [p.key, Math.round(p.daily * busy * (0.75 + rnd() * 0.5))]));
    for (let n = 0; n < 3; n++) {
      const oid = id(`h-${d}-${n}`);
      const at = base + (8.5 + n * 4 + rnd()) * HOUR;
      const lines = [...sold].filter((_, i) => i % 3 === n);
      const total = sum(lines, ([k, qty]) => priceOf(k).price * qty);
      orders.push({ id: oid, shop_id: shop, code: `MT-H${d}${n}`, customer: buyers[(d + n) % buyers.length], phone: "", note: "", due_at: iso(at), status: "selesai", source: "kasir", total, paid: total, created_at: iso(at), completed_at: iso(at) });
      lines.forEach(([k, qty], i) => items.push({ id: id(`hi-${d}-${n}-${i}`), order_id: oid, product_id: id(`p-${k}`), name: priceOf(k).name, qty, price: priceOf(k).price, note: "", taken: {} }));
      txs.push({ id: id(`t-h${d}-${n}`), shop_id: shop, kind: "masuk", category: "Penjualan", amount: total, note: `Kasir ${n === 0 ? "pagi" : n === 1 ? "siang" : "sore"}`, order_id: oid, auto: true, method: n === 1 ? "QRIS" : "tunai", by_id: id("m-nadia"), at: iso(at) });
    }
    const out = (k: string, category: string, amount: number, note: string, h: number) => txs.push({ id: id(`t-${k}-${d}`), shop_id: shop, kind: "keluar", category, amount, note, order_id: null, auto: false, method: "tunai", by_id: id("m-owner"), at: iso(base + h * HOUR) });
    if (d % 3 === 0) out("belanja", "Belanja bahan", 2150000 + Math.round(rnd() * 8) * 95000, "Tepung, mentega, telur, dan susu", 10);
    if (d % 7 === 0) out("gas", "Gas dan listrik", 485000, "Isi ulang gas oven", 9);
    if (d % 7 === 1) out("gaji", "Upah tim", 1650000, "Upah mingguan Bagas dan Nadia", 17);
    if (d === 15) out("kemasan", "Kemasan", 640000, "Kotak kue dan kantong kertas", 11);
    const rescue = (k: string, qty: number, action: string, note: string) => rescues.push({ id: id(`r-${d}-${k}-${action}`), shop_id: shop, product_id: id(`p-${k}`), name: priceOf(k).name, qty, action, value: action === "diskon" ? discounted(priceOf(k).price, 30) * qty : 0, note, at: iso(base + 19 * HOUR) });
    if (d % 2 === 0) rescue("croissant", 2 + Math.round(rnd() * 3), "diskon", "Terjual di jam terakhir");
    if (d % 3 === 0) rescue("brioche", 3 + Math.round(rnd() * 2), "donasi", "Panti Asuhan Sinar Kasih");
    if (d % 5 === 0) rescue("tawar", 1, "olah", "Jadi puding roti");
    if (d % 6 === 0) rescue("eclair", 2, "buang", "Vla sudah turun");
  }
  await insertMany(q, "orders", orders);
  await insertMany(q, "order_items", items, ["taken"]);
  await insertMany(q, "transactions", txs);
  await insertMany(q, "rescues", rescues);

  const who = (k: string) => (k ? id(k) : null);
  await insertMany(q, "tasks", [
    ...batches.filter((b) => b.assignee_id).map((b) => ({ id: `${b.id}-tugas`, shop_id: shop, title: `Buat ${b.qty} ${PRODUCTS.find((p) => id(`p-${p.key}`) === b.product_id)!.name}`, detail: "Dari Jadwal Produksi", order_id: null, batch_id: b.id, assignee_id: b.assignee_id, created_by: id("m-owner"), due_at: b.bake_end, status: b.status === "rencana" ? "antre" : "jalan", done_at: null })),
    { id: id("tg-hias"), shop_id: shop, title: "Tulis nama Raka di kue", detail: "Pakai krim cokelat, huruf sambung", order_id: id("o-1"), batch_id: null, assignee_id: who("m-owner"), created_by: id("m-owner"), due_at: iso(day(1, "13:00")), status: "antre", done_at: null },
    { id: id("tg-kotak"), shop_id: shop, title: "Lipat 20 kotak kue", detail: "Stok kotak di rak bawah", order_id: null, batch_id: null, assignee_id: who("m-nadia"), created_by: id("m-owner"), due_at: iso(soon(5)), status: "jalan", done_at: null },
    { id: id("tg-etalase"), shop_id: shop, title: "Lap kaca etalase", detail: "", order_id: null, batch_id: null, assignee_id: who("m-nadia"), created_by: id("m-owner"), due_at: iso(now - 5 * HOUR), status: "beres", done_at: iso(now - 5.2 * HOUR) },
  ]);
  const note = (n: number, kind: string, title: string, body: string, href: string, min: number, read = false) => ({ id: id(`n-${n}`), shop_id: shop, member_id: id("m-owner"), kind, title, body, href, dedupe: `contoh-${n}`, read_at: read ? iso(now) : null, created_at: iso(now - min * MIN) });
  await insertMany(q, "notifications", [
    note(1, "pesanan_baru", "Pesanan baru dari Dewi Anggraini", "1 Kue Stroberi Ulang Tahun, 1 Macaron Isi Enam. Diambil besok 15.00.", `/dapur/pesanan?pesanan=${id("o-1")}`, 25),
    note(2, "pesanan_baru", "Pesanan baru dari Kedai Kopi Tuju", "30 Croissant Mentega, 12 Pain au Chocolat. Diambil besok 07.30.", `/dapur/pesanan?pesanan=${id("o-2")}`, 70),
    note(3, "tugas_beres", "Nadia menyelesaikan: Lap kaca etalase", "", "/dapur/tim", 312, true),
  ]);
  return { shopId: shop, ownerMemberId: id("m-owner"), bakerMemberId: id("m-bagas") };
}

const fresh = async (q: Q) => {
  await q("delete from users where id like $1", [`${DEMO.prefix}-%`]);
  const owner = `${DEMO.prefix}-u-owner`;
  await q("insert into users (id, email, name, pass_hash) values ($1,$2,'Laras Ayuningtyas',$3)", [owner, DEMO.email, await bcrypt.hash(DEMO.password, 10)]);
  await seedShop(q, { prefix: DEMO.prefix, slug: DEMO.slug, guest: false, ownerId: owner, ownerName: "Laras Ayuningtyas" });
};

type Db = { q: Q; tx: <T>(fn: (q: Q) => Promise<T>) => Promise<T> };
/** Akun contoh dibuat sekali, lalu disegarkan setiap berganti hari supaya jadwalnya tidak basi. */
export async function ensureDemo(db: Db, force = false) {
  await db.tx(async (q) => {
    await q("select pg_advisory_xact_lock(90210)");
    const [s] = await q<{ d: string }>("select seeded_on::text as d from shops where id=$1", [`${DEMO.prefix}-toko`]);
    if (!force && s && s.d === dayKey(Date.now())) return;
    await fresh(q);
  });
}

/** Ruang coba: salinan toko contoh milik satu pengunjung. */
export async function createGuest(db: Db, as: "pemilik" | "baker") {
  const prefix = `coba-${crypto.randomUUID().slice(0, 13)}`;
  return db.tx(async (q) => {
    await q("delete from users where is_guest and created_at < now() - interval '2 days'");
    const owner = `${prefix}-u-owner`;
    await q("insert into users (id, name, is_guest) values ($1,'Laras Ayuningtyas',true)", [owner]);
    const r = await seedShop(q, { prefix, slug: `kenanga-${prefix.slice(5, 11)}`, guest: true, ownerId: owner, ownerName: "Laras" });
    return as === "baker" ? r.bakerMemberId : r.ownerMemberId;
  });
}
