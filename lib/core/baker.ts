/** Persen tukang roti: semua bahan dibandingkan dengan berat tepung (tepung = 100%). */
export type BakerLine = { name: string; grams: number; flour: boolean; water?: number };

export function bakerPercent(lines: BakerLine[]) {
  const flour = lines.reduce((a, l) => a + (l.flour ? l.grams : 0), 0);
  const total = lines.reduce((a, l) => a + l.grams, 0);
  const water = lines.reduce((a, l) => a + (l.grams * (l.water ?? 0)) / 100, 0);
  return {
    flour,
    total,
    hydration: flour ? (water / flour) * 100 : 0,
    rows: lines.map((l) => ({ ...l, pct: flour ? (l.grams / flour) * 100 : 0 })),
  };
}

/** Sisa adonan yang menempel di mangkuk dan menguap saat dipanggang ikut dihitung. */
export function scaleTo(lines: BakerLine[], pieces: number, gramsEach: number, lossPct: number) {
  const target = pieces * gramsEach * (1 + lossPct / 100);
  const total = lines.reduce((a, l) => a + l.grams, 0);
  const k = total ? target / total : 0;
  return { factor: k, target, lines: lines.map((l) => ({ ...l, grams: l.grams * k })) };
}
export const roundTray = { area: (w: number, l: number) => w * l, disc: (d: number) => Math.PI * (d / 2) ** 2 };
