/** Izin per fitur. Pemilik selalu punya semuanya. */
export const PERMS = [
  { key: "comptoir.lihat", group: "Comptoir", label: "Melihat pesanan" },
  { key: "comptoir.kelola", group: "Comptoir", label: "Menerima dan mengubah pesanan", needs: "comptoir.lihat" },
  { key: "comptoir.bayar", group: "Comptoir", label: "Mencatat pembayaran dan kasir", needs: "comptoir.lihat" },
  { key: "vitrine.lihat", group: "Vitrine", label: "Melihat etalase dan produk" },
  { key: "vitrine.kelola", group: "Vitrine", label: "Mengubah produk dan resep", needs: "vitrine.lihat" },
  { key: "fournee.lihat", group: "Fournée", label: "Melihat jadwal oven" },
  { key: "fournee.kelola", group: "Fournée", label: "Menyusun dan menjalankan jadwal", needs: "fournee.lihat" },
  { key: "garde.lihat", group: "Garde-Manger", label: "Melihat stok bahan" },
  { key: "garde.kelola", group: "Garde-Manger", label: "Belanja dan mengubah bahan", needs: "garde.lihat" },
  { key: "prix.pakai", group: "Juste Prix", label: "Melihat modal dan menghitung harga" },
  { key: "sisa.kelola", group: "Dernière Miette", label: "Mengurus roti sisa" },
  { key: "caisse.lihat", group: "Caisse", label: "Melihat keuangan" },
  { key: "caisse.kelola", group: "Caisse", label: "Mencatat uang masuk dan keluar", needs: "caisse.lihat" },
  { key: "brigade.atur", group: "Brigade", label: "Membagi tugas ke anggota lain" },
  { key: "enseigne.kelola", group: "Enseigne", label: "Mengubah dan menerbitkan website" },
] as const;

export type Perm = (typeof PERMS)[number]["key"];
export const ALL_PERMS = PERMS.map((p) => p.key) as Perm[];

export const PRESETS: { name: string; hint: string; perms: Perm[] }[] = [
  { name: "Baker", hint: "Mengaduk dan menjaga oven", perms: ["comptoir.lihat", "vitrine.lihat", "fournee.lihat", "fournee.kelola", "garde.lihat", "sisa.kelola"] },
  { name: "Kasir", hint: "Melayani pembeli", perms: ["comptoir.lihat", "comptoir.kelola", "comptoir.bayar", "vitrine.lihat", "sisa.kelola"] },
  { name: "Admin", hint: "Belanja, uang, dan website", perms: ["comptoir.lihat", "comptoir.kelola", "comptoir.bayar", "vitrine.lihat", "vitrine.kelola", "garde.lihat", "garde.kelola", "prix.pakai", "caisse.lihat", "caisse.kelola", "enseigne.kelola"] },
];

/** Izin lanjutan otomatis membawa izin dasarnya. */
export function normalizePerms(list: unknown): Perm[] {
  const set = new Set((Array.isArray(list) ? list : []).filter((p): p is Perm => ALL_PERMS.includes(p as Perm)));
  for (const p of PERMS) if (set.has(p.key) && "needs" in p) set.add(p.needs);
  return ALL_PERMS.filter((p) => set.has(p));
}
export type Access = { isOwner: boolean; perms: Perm[] };
export const can = (a: Access, p: Perm) => a.isOwner || a.perms.includes(p);
