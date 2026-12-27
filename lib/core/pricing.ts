/**
 * Harga pokok dan harga jual dihitung per adonan (satu resep), lalu dibagi per buah.
 * Bakery tidak membuat satu croissant; ia membuat satu adonan berisi 24. Listrik atau gas oven dan
 * tenaga melekat ke adonan, sedangkan kemasan dan biaya tempat melekat ke tiap buah.
 */
export type CostInput = {
  /** Total harga bahan satu adonan. */
  materials: number;
  /** Jumlah buah jadi dari satu adonan. */
  yield: number;
  /** Menit kerja tangan untuk satu adonan. */
  laborMin: number;
  wagePerHour: number;
  /** Menit oven menyala untuk satu kali panggang. 0 bila tidak memakai oven. */
  bakeMin: number;
  /** Berapa kali masuk oven supaya satu adonan matang. */
  ovenLoads: number;
  energyPerHour: number;
  /** Kemasan per buah. */
  packaging: number;
  /** Sewa, internet, dan biaya bulanan lain yang sudah dibagi per buah. */
  overhead?: number;
  /** Bahan yang tercecer, menempel, atau gagal (%). */
  lossPct: number;
};

export type CostParts = { materials: number; labor: number; energy: number; packaging: number; overhead: number };
export type CostResult = { perPiece: CostParts; hpp: number; batchTotal: number };

export function costOf(i: CostInput): CostResult {
  const y = Math.max(1, i.yield);
  const materials = (i.materials * (1 + i.lossPct / 100)) / y;
  const labor = ((i.laborMin / 60) * i.wagePerHour) / y;
  const energy = ((i.bakeMin / 60) * Math.max(1, i.ovenLoads) * i.energyPerHour) / y;
  const overhead = i.overhead ?? 0;
  const hpp = materials + labor + energy + i.packaging + overhead;
  return { perPiece: { materials, labor, energy, packaging: i.packaging, overhead }, hpp, batchTotal: hpp * y };
}

/** Biaya tempat per buah: biaya sebulan dibagi jumlah roti yang terjual sebulan. */
export const overheadPer = (monthly: number, piecesPerMonth: number) => (monthly > 0 && piecesPerMonth > 0 ? monthly / piecesPerMonth : 0);

/**
 * Membulatkan bagian-bagian harga ke rupiah utuh yang jumlahnya persis sama dengan harga jual.
 * Selisih pembulatan masuk ke untung, supaya modalnya tidak berubah.
 */
export function splitPrice(c: CostResult, price: number): { parts: CostParts; hpp: number; profit: number } {
  const r = Math.round;
  const parts = { materials: r(c.perPiece.materials), labor: r(c.perPiece.labor), energy: r(c.perPiece.energy), packaging: r(c.perPiece.packaging), overhead: r(c.perPiece.overhead) };
  const hpp = parts.materials + parts.labor + parts.energy + parts.packaging + parts.overhead;
  return { parts, hpp, profit: price - hpp };
}

/** Dibulatkan ke atas ke pecahan yang enak dibayar tunai. */
export function roundUp(n: number): number {
  const step = n >= 100_000 ? 5_000 : n >= 20_000 ? 1_000 : 500;
  return Math.ceil(n / step - 1e-9) * step;
}
export const suggestPrice = (hpp: number, marginPct: number) => roundUp(hpp * (1 + marginPct / 100));

export type Verdict = "rugi" | "tipis" | "sehat";
/** Untung sungguhan dilihat dari harga jual: di bawah 15% dianggap tipis untuk makanan segar. */
export function verdict(price: number, hpp: number): { state: Verdict; profit: number; pct: number } {
  const profit = price - hpp;
  const pct = price > 0 ? (profit / price) * 100 : 0;
  return { state: profit < 0 ? "rugi" : pct < 15 ? "tipis" : "sehat", profit, pct };
}

/** Uang yang diterima dibandingkan dengan tagihan. */
export function change(bill: number, received: number): { state: "kosong" | "kurang" | "pas" | "lebih"; paid: number; back: number; left: number } {
  if (received <= 0) return { state: "kosong", paid: 0, back: 0, left: bill };
  const paid = Math.min(bill, received);
  return { state: received < bill ? "kurang" : received === bill ? "pas" : "lebih", paid, back: Math.max(0, received - bill), left: Math.max(0, bill - received) };
}
/** Pecahan yang mungkin diberikan pembeli untuk sebuah tagihan. */
export function cashChips(bill: number): number[] {
  const out = new Set<number>([bill]);
  for (const n of [5_000, 10_000, 20_000, 50_000, 100_000]) { const up = Math.ceil(bill / n) * n; if (up > bill) out.add(up); }
  return [...out].sort((a, b) => a - b).slice(0, 5);
}
