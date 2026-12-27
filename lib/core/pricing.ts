/**
 * Juste Prix: harga pokok dan harga jual dihitung per adonan (satu resep), lalu dibagi per buah.
 * Bakery tidak membuat satu croissant; ia membuat satu adonan berisi 24. Listrik/gas oven dan
 * tenaga melekat ke adonan, sedangkan kemasan melekat ke tiap buah.
 */
export type CostInput = {
  /** Total harga bahan satu adonan. */
  materials: number;
  /** Jumlah buah jadi dari satu adonan. */
  yield: number;
  /** Menit kerja tangan untuk satu adonan. */
  laborMin: number;
  wagePerHour: number;
  /** Menit oven menyala untuk satu kali panggang. */
  bakeMin: number;
  /** Berapa kali masuk oven supaya satu adonan matang. */
  ovenLoads: number;
  energyPerHour: number;
  /** Kemasan per buah. */
  packaging: number;
  /** Bahan yang tercecer, menempel, atau gagal (%). */
  lossPct: number;
};

export type CostResult = {
  perPiece: { materials: number; labor: number; energy: number; packaging: number };
  hpp: number;
  batchTotal: number;
};

export function costOf(i: CostInput): CostResult {
  const y = Math.max(1, i.yield);
  const materials = (i.materials * (1 + i.lossPct / 100)) / y;
  const labor = ((i.laborMin / 60) * i.wagePerHour) / y;
  const energy = ((i.bakeMin / 60) * Math.max(1, i.ovenLoads) * i.energyPerHour) / y;
  const hpp = materials + labor + energy + i.packaging;
  return { perPiece: { materials, labor, energy, packaging: i.packaging }, hpp, batchTotal: hpp * y };
}

/** Dibulatkan ke atas ke pecahan yang enak dibayar tunai. */
export function roundUp(n: number): number {
  const step = n >= 100_000 ? 5_000 : n >= 20_000 ? 1_000 : 500;
  return Math.ceil(n / step - 1e-9) * step;
}

export type Channel = { store: number; reseller: number; app: number };

/**
 * - Toko: HPP ditambah untung.
 * - Titip jual: separuh untung, sisanya jatah warung. Tidak pernah melebihi harga toko.
 * - Aplikasi antar: dinaikkan supaya setelah dipotong komisi, uang yang diterima tetap seharga toko.
 */
export function pricesFor(hpp: number, marginPct: number, appFeePct: number): Channel {
  const store = roundUp(hpp * (1 + marginPct / 100));
  const reseller = Math.min(store, roundUp(hpp * (1 + marginPct / 200)));
  const app = roundUp(store / (1 - Math.min(60, Math.max(0, appFeePct)) / 100));
  return { store, reseller, app };
}

export type Verdict = "rugi" | "tipis" | "sehat";
/** Untung sungguhan dilihat dari harga jual: di bawah 15% dianggap tipis untuk makanan segar. */
export function verdict(price: number, hpp: number): { state: Verdict; profit: number; pct: number } {
  const profit = price - hpp;
  const pct = price > 0 ? (profit / price) * 100 : 0;
  return { state: profit < 0 ? "rugi" : pct < 15 ? "tipis" : "sehat", profit, pct };
}
