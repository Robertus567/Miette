/** Izin per fitur. Pemilik selalu punya semuanya. */
export const PERMS = [
  { key: "comptoir.lihat", group: "Pesanan", label: "Melihat pesanan" },
  { key: "comptoir.kelola", group: "Pesanan", label: "Menerima dan mengubah pesanan", needs: "comptoir.lihat" },
  { key: "comptoir.bayar", group: "Pesanan", label: "Menerima pembayaran di kasir", needs: "comptoir.lihat" },
  { key: "vitrine.lihat", group: "Etalase & Menu", label: "Melihat etalase dan menu" },
  { key: "vitrine.kelola", group: "Etalase & Menu", label: "Mengubah menu dan resep", needs: "vitrine.lihat" },
  { key: "fournee.lihat", group: "Jadwal Produksi", label: "Melihat jadwal" },
  { key: "fournee.kelola", group: "Jadwal Produksi", label: "Menyusun dan menjalankan jadwal", needs: "fournee.lihat" },
  { key: "garde.lihat", group: "Stok Bahan", label: "Melihat stok bahan" },
  { key: "garde.kelola", group: "Stok Bahan", label: "Belanja dan mengubah bahan", needs: "garde.lihat" },
  { key: "prix.pakai", group: "Harga Jual", label: "Melihat modal dan menghitung harga" },
  { key: "sisa.kelola", group: "Roti Sisa", label: "Mengurus roti sisa" },
  { key: "caisse.lihat", group: "Keuangan", label: "Melihat keuangan" },
  { key: "caisse.kelola", group: "Keuangan", label: "Mencatat uang masuk dan keluar", needs: "caisse.lihat" },
  { key: "brigade.atur", group: "Tim & Tugas", label: "Membagi tugas ke anggota lain" },
  { key: "enseigne.kelola", group: "Website Toko", label: "Mengubah dan menerbitkan website" },
] as const;

export type Perm = (typeof PERMS)[number]["key"];
export const ALL_PERMS = PERMS.map((p) => p.key) as Perm[];

export const PRESETS: { name: string; hint: string; perms: Perm[] }[] = [
  { name: "Baker", hint: "Membuat roti sesuai jadwal dan mengurus roti sisa", perms: ["comptoir.lihat", "vitrine.lihat", "fournee.lihat", "fournee.kelola", "garde.lihat", "sisa.kelola"] },
  { name: "Kasir", hint: "Mencatat pesanan dan menerima pembayaran", perms: ["comptoir.lihat", "comptoir.kelola", "comptoir.bayar", "vitrine.lihat", "sisa.kelola"] },
  { name: "Admin", hint: "Mengurus belanja, keuangan, menu, dan website", perms: ["comptoir.lihat", "comptoir.kelola", "comptoir.bayar", "vitrine.lihat", "vitrine.kelola", "garde.lihat", "garde.kelola", "prix.pakai", "caisse.lihat", "caisse.kelola", "enseigne.kelola"] },
];

/** Izin lanjutan otomatis membawa izin dasarnya. */
export function normalizePerms(list: unknown): Perm[] {
  const set = new Set((Array.isArray(list) ? list : []).filter((p): p is Perm => ALL_PERMS.includes(p as Perm)));
  for (const p of PERMS) if (set.has(p.key) && "needs" in p) set.add(p.needs);
  return ALL_PERMS.filter((p) => set.has(p));
}
export type Access = { isOwner: boolean; perms: Perm[] };
export const can = (a: Access, p: Perm) => a.isOwner || a.perms.includes(p);
