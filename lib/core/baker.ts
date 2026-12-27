import { canon, plain, words } from "./menu";

/** Persen tukang roti: semua bahan dibandingkan dengan berat tepung (tepung = 100%). */
export type BakerLine = { name: string; grams: number; flour: boolean; water?: number };

export function bakerPercent(lines: BakerLine[]) {
  const flour = lines.reduce((a, l) => a + (l.flour ? l.grams : 0), 0);
  const total = lines.reduce((a, l) => a + l.grams, 0);
  const water = lines.reduce((a, l) => a + (l.grams * (l.water ?? 0)) / 100, 0);
  return {
    flour,
    total,
    water,
    hydration: flour ? (water / flour) * 100 : 0,
    rows: lines.map((l) => ({ ...l, pct: flour ? (l.grams / flour) * 100 : 0 })),
  };
}

/** Sisa adonan yang menempel di mangkuk dan tangan ikut dihitung sebagai cadangan. */
export function scaleTo(lines: BakerLine[], pieces: number, gramsEach: number, lossPct: number) {
  const need = pieces * gramsEach;
  const target = need * (1 + lossPct / 100);
  const total = lines.reduce((a, l) => a + l.grams, 0);
  const k = total ? target / total : 0;
  return { factor: k, need, target, total, lines: lines.map((l) => ({ ...l, grams: l.grams * k })) };
}
export const roundTray = { area: (w: number, l: number) => w * l, disc: (d: number) => Math.PI * (d / 2) ** 2 };

/** Bahan yang dikenal: apakah termasuk tepung, dan berapa persen isinya berupa air. */
const TEPUNG = ["tepung", "terigu", "maizena", "tapioka", "kanji", "rye", "whole", "gandum", "sagu", "mocaf", "segitiga", "cakra", "kunci"];
const AIR: [string[], number][] = [
  [["santan"], 67], [["kental", "skm"], 27], [["krim", "whipping", "cream"], 60], [["bubuk"], 3], [["susu", "buttermilk", "uht"], 87], [["yogurt", "yoghurt"], 85], [["kuning"], 50], [["putih"], 88], [["telur", "telor"], 75], [["madu"], 17], [["sirup"], 30], [["mentega", "margarin", "butter"], 16],
  [["minyak"], 0], [["es", "air", "water"], 100], [["kopi", "teh", "jus", "sari"], 95], [["pisang"], 75], [["labu", "ubi", "kentang"], 78], [["stroberi", "nanas", "mangga"], 89], [["keju"], 45], [["ragi", "levain", "starter"], 0], [["gula", "garam", "cokelat", "kakao", "baking", "soda", "vanila", "kismis", "almond", "kacang", "wijen", "oat", "kayumanis", "pasta", "esens", "pewarna", "pengembang", "gulaaren"], 0],
];
/** `known: false` berarti Miette perlu bertanya, bukan menebak. */
export function readIngredient(name: string): { known: boolean; flour: boolean; water: number } {
  const w = words(name).map((x) => canon(x));
  if (!w.length) return { known: false, flour: false, water: 0 };
  if (/telur\s+putih|putih\s+telur/.test(plain(name))) return { known: true, flour: false, water: 88 };
  if (w.some((x) => x === "almond" || x === "kelapa") && w.some((x) => x === "tepung" || x === "bubuk")) return { known: false, flour: false, water: 0 };
  if (w.some((x) => TEPUNG.includes(x)) && !w.includes("bubuk")) return { known: true, flour: true, water: 0 };
  if (w.includes("bubuk")) return { known: true, flour: false, water: 0 };
  for (const [keys, water] of AIR) if (w.some((x) => keys.includes(x))) return { known: true, flour: false, water };
  return { known: false, flour: false, water: 0 };
}

const SIFAT: [number, string, string][] = [
  [40, "Sangat kering", "Mirip adonan mi atau kue kering."],
  [57, "Padat", "Mudah dibentuk, remahnya rapat. Cocok untuk bagel dan roti isi."],
  [66, "Lembut", "Kalis dan tidak lengket. Cocok untuk roti tawar dan roti manis."],
  [77, "Basah", "Rongganya besar dan kulitnya garing, seperti baguette."],
  [110, "Sangat basah", "Seperti ciabatta. Perlu loyang bertepi atau keranjang."],
];
/** Sifat adonan dari kadar airnya. Angka yang tidak masuk akal dijelaskan, tidak pernah merusak halaman. */
export function doughFeel(hydration: number, flour: number): { ok: boolean; title: string; text: string } {
  if (!Number.isFinite(hydration) || flour <= 0) return { ok: false, title: "Belum bisa dihitung", text: "Belum ada bahan yang berupa tepung." };
  const hit = SIFAT.find(([m]) => hydration < m);
  if (!hit) return { ok: false, title: "Lebih mirip adonan cair", text: "Tepungnya sedikit sekali dibanding air. Bila bukan resep adonan cair, cek lagi beratnya." };
  return { ok: true, title: hit[1], text: hit[2] };
}

/** Berat telur ayam tanpa kulit. */
export const EGG = 55;
/** Satuan stok ke gram. null untuk satuan yang tidak punya berat, misalnya lembar. */
export const gramsOf = (qty: number, unit: string): number | null => (unit === "g" || unit === "ml" ? qty : unit === "butir" ? qty * EGG : null);
export const unitsOf = (grams: number, unit: string): number | null => (unit === "g" || unit === "ml" ? Math.round(grams * 10) / 10 : unit === "butir" ? Math.round((grams / EGG) * 100) / 100 : null);
/** "9 butir" untuk baris telur, supaya tidak perlu menimbang telur satu per satu. */
export function eggCount(name: string, grams: number): number {
  const p = plain(name);
  return /\b(telur|telor)\b/.test(p) && !/putih|kuning/.test(p) && grams > 0 ? Math.round((grams / EGG) * 2) / 2 : 0;
}
