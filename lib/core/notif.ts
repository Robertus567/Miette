import type { Perm } from "./perms";

/** Semua hal yang bisa berbunyi di lonceng, siapa yang menerimanya, dan kelompoknya. Pengaturan hanya memilih per kelompok. */
export const NOTIF = {
  pesanan_baru: { label: "Pesanan baru masuk", group: "Pesanan", perm: "comptoir.lihat" },
  pesanan_dekat: { label: "Pesanan mendekati jam ambil", group: "Pesanan", perm: "comptoir.lihat" },
  pesanan_lewat: { label: "Pesanan melewati jam ambil", group: "Pesanan", perm: "comptoir.lihat" },
  pesanan_cukup: { label: "Roti untuk pesanan sudah lengkap", group: "Pesanan", perm: "comptoir.lihat" },
  pesanan_batal: { label: "Pesanan dibatalkan", group: "Pesanan", perm: "comptoir.lihat" },
  oven_mulai: { label: "Waktunya mulai membuat", group: "Dapur", perm: "fournee.lihat" },
  oven_masuk: { label: "Waktunya masuk oven", group: "Dapur", perm: "fournee.lihat" },
  oven_angkat: { label: "Roti harus diangkat", group: "Dapur", perm: "fournee.lihat" },
  oven_selesai: { label: "Roti selesai dipanggang", group: "Dapur", perm: "vitrine.lihat" },
  oven_bentrok: { label: "Jadwal oven bertabrakan", group: "Dapur", perm: "fournee.lihat" },
  bahan_tipis: { label: "Bahan menipis atau habis", group: "Bahan", perm: "garde.lihat" },
  bahan_basi: { label: "Bahan mendekati kedaluwarsa", group: "Bahan", perm: "garde.lihat" },
  roti_segera: { label: "Roti berhenti dijual atau lewat batas segar", group: "Dapur", perm: "sisa.kelola" },
  tugas_baru: { label: "Tugas baru untukmu", group: "Tim", perm: null },
  tugas_beres: { label: "Tugas diselesaikan anggota", group: "Tim", perm: "brigade.atur" },
  tugas_lewat: { label: "Tugas melewati tenggat", group: "Tim", perm: null },
} as const satisfies Record<string, { label: string; group: string; perm: Perm | null }>;

export type NotifKind = keyof typeof NOTIF;
export const NOTIF_KINDS = Object.keys(NOTIF) as NotifKind[];
export type NotifItem = { id: string; kind: NotifKind; title: string; body: string; href: string; read_at: string | null; created_at: string };
/** Empat pilihan di Pengaturan. Setiap pilihan mewakili beberapa kejadian. */
export const NOTIF_GROUPS = [
  { key: "Pesanan", hint: "Pesanan baru, hampir diambil, atau dibatalkan" },
  { key: "Dapur", hint: "Waktunya mulai, masuk oven, angkat, dan roti yang berhenti dijual" },
  { key: "Bahan", hint: "Bahan menipis atau hampir kedaluwarsa" },
  { key: "Tim", hint: "Tugas baru, selesai, dan terlambat" },
] as const;
export const kindsIn = (group: string) => NOTIF_KINDS.filter((k) => NOTIF[k].group === group);
