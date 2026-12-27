import { DAY, HOUR, MIN, atClock, duration, startOfDay } from "./time";

/**
 * Penjadwal produksi.
 *
 * Pemilik hanya mengisi tiga angka per roti: lama menyiapkan, lama di oven, dan lama sampai siap
 * diambil. Penjadwal menghitung mundur dari jam ambil, lalu mencari oven yang kosong. Roti yang
 * tidak memakai oven (donat goreng, kue kulkas) cukup dihitung mundur tanpa mencari oven.
 */
export type OvenSpec = { id: string; name: string; trays: number };
export type Busy = { ovenId: string; start: number; end: number; label?: string };
export type BakeSpec = {
  pcsPerTray: number;
  /** Mengaduk sampai siap dipanggang, termasuk menunggu adonan mengembang. */
  prepMin: number;
  /** 0 berarti tidak memakai oven. */
  bakeMin: number;
  /** Mendinginkan, menghias, dan membungkus. */
  afterMin: number;
  /** Adonannya boleh disimpan semalam di kulkas. */
  chill: boolean;
  /** Berapa jam roti boleh dijual sejak matang. */
  sellHours: number;
};
/** `lastDue`: jam ambil paling akhir bila beberapa pesanan digabung. Rotinya harus masih dijual sampai jam itu. */
export type Demand = { key: string; productId: string; qty: number; dueAt: number; lastDue?: number; spec: BakeSpec };
export type Kitchen = { open: string; close: string; now: number };

export type Load = {
  key: string;
  productId: string;
  /** null untuk roti tanpa oven. */
  ovenId: string | null;
  qty: number;
  trays: number;
  prepStart: number;
  bakeStart: number;
  bakeEnd: number;
  readyAt: number;
  dueAt: number;
  /** Selesai setelah jam ambil. */
  late: boolean;
  /** Adonan dibuat malam sebelumnya dan disimpan di kulkas. */
  overnight: boolean;
  /** Berapa menit panggangnya dimajukan dari jam ideal, dan oleh roti apa. */
  shiftMin: number;
  shiftBy: string;
};

/** Jeda membuka oven, menata loyang, dan mengatur ulang suhu. */
export const TURNOVER = 5 * MIN;

const clash = (busy: Busy[], ovenId: string, start: number, end: number) =>
  busy.find((b) => b.ovenId === ovenId && start < b.end + TURNOVER && end + TURNOVER > b.start);
const hours = (t: number, k: Kitchen) => ({ open: atClock(t, k.open), close: atClock(t, k.close) });

type Slot = { start: number; by: string };
/** Celah paling akhir yang selesai sebelum `latestEnd`, tidak lebih awal dari `floor`. */
function slotBefore(busy: Busy[], ovenId: string | null, latestEnd: number, bake: number, k: Kitchen, floor: number): Slot | null {
  let end = latestEnd;
  let by = "";
  for (let guard = 0; guard < 400; guard++) {
    const h = hours(end, k);
    if (end > h.close) end = h.close;
    if (end - bake < h.open) {
      end = hours(startOfDay(end) - DAY / 2, k).close;
      if (end < floor) return null;
      continue;
    }
    const start = end - bake;
    if (start < k.now || end < floor) return null;
    const hit = ovenId ? clash(busy, ovenId, start, end) : undefined;
    if (!hit) return { start, by };
    by ||= hit.label ?? "roti lain";
    end = hit.start - TURNOVER;
  }
  return null;
}

/** Celah paling awal yang mulai sesudah `earliest`. */
function slotAfter(busy: Busy[], ovenId: string | null, earliest: number, bake: number, k: Kitchen): number {
  let start = earliest;
  for (let guard = 0; guard < 400; guard++) {
    const h = hours(start, k);
    if (start < h.open) start = h.open;
    if (start + bake > h.close) {
      start = hours(startOfDay(start) + DAY * 1.5, k).open;
      continue;
    }
    const hit = ovenId ? clash(busy, ovenId, start, start + bake) : undefined;
    if (!hit) return start;
    start = hit.end + TURNOVER;
  }
  return start;
}

/** Kapan mulai menyiapkan. Bila harus sebelum dapur buka, adonan yang tahan dibuat malam sebelumnya. */
function prepFor(bakeStart: number, s: BakeSpec, k: Kitchen): { prepStart: number; overnight: boolean } | null {
  const direct = bakeStart - s.prepMin * MIN;
  if (direct >= hours(bakeStart, k).open) return { prepStart: direct, overnight: false };
  if (!s.chill || s.bakeMin === 0) return null;
  const evening = hours(startOfDay(bakeStart) - DAY / 2, k).close - s.prepMin * MIN;
  return { prepStart: Math.min(direct, evening), overnight: true };
}

/** Dipakai saat jam ambilnya tidak terkejar: jadwal paling awal yang tetap mengikuti jam dapur. */
function soonest(busy: Busy[], ovenId: string | null, earliest: number, start: number, s: BakeSpec, k: Kitchen): { bakeStart: number; prepStart: number; overnight: boolean } {
  const prep = s.prepMin * MIN;
  const bake = s.bakeMin * MIN;
  let bakeStart = slotAfter(busy, ovenId, earliest, bake, k);
  for (let i = 0; i < 4; i++) {
    const direct = bakeStart - prep;
    const open = hours(bakeStart, k).open;
    if (direct >= open || direct <= start) return { bakeStart, prepStart: Math.max(start, direct), overnight: false };
    if (s.chill && bake > 0) {
      const evening = hours(startOfDay(bakeStart) - DAY / 2, k).close - prep;
      return { bakeStart, prepStart: Math.max(start, Math.min(direct, evening)), overnight: true };
    }
    bakeStart = slotAfter(busy, ovenId, open + prep, bake, k);
  }
  return { bakeStart, prepStart: Math.max(start, bakeStart - prep), overnight: false };
}

/** Jam paling awal seseorang bisa mulai bekerja sejak sekarang. */
function nextWorkStart(k: Kitchen, need: number): number {
  const h = hours(k.now, k);
  if (k.now < h.open) return h.open;
  if (k.now + need > h.close) return hours(startOfDay(k.now) + DAY * 1.5, k).open;
  return k.now;
}

/**
 * Menyusun semua kebutuhan. Yang jam ambilnya paling akhir ditempatkan dulu supaya celah pagi
 * tetap tersedia untuk pesanan yang lebih awal.
 */
export function planLoads(demands: Demand[], ovens: OvenSpec[], existing: Busy[], k: Kitchen, names: Record<string, string> = {}): Load[] {
  const usable = ovens.filter((o) => o.trays > 0);
  const busy = [...existing];
  const out: Load[] = [];

  for (const d of [...demands].filter((x) => x.qty > 0).sort((a, b) => b.dueAt - a.dueAt)) {
    const s = d.spec;
    const cold = s.bakeMin <= 0;
    if (!cold && !usable.length) continue;
    const perTray = Math.max(1, s.pcsPerTray);
    const bake = Math.max(0, s.bakeMin) * MIN;
    const after = s.afterMin * MIN;
    const spots: (OvenSpec | null)[] = cold ? [null] : usable;
    // Roti yang matang terlalu awal sudah berhenti dijual saat diambil, jadi jadwal itu tidak dipakai.
    const floor = (d.lastDue ?? d.dueAt) - s.sellHours * HOUR;
    let left = d.qty;

    while (left > 0) {
      const latestEnd = d.dueAt - after;
      const trays = cold ? 0 : Math.ceil(left / perTray);
      type Pick = { oven: OvenSpec | null; bakeStart: number; prepStart: number; overnight: boolean; by: string };
      let pick: Pick | null = null;

      for (const oven of spots) {
        const slot = slotBefore(busy, oven?.id ?? null, latestEnd, bake, k, floor);
        if (!slot) continue;
        const p = prepFor(slot.start, s, k);
        if (!p || p.prepStart < k.now) continue;
        const cand = { oven, bakeStart: slot.start, by: slot.by, ...p };
        if (!pick || better(cand, pick, trays)) pick = cand;
      }

      if (!pick) {
        const prep = s.prepMin * MIN;
        const start = nextWorkStart(k, prep);
        for (const oven of spots) {
          const cand = { oven, by: "", ...soonest(busy, oven?.id ?? null, Math.max(start + prep, floor - bake), start, s, k) };
          if (!pick || cand.bakeStart < pick.bakeStart) pick = cand;
        }
      }
      if (!pick) break;

      const useTrays = pick.oven ? Math.min(trays, pick.oven.trays) : 0;
      const qty = pick.oven ? Math.min(left, useTrays * perTray) : left;
      const bakeEnd = pick.bakeStart + bake;
      const readyAt = bakeEnd + after;
      const late = readyAt > d.dueAt;
      out.push({
        key: d.key, productId: d.productId, ovenId: pick.oven?.id ?? null, qty, trays: useTrays,
        prepStart: pick.prepStart, bakeStart: pick.bakeStart, bakeEnd, readyAt, dueAt: d.dueAt, late, overnight: pick.overnight,
        shiftMin: late || !pick.by ? 0 : Math.round((latestEnd - bakeEnd) / MIN), shiftBy: late ? "" : pick.by,
      });
      if (pick.oven) busy.push({ ovenId: pick.oven.id, start: pick.bakeStart, end: bakeEnd, label: names[d.productId] ?? "roti lain" });
      left -= qty;
    }
  }
  return out.sort((a, b) => a.bakeStart - b.bakeStart);
}

/** Utamakan oven yang muat semua loyang, lalu celah paling dekat ke jam ambil (roti paling segar). */
function better(a: { oven: OvenSpec | null; bakeStart: number }, b: { oven: OvenSpec | null; bakeStart: number }, trays: number) {
  const fa = (a.oven?.trays ?? 0) >= trays;
  const fb = (b.oven?.trays ?? 0) >= trays;
  if (fa !== fb) return fa;
  if (a.bakeStart !== b.bakeStart) return a.bakeStart > b.bakeStart;
  return (a.oven?.trays ?? 0) < (b.oven?.trays ?? 0);
}

export type OvenSlot = { id: string; ovenId: string | null; bakeStart: number; bakeEnd: number };
/** Pasangan jadwal yang memakai oven sama di waktu yang bertabrakan. */
export function findClashes(slots: OvenSlot[]): Set<string> {
  const bad = new Set<string>();
  const sorted = slots.filter((s) => s.ovenId).sort((a, b) => a.bakeStart - b.bakeStart);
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

/** Satu kalimat yang menjelaskan kenapa jamnya begitu. Kosong bila jadwalnya biasa saja. */
export function whyTime(l: Pick<Load, "ovenId" | "overnight" | "shiftMin" | "shiftBy" | "late">, bakes = true): string {
  if (l.late) return "Jam ambilnya tidak terkejar. Ini jadwal yang paling cepat.";
  const out: string[] = [];
  if (!l.ovenId && !bakes) out.push("Tidak memakai oven.");
  if (l.overnight) out.push("Adonan dibuat malam sebelumnya dan disimpan di kulkas, karena paginya tidak sempat.");
  if (l.shiftMin > 0) out.push(`Dimajukan ${duration(l.shiftMin)} karena oven dipakai ${l.shiftBy}.`);
  return out.join(" ");
}
