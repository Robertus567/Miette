import type { Perm } from "./perms";

/** Setiap fitur adalah satu benda di dalam bakery. Nama, warna, dan benda di sini dipakai di semua tampilan. */
export type StationKey = "bonjour" | "comptoir" | "vitrine" | "sisa" | "enseigne" | "fournee" | "garde" | "brigade" | "prix" | "caisse" | "atur";
export type Station = {
  key: StationKey;
  href: string;
  name: string;
  sub: string;
  say: string;
  thing: string;
  does: string;
  perm: Perm | "pemilik" | null;
  zone: "Depan toko" | "Dapur" | "Ruang hitung";
  ink: string;
  tint: string;
};

export const STATIONS: Station[] = [
  { key: "bonjour", href: "/dapur", name: "Bonjour", sub: "Ringkasan hari ini", say: "bong-zhur", thing: "Jam dinding", does: "Pekerjaan yang paling mendesak pagi ini, diurutkan menurut jam.", perm: null, zone: "Depan toko", ink: "#2f4fb5", tint: "#eef3fd" },
  { key: "comptoir", href: "/dapur/comptoir", name: "Comptoir", sub: "Pesanan dan kasir", say: "kong-twar", thing: "Meja layan", does: "Pesanan dari website, chat, dan pembeli yang datang, dalam satu meja.", perm: "comptoir.lihat", zone: "Depan toko", ink: "#c22852", tint: "#fdebf0" },
  { key: "vitrine", href: "/dapur/vitrine", name: "Vitrine", sub: "Etalase dan produk", say: "vi-trin", thing: "Lemari kaca", does: "Roti yang masih hangat, yang segar, dan yang harus segera dijual.", perm: "vitrine.lihat", zone: "Depan toko", ink: "#a0541a", tint: "#fbefe2" },
  { key: "sisa", href: "/dapur/derniere-miette", name: "Dernière Miette", sub: "Roti sisa hari ini", say: "der-nyer mi-et", thing: "Peti roti", does: "Roti sisa dijual hemat, didonasikan, atau diolah sebelum terlambat.", perm: "sisa.kelola", zone: "Depan toko", ink: "#8c4a5c", tint: "#f8ebee" },
  { key: "enseigne", href: "/dapur/enseigne", name: "Enseigne", sub: "Website toko", say: "ong-seny", thing: "Papan nama", does: "Website toko yang disusun sendiri dan langsung menerima pesanan.", perm: "enseigne.kelola", zone: "Depan toko", ink: "#1f75b5", tint: "#e7f3fc" },
  { key: "fournee", href: "/dapur/fournee", name: "Fournée", sub: "Jadwal oven", say: "fur-ne", thing: "Oven batu", does: "Jam aduk, istirahat, dan panggang dihitung mundur dari jam ambil.", perm: "fournee.lihat", zone: "Dapur", ink: "#c23f1c", tint: "#fdeee8" },
  { key: "garde", href: "/dapur/garde-manger", name: "Garde-Manger", sub: "Stok bahan", say: "gard mong-zhe", thing: "Rak bahan", does: "Stok tepung, mentega, dan telur beserta tanggal kedaluwarsanya.", perm: "garde.lihat", zone: "Dapur", ink: "#3f7a34", tint: "#edf6e9" },
  { key: "brigade", href: "/dapur/brigade", name: "Brigade", sub: "Tugas dan tim", say: "bri-gad", thing: "Papan tulis dan celemek", does: "Siapa mengerjakan apa, sampai jam berapa, dengan izin masing-masing.", perm: null, zone: "Dapur", ink: "#6a4fc0", tint: "#f0ecfb" },
  { key: "prix", href: "/dapur/juste-prix", name: "Juste Prix", sub: "Harga yang adil", say: "zhust pri", thing: "Timbangan kuningan", does: "Modal per buah sampai gram terakhir, lalu harga jual yang masuk akal.", perm: "prix.pakai", zone: "Ruang hitung", ink: "#8a5d00", tint: "#fff5d6" },
  { key: "caisse", href: "/dapur/caisse", name: "Caisse", sub: "Uang masuk dan keluar", say: "kes", thing: "Mesin kasir", does: "Uang masuk dan keluar, sebagian besar tercatat sendiri.", perm: "caisse.lihat", zone: "Ruang hitung", ink: "#157069", tint: "#e5f5f3" },
  { key: "atur", href: "/dapur/pengaturan", name: "Pengaturan", sub: "Toko, oven, akun", say: "", thing: "Gantungan kunci", does: "Jam buka, jumlah loyang oven, upah, dan kata sandi.", perm: null, zone: "Ruang hitung", ink: "#4a5474", tint: "#eef1f7" },
];
export const station = (k: StationKey) => STATIONS.find((s) => s.key === k)!;
export const stationImg = (k: StationKey) => `/stasiun/${k}.webp`;
export const ZONES = ["Depan toko", "Dapur", "Ruang hitung"] as const;
