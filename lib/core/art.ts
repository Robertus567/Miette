/** Foto produk bawaan: hasil render dari model 3D buatan sendiri (lihat components/three/breads.tsx). */
export const ARTS = [
  { key: "croissant", label: "Croissant" },
  { key: "pain", label: "Pain au chocolat" },
  { key: "baguette", label: "Baguette" },
  { key: "boule", label: "Roti bulat" },
  { key: "tawar", label: "Roti tawar" },
  { key: "sobek", label: "Roti sobek" },
  { key: "brioche", label: "Brioche" },
  { key: "rol", label: "Rol kayu manis" },
  { key: "eclair", label: "Éclair" },
  { key: "tart", label: "Tart buah" },
  { key: "kue", label: "Kue stroberi" },
  { key: "bolu", label: "Bolu pandan" },
  { key: "muffin", label: "Muffin" },
  { key: "kukis", label: "Kukis" },
  { key: "macaron", label: "Macaron" },
  { key: "donat", label: "Donat" },
] as const;
export type ArtKey = (typeof ARTS)[number]["key"];
export const isArt = (k: unknown): k is ArtKey => ARTS.some((a) => a.key === k);
export const artSrc = (k: string) => `/roti/${isArt(k) ? k : "croissant"}.webp`;
/** "" | "art:croissant" | "/api/gambar/ID" -> alamat gambar. */
export const imageSrc = (v: string) => (v.startsWith("art:") ? artSrc(v.slice(4)) : v);
