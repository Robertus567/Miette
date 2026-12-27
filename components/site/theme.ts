import type { CSSProperties } from "react";
import { CORNERS, FONTS, PALETTES, type SiteDoc } from "@/lib/core/site";

/** Warna, huruf, dan sudut pilihan pemilik toko sebagai variabel CSS. */
export function themeVars(doc: SiteDoc): CSSProperties {
  const p = PALETTES.find((x) => x.key === doc.theme.palette) ?? PALETTES[0], f = FONTS.find((x) => x.key === doc.theme.font) ?? FONTS[0], r = CORNERS.find((x) => x.key === doc.theme.corner)?.px ?? 24;
  return { "--bg": p.bg, "--soft": p.soft, "--ink": p.ink, "--mutedink": p.muted, "--brand": p.brand, "--onbrand": p.onBrand, "--dark": p.dark, "--line": p.line, "--ring": `${p.brand}26`, "--disp": f.display, "--dispw": f.weight, "--r": `${r}px`, "--rs": `${Math.max(2, Math.round(r * 0.55))}px` } as CSSProperties;
}
