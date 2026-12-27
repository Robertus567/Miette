import { DAY, MIN, atClock, startOfDay } from "./time";

/**
 * Penjadwal oven.
 *
 * Masalah: dapur kecil biasanya punya satu atau dua oven. Setiap roti punya suhu dan lama
 * panggang sendiri, dan adonan harus diaduk jauh sebelum masuk oven. Penjadwal menghitung mundur
 * dari jam ambil: dingin <- panggang <- istirahat <- aduk, lalu mencari celah oven yang kosong.
 */
export type OvenSpec = { id: string; name: string; trays: number };
export type Busy = { ovenId: string; start: number; end: number };
export type BakeSpec = { pcsPerTray: number; prepMin: number; proofMin: number; bakeMin: number; coolMin: number };
export type Demand = { key: string; productId: string; qty: number; dueAt: number; spec: BakeSpec };
export type Kitchen = { open: string; close: string; now: number };

export type Load = {
  key: string;
  productId: string;
  ovenId: string;
  qty: number;
  trays: number;
  prepStart: number;
  bakeStart: number;
  bakeEnd: number;
  readyAt: number;
  dueAt: number;
  /** Selesai setelah jam ambil. */
  late: boolean;
  /** Adonan dibuat malam sebelumnya dan diistirahatkan di kulkas. */
  overnight: boolean;
};

/** Jeda membuka oven, menata loyang, dan mengatur ulang suhu. */
export const TURNOVER = 5 * MIN;
/** Waktu membungkus sebelum pesanan diambil. */
export const PACKING = 15 * MIN;

const clash = (busy: Busy[], ovenId: string, start: number, end: number) =>
  busy.find((b) => b.ovenId === ovenId && start < b.end + TURNOVER && end + TURNOVER > b.start);

function hours(t: number, k: Kitchen) {
  return { open: atClock(t, k.open), close: atClock(t, k.close) };
}

/** Celah paling akhir yang selesai sebelum `latestEnd`. */
function slotBefore(busy: Busy[], oven: OvenSpec, latestEnd: number, bake: number, k: Kitchen): number | null {
  let end = latestEnd;
  for (let guard = 0; guard < 400; guard++) {
    const h = hours(end, k);
    if (end > h.close) end = h.close;
    if (end - bake < h.open) {
      end = hours(startOfDay(end) - DAY / 2, k).close;
      if (end < k.now) return null;
      continue;
    }
    const start = end - bake;
    if (start < k.now) return null;
    const hit = clash(busy, oven.id, start, end);
    if (!hit) return start;
    end = hit.start - TURNOVER;
  }
  return null;
}

/** Celah paling awal yang mulai sesudah `earliest`. */
function slotAfter(busy: Busy[], oven: OvenSpec, earliest: number, bake: number, k: Kitchen): number {
  let start = earliest;
  for (let guard = 0; guard < 400; guard++) {
    const h = hours(start, k);
    if (start < h.open) start = h.open;
    if (start + bake > h.close) {
      start = hours(startOfDay(start) + DAY * 1.5, k).open;
      continue;
    }
    const hit = clash(busy, oven.id, start, start + bake);
    if (!hit) return start;
    start = hit.end + TURNOVER;
  }
  return start;
}

/** Kapan harus mulai mengaduk agar bisa masuk oven pada `bakeStart`. */
function prepFor(bakeStart: number, s: BakeSpec, k: Kitchen): { prepStart: number; overnight: boolean } {
  const direct = bakeStart - (s.proofMin + s.prepMin) * MIN;
  if (direct >= hours(bakeStart, k).open) return { prepStart: direct, overnight: false };
  const evening = hours(startOfDay(bakeStart) - DAY / 2, k).close - s.prepMin * MIN;
  return { prepStart: Math.min(direct, evening), overnight: true };
}

/** Jam paling awal seseorang bisa mulai bekerja sejak sekarang. */
function nextWorkStart(k: Kitchen, need: number): number {
  const h = hours(k.now, k);
  if (k.now < h.open) return h.open;
  if (k.now + need > h.close) return hours(startOfDay(k.now) + DAY * 1.5, k).open;
  return k.now;
}

/**
 * Menyusun semua kebutuhan ke oven. Yang jam ambilnya paling akhir ditempatkan dulu supaya
 * celah pagi tetap tersedia untuk pesanan yang lebih awal.
 */
export function planLoads(demands: Demand[], ovens: OvenSpec[], existing: Busy[], k: Kitchen): Load[] {
  const usable = ovens.filter((o) => o.trays > 0);
  if (!usable.length) return [];
  const busy = [...existing];
  const out: Load[] = [];

  for (const d of [...demands].filter((x) => x.qty > 0).sort((a, b) => b.dueAt - a.dueAt)) {
    const s = d.spec;
    const perTray = Math.max(1, s.pcsPerTray);
    const bake = Math.max(1, s.bakeMin) * MIN;
    let left = d.qty;

    while (left > 0) {
      const latestEnd = d.dueAt - PACKING - s.coolMin * MIN;
      const trays = Math.ceil(left / perTray);
      type Pick = { oven: OvenSpec; bakeStart: number; prepStart: number; overnight: boolean };
      let pick: Pick | null = null;

      for (const oven of usable) {
        const bakeStart = slotBefore(busy, oven, latestEnd, bake, k);
        if (bakeStart === null) continue;
        const p = prepFor(bakeStart, s, k);
        if (p.prepStart < k.now) continue;
        const cand = { oven, bakeStart, ...p };
        if (!pick || better(cand, pick, trays)) pick = cand;
      }

      if (!pick) {
        const start = nextWorkStart(k, s.prepMin * MIN);
        const ready = start + (s.prepMin + s.proofMin) * MIN;
        for (const oven of usable) {
          const bakeStart = slotAfter(busy, oven, ready, bake, k);
          const cand = { oven, bakeStart, prepStart: start, overnight: bakeStart - ready > 6 * 60 * MIN };
          if (!pick || cand.bakeStart < pick.bakeStart) pick = cand;
        }
      }
      if (!pick) break;

      const useTrays = Math.min(trays, pick.oven.trays);
      const qty = Math.min(left, useTrays * perTray);
      const bakeEnd = pick.bakeStart + bake;
      const readyAt = bakeEnd + s.coolMin * MIN;
      out.push({
        key: d.key,
        productId: d.productId,
        ovenId: pick.oven.id,
        qty,
        trays: useTrays,
        prepStart: pick.prepStart,
        bakeStart: pick.bakeStart,
        bakeEnd,
        readyAt,
        dueAt: d.dueAt,
        late: readyAt > d.dueAt,
        overnight: pick.overnight,
      });
      busy.push({ ovenId: pick.oven.id, start: pick.bakeStart, end: bakeEnd });
      left -= qty;
    }
  }
  return out.sort((a, b) => a.bakeStart - b.bakeStart);
}

/** Utamakan oven yang muat semua loyang, lalu celah paling dekat ke jam ambil (roti paling segar). */
function better(a: { oven: OvenSpec; bakeStart: number }, b: { oven: OvenSpec; bakeStart: number }, trays: number) {
  const fa = a.oven.trays >= trays;
  const fb = b.oven.trays >= trays;
  if (fa !== fb) return fa;
  if (a.bakeStart !== b.bakeStart) return a.bakeStart > b.bakeStart;
  return a.oven.trays < b.oven.trays;
}

export type Slot = { id: string; ovenId: string; bakeStart: number; bakeEnd: number };
/** Pasangan jadwal yang memakai oven sama di waktu yang bertabrakan. */
export function findClashes(slots: Slot[]): Set<string> {
  const bad = new Set<string>();
  const sorted = [...slots].sort((a, b) => a.bakeStart - b.bakeStart);
  for (let i = 0; i < sorted.length; i++)
    for (let j = i + 1; j < sorted.length && sorted[j].bakeStart < sorted[i].bakeEnd; j++)
      if (sorted[i].ovenId === sorted[j].ovenId) {
        bad.add(sorted[i].id);
        bad.add(sorted[j].id);
      }
  return bad;
}

/** Berapa kali masuk oven untuk satu adonan, memakai oven terbesar. */
export const loadsFor = (pieces: number, pcsPerTray: number, ovenTrays: number) =>
  Math.max(1, Math.ceil(Math.ceil(pieces / Math.max(1, pcsPerTray)) / Math.max(1, ovenTrays)));
