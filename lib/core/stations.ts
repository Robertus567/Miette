import type { Perm } from "./perms";

/** Setiap fitur adalah satu benda di dalam bakery. Nama, warna, dan benda di sini dipakai di semua tampilan. */
export type StationKey = "bonjour" | "comptoir" | "vitrine" | "sisa" | "enseigne" | "fournee" | "garde" | "brigade" | "prix" | "caisse" | "atur";
export type Station = {
  key: StationKey;
  href: string;
  name: string;
  sub: string;
  thing: string;
  does: string;
  perm: Perm | "pemilik" | null;
  zone: "Depan toko" | "Dapur" | "Ruang hitung";
  ink: string;
  tint: string;
};

export const STATIONS: Station[] = [
  { key: "bonjour", href: "/dapur", name: "Hari Ini", sub: "Yang perlu dikerjakan", thing: "Jam dinding", does: "Pekerjaan paling mendesak hari ini, diurutkan menurut jam.", perm: null, zone: "Depan toko", ink: "#2f4fb5", tint: "#eef3fd" },
  { key: "comptoir", href: "/dapur/pesanan", name: "Pesanan", sub: "Pesanan masuk dan kasir", thing: "Meja kasir", does: "Pesanan dari website, chat, dan pembeli yang datang ada di satu tempat.", perm: "comptoir.lihat", zone: "Depan toko", ink: "#c22852", tint: "#fdebf0" },
  { key: "vitrine", href: "/dapur/etalase", name: "Etalase & Menu", sub: "Stok roti dan daftar menu", thing: "Lemari kaca", does: "Roti yang siap dijual hari ini, dan daftar menu beserta resepnya.", perm: "vitrine.lihat", zone: "Depan toko", ink: "#a0541a", tint: "#fbefe2" },
  { key: "sisa", href: "/dapur/roti-sisa", name: "Roti Sisa", sub: "Diskon dan donasi", thing: "Peti roti", does: "Roti yang belum laku didiskon otomatis, didonasikan, atau diolah lagi.", perm: "sisa.kelola", zone: "Depan toko", ink: "#8c4a5c", tint: "#f8ebee" },
  { key: "enseigne", href: "/dapur/website", name: "Website Toko", sub: "Halaman untuk pembeli", thing: "Papan nama", does: "Website toko yang kamu susun sendiri dan langsung menerima pesanan.", perm: "enseigne.kelola", zone: "Depan toko", ink: "#1f75b5", tint: "#e7f3fc" },
  { key: "fournee", href: "/dapur/jadwal", name: "Jadwal Produksi", sub: "Kapan mulai, kapan siap", thing: "Oven batu", does: "Jam mulai membuat roti dihitung mundur dari jam pesanan diambil.", perm: "fournee.lihat", zone: "Dapur", ink: "#c23f1c", tint: "#fdeee8" },
  { key: "garde", href: "/dapur/stok", name: "Stok Bahan", sub: "Sisa bahan dan belanja", thing: "Rak bahan", does: "Sisa tepung, mentega, dan telur beserta tanggal kedaluwarsanya.", perm: "garde.lihat", zone: "Dapur", ink: "#3f7a34", tint: "#edf6e9" },
  { key: "brigade", href: "/dapur/tim", name: "Tim & Tugas", sub: "Siapa mengerjakan apa", thing: "Papan tulis dan celemek", does: "Bagi tugas ke karyawan dan atur apa saja yang boleh mereka buka.", perm: null, zone: "Dapur", ink: "#6a4fc0", tint: "#f0ecfb" },
  { key: "prix", href: "/dapur/harga", name: "Harga Jual", sub: "Modal dan untung tiap roti", thing: "Timbangan kuningan", does: "Modal satu roti dan harga jual yang menguntungkan.", perm: "prix.pakai", zone: "Ruang hitung", ink: "#8a5d00", tint: "#fff5d6" },
  { key: "caisse", href: "/dapur/keuangan", name: "Keuangan", sub: "Uang masuk dan keluar", thing: "Buku kas", does: "Uang masuk dan keluar, sebagian besar tercatat sendiri.", perm: "caisse.lihat", zone: "Ruang hitung", ink: "#157069", tint: "#e5f5f3" },
  { key: "atur", href: "/dapur/pengaturan", name: "Pengaturan", sub: "Jam buka, oven, diskon", thing: "Gantungan kunci", does: "Jam buka, oven, aturan diskon, biaya, dan kata sandi.", perm: null, zone: "Ruang hitung", ink: "#4a5474", tint: "#eef1f7" },
];
export const station = (k: StationKey) => STATIONS.find((s) => s.key === k)!;
export const stationImg = (k: StationKey) => `/stasiun/${k}.webp?v=2`;
/** Tanda halaman fitur, misalnya /fitur#harga. */
export const anchor = (k: StationKey) => (k === "bonjour" ? "hari-ini" : station(k).href.split("/").pop()!);
export const ZONES = ["Depan toko", "Dapur", "Ruang hitung"] as const;
