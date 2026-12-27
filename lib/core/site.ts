import { z } from "zod";
import { slugify } from "./format";

/** Definisi website toko. Satu daftar ini dipakai editor, penampil, dan pembersih data di server. */
export type FieldDef =
  | { key: string; label: string; type: "text" | "area" | "image"; max?: number; hint?: string }
  | { key: string; label: string; type: "switch" }
  | { key: string; label: string; type: "ratio" }
  | { key: string; label: string; type: "choice"; options: { value: string; label: string }[] }
  | { key: string; label: string; type: "list"; item: string; max: number; fields: Extract<FieldDef, { type: "text" | "area" | "image" }>[] };

export type BlockType =
  | "sampul" | "pengumuman" | "cerita" | "teks" | "keunggulan" | "angka" | "langkah" | "galeri" | "ulasan"
  | "katalog" | "vitrine" | "jadwal" | "sisa" | "pesan" | "ajakan" | "faq" | "kontak";
export type Props = Record<string, unknown>;
export type Look = { bg: "polos" | "lembut" | "warna" | "gelap"; space: "rapat" | "sedang" | "lega"; align: "kiri" | "tengah" };
export type Block = { id: string; type: BlockType; props: Props; look: Look };
export type SitePage = { id: string; title: string; slug: string; blocks: Block[] };
export type SiteDoc = { theme: { palette: string; font: string; corner: string }; pages: SitePage[] };
export type BlockDef = { label: string; hint: string; group: "Pembuka" | "Cerita" | "Jualan" | "Info"; fields: FieldDef[]; props: Props; look?: Partial<Look> };

const title: FieldDef = { key: "title", label: "Judul", type: "text", max: 120 };
const text: FieldDef = { key: "text", label: "Teks", type: "area", max: 900 };
const cols: FieldDef = { key: "columns", label: "Jumlah kolom", type: "choice", options: [{ value: "2", label: "2" }, { value: "3", label: "3" }, { value: "4", label: "4" }] };
const target: FieldDef = { key: "target", label: "Tombol menuju", type: "choice", options: [{ value: "pesan", label: "Formulir pesan" }, { value: "wa", label: "WhatsApp" }, { value: "katalog", label: "Katalog" }] };
const ratio: FieldDef = { key: "ratio", label: "Pembagian lebar teks dan gambar", type: "ratio" };
const side: FieldDef = { key: "side", label: "Letak gambar", type: "choice", options: [{ value: "kanan", label: "Kanan" }, { value: "kiri", label: "Kiri" }] };

export const BLOCKS: Record<BlockType, BlockDef> = {
  sampul: {
    label: "Sampul", hint: "Kalimat pembuka dan foto utama", group: "Pembuka",
    fields: [{ key: "eyebrow", label: "Tulisan kecil di atas judul", type: "text", max: 60 }, title, text, { key: "button", label: "Tulisan tombol", type: "text", max: 30 }, target, { key: "image", label: "Gambar", type: "image" }, side, ratio],
    props: { eyebrow: "Buka setiap pagi", title: "Roti hangat, dipanggang di sini setiap hari", text: "Tulis satu atau dua kalimat tentang roti andalanmu dan apa yang membuatnya berbeda.", button: "Pesan sekarang", target: "pesan", image: "art:croissant", side: "kanan", ratio: 50 },
    look: { bg: "lembut", space: "lega" },
  },
  pengumuman: { label: "Pengumuman", hint: "Pita tipis untuk info penting", group: "Pembuka", fields: [{ key: "text", label: "Isi pengumuman", type: "text", max: 140 }], props: { text: "Pesanan untuk akhir pekan ditutup hari Jumat pukul 15.00." }, look: { bg: "warna", space: "rapat", align: "tengah" } },
  cerita: {
    label: "Cerita", hint: "Teks dan gambar berdampingan", group: "Cerita", fields: [title, text, { key: "image", label: "Gambar", type: "image" }, side, ratio],
    props: { title: "Cerita di balik oven kami", text: "Ceritakan bagaimana usahamu dimulai, siapa yang memanggang, dan bahan apa yang kamu pilih.", image: "art:boule", side: "kiri", ratio: 50 },
  },
  teks: { label: "Teks bebas", hint: "Judul dan paragraf", group: "Cerita", fields: [title, text], props: { title: "Judul bagian", text: "Isi informasi apa pun di sini." } },
  keunggulan: {
    label: "Keunggulan", hint: "Alasan memilih tokomu", group: "Cerita",
    fields: [title, cols, { key: "items", label: "Daftar keunggulan", type: "list", item: "Keunggulan", max: 6, fields: [{ key: "title", label: "Judul", type: "text", max: 60 }, { key: "text", label: "Penjelasan", type: "area", max: 200 }] }],
    props: { title: "Yang kami jaga setiap hari", columns: "3", items: [{ title: "Mentega asli", text: "Tanpa margarin, tanpa perisa buatan." }, { title: "Dipanggang pagi", text: "Adonan diistirahatkan semalaman agar rasanya matang." }, { title: "Jumlah secukupnya", text: "Kami memanggang sesuai pesanan supaya tidak banyak terbuang." }] },
  },
  angka: {
    label: "Angka toko", hint: "Pencapaian yang terukur", group: "Cerita",
    fields: [{ key: "items", label: "Daftar angka", type: "list", item: "Angka", max: 4, fields: [{ key: "value", label: "Angka", type: "text", max: 14 }, { key: "label", label: "Keterangan", type: "text", max: 60 }] }],
    props: { items: [{ value: "2019", label: "Mulai memanggang" }, { value: "12", label: "Jenis roti dan kue" }, { value: "04.00", label: "Oven pertama menyala" }] }, look: { bg: "gelap", align: "tengah" },
  },
  langkah: {
    label: "Langkah", hint: "Cara pesan atau cara membuat", group: "Cerita",
    fields: [title, { key: "items", label: "Daftar langkah", type: "list", item: "Langkah", max: 6, fields: [{ key: "title", label: "Judul", type: "text", max: 60 }, { key: "text", label: "Penjelasan", type: "area", max: 200 }] }],
    props: { title: "Cara memesan", items: [{ title: "Pilih roti", text: "Isi jumlah dan jam ambil di formulir." }, { title: "Tunggu kabar", text: "Kami memastikan jadwal oven lalu menghubungimu." }, { title: "Ambil hangat", text: "Datang sesuai jam, atau minta diantar." }] },
  },
  galeri: {
    label: "Galeri", hint: "Kumpulan foto", group: "Cerita",
    fields: [title, cols, { key: "items", label: "Daftar foto", type: "list", item: "Foto", max: 12, fields: [{ key: "image", label: "Foto", type: "image" }, { key: "caption", label: "Keterangan", type: "text", max: 80 }] }],
    props: { title: "Dari dapur kami", columns: "3", items: [{ image: "art:brioche", caption: "Brioche pagi" }, { image: "art:tart", caption: "Tart buah" }, { image: "art:macaron", caption: "Macaron" }] },
  },
  ulasan: {
    label: "Ulasan", hint: "Kata pembeli", group: "Cerita",
    fields: [title, { key: "items", label: "Daftar ulasan", type: "list", item: "Ulasan", max: 6, fields: [{ key: "quote", label: "Isi ulasan", type: "area", max: 260 }, { key: "name", label: "Nama", type: "text", max: 50 }] }],
    props: { title: "Kata pelanggan", items: [{ quote: "Tulis ulasan asli dari pelangganmu di sini.", name: "Nama pelanggan" }] }, look: { bg: "lembut" },
  },
  katalog: {
    label: "Katalog", hint: "Semua produk dan harganya", group: "Jualan",
    fields: [title, text, { key: "category", label: "Hanya kategori (kosongkan untuk semua)", type: "text", max: 40 }, cols, { key: "prices", label: "Tampilkan harga", type: "switch" }],
    props: { title: "Pilihan roti dan kue", text: "", category: "", columns: "3", prices: true },
  },
  vitrine: { label: "Baru dari oven", hint: "Roti yang tersedia saat ini, otomatis", group: "Jualan", fields: [title, text], props: { title: "Ada di etalase sekarang", text: "Daftar ini mengikuti isi etalase toko." }, look: { bg: "lembut" } },
  jadwal: { label: "Jam keluar oven", hint: "Jadwal panggang hari ini, otomatis", group: "Jualan", fields: [title, text], props: { title: "Keluar oven hari ini", text: "Datang di jam ini untuk mendapat roti yang masih hangat." } },
  sisa: { label: "Dernière Miette", hint: "Roti sisa dengan harga hemat, otomatis", group: "Jualan", fields: [title, text], props: { title: "Selamatkan yang terakhir", text: "Roti hari ini yang masih segar, dengan harga lebih hemat sampai toko tutup." }, look: { bg: "warna" } },
  pesan: { label: "Formulir pesan", hint: "Pesanan langsung masuk Comptoir", group: "Jualan", fields: [title, text], props: { title: "Pesan sekarang", text: "Pilih roti, tentukan jam ambil, lalu kami siapkan." }, look: { bg: "lembut" } },
  ajakan: { label: "Ajakan", hint: "Satu kalimat dan satu tombol", group: "Jualan", fields: [title, text, { key: "button", label: "Tulisan tombol", type: "text", max: 30 }, target], props: { title: "Butuh kue untuk acara?", text: "Ceritakan jumlah tamu dan temanya, kami bantu hitungkan.", button: "Tanya lewat WhatsApp", target: "wa" }, look: { bg: "gelap", align: "tengah" } },
  faq: {
    label: "Tanya jawab", hint: "Pertanyaan yang sering masuk", group: "Info",
    fields: [title, { key: "items", label: "Daftar pertanyaan", type: "list", item: "Pertanyaan", max: 10, fields: [{ key: "q", label: "Pertanyaan", type: "text", max: 140 }, { key: "a", label: "Jawaban", type: "area", max: 500 }] }],
    props: { title: "Sering ditanyakan", items: [{ q: "Berapa lama roti tahan?", a: "Roti isi sebaiknya dihabiskan di hari yang sama. Roti tawar tahan tiga hari di suhu ruang." }] },
  },
  kontak: { label: "Kontak dan jam buka", hint: "Alamat, WhatsApp, jam buka", group: "Info", fields: [title, text], props: { title: "Mampir ke toko", text: "" } },
};
export const BLOCK_TYPES = Object.keys(BLOCKS) as BlockType[];

export type Palette = { key: string; label: string; bg: string; soft: string; ink: string; muted: string; brand: string; onBrand: string; dark: string; line: string };
export const PALETTES: Palette[] = [
  { key: "kobalt", label: "Kobalt", bg: "#ffffff", soft: "#ffeebb", ink: "#1b2550", muted: "#55608a", brand: "#2f4fb5", onBrand: "#ffffff", dark: "#1b2550", line: "#dfe5f3" },
  { key: "frambos", label: "Frambos", bg: "#fffafb", soft: "#fbdfe6", ink: "#451526", muted: "#80525f", brand: "#c22852", onBrand: "#ffffff", dark: "#451526", line: "#f2d3db" },
  { key: "pistachio", label: "Pistachio", bg: "#fbfdf8", soft: "#dfeecf", ink: "#1f3520", muted: "#54694f", brand: "#3f7a34", onBrand: "#ffffff", dark: "#1f3520", line: "#d6e5c8" },
  { key: "karamel", label: "Karamel", bg: "#ffffff", soft: "#f8e2c4", ink: "#3d2413", muted: "#775a45", brand: "#a5531a", onBrand: "#ffffff", dark: "#3d2413", line: "#eddac2" },
  { key: "lavender", label: "Lavender", bg: "#fdfcff", soft: "#e6dff8", ink: "#2c2350", muted: "#665c8a", brand: "#6a4fc0", onBrand: "#ffffff", dark: "#2c2350", line: "#ddd5f1" },
  { key: "langit", label: "Langit", bg: "#ffffff", soft: "#d7ecf7", ink: "#113246", muted: "#4d6b7c", brand: "#176d99", onBrand: "#ffffff", dark: "#113246", line: "#cfe2ec" },
];
export const FONTS = [
  { key: "yeseva", label: "Yeseva", hint: "Anggun", display: '"Yeseva One", Georgia, serif', weight: 400 },
  { key: "corben", label: "Corben", hint: "Lembut", display: '"Corben", Georgia, serif', weight: 700 },
  { key: "young", label: "Young Serif", hint: "Hangat", display: '"Young Serif", Georgia, serif', weight: 400 },
  { key: "albert", label: "Albert Sans", hint: "Modern", display: '"Albert Sans Variable", system-ui, sans-serif', weight: 700 },
];
export const CORNERS = [{ key: "bulat", label: "Bulat", px: 24 }, { key: "lembut", label: "Lembut", px: 12 }, { key: "tegas", label: "Tegas", px: 2 }];

const LOOK: Look = { bg: "polos", space: "sedang", align: "kiri" };
export const uid = () => Math.random().toString(36).slice(2, 10);
export const makeBlock = (type: BlockType, props: Props = {}, look: Partial<Look> = {}): Block => ({
  id: uid(), type, props: { ...structuredClone(BLOCKS[type].props), ...props }, look: { ...LOOK, ...BLOCKS[type].look, ...look },
});

export const MAX_PAGES = 8;
export const MAX_BLOCKS = 24;
const RawBlock = z.object({ id: z.string().max(40), type: z.string(), props: z.record(z.string(), z.unknown()).catch({}), look: z.record(z.string(), z.unknown()).catch({}) });
const RawDoc = z.object({
  theme: z.object({ palette: z.string(), font: z.string(), corner: z.string() }).partial().catch({}),
  pages: z.array(z.object({ id: z.string().max(40), title: z.string(), slug: z.string(), blocks: z.array(RawBlock).max(80) })).min(1).max(20),
});

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
/** Gambar hanya boleh dari toko sendiri atau koleksi bawaan. */
const img = (v: unknown) => (typeof v === "string" && /^(art:[a-z]{2,20}|\/api\/gambar\/[\w-]{10,60})$/.test(v) ? v : "");
const pick = <T extends string>(v: unknown, options: readonly T[], fallback: T): T => (options.includes(v as T) ? (v as T) : fallback);

function cleanField(f: FieldDef, v: unknown, fallback: unknown): unknown {
  switch (f.type) {
    case "text": case "area": return v === undefined ? fallback : str(v, f.max ?? 200);
    case "image": return v === undefined ? fallback : img(v);
    case "switch": return typeof v === "boolean" ? v : fallback;
    case "ratio": return typeof v === "number" ? Math.min(65, Math.max(35, Math.round(v / 5) * 5)) : 50;
    case "choice": return pick(v, f.options.map((o) => o.value), String(fallback));
    case "list": return (Array.isArray(v) ? v : Array.isArray(fallback) ? fallback : []).slice(0, f.max).map((row) => Object.fromEntries(f.fields.map((x) => [x.key, cleanField(x, (row as Props)?.[x.key] ?? "", "")])));
  }
}

/** Membuang apa pun yang tidak dikenal. Dipanggil sebelum simpan dan sebelum tampil. */
export function cleanDoc(input: unknown): SiteDoc | null {
  const r = RawDoc.safeParse(input);
  if (!r.success) return null;
  const slugs = new Set<string>();
  const pages = r.data.pages.slice(0, MAX_PAGES).map((p, i): SitePage => {
    const t = p.title.trim().slice(0, 40) || `Halaman ${i + 1}`;
    let slug = i === 0 ? "" : slugify(p.slug || t) || `halaman-${i + 1}`;
    if (i > 0 && (slugs.has(slug) || slug === "lacak")) slug = `${slug}-${i + 1}`;
    slugs.add(slug);
    return {
      id: p.id, title: t, slug,
      blocks: p.blocks.filter((b): b is typeof b & { type: BlockType } => b.type in BLOCKS).slice(0, MAX_BLOCKS).map((b) => {
        const def = BLOCKS[b.type];
        const look = { ...LOOK, ...def.look };
        return {
          id: b.id, type: b.type,
          props: Object.fromEntries(def.fields.map((f) => [f.key, cleanField(f, b.props[f.key], def.props[f.key])])),
          look: { bg: pick(b.look.bg, ["polos", "lembut", "warna", "gelap"], look.bg), space: pick(b.look.space, ["rapat", "sedang", "lega"], look.space), align: pick(b.look.align, ["kiri", "tengah"], look.align) },
        };
      }),
    };
  });
  return {
    theme: {
      palette: pick(r.data.theme.palette, PALETTES.map((p) => p.key), "kobalt"),
      font: pick(r.data.theme.font, FONTS.map((p) => p.key), "yeseva"),
      corner: pick(r.data.theme.corner, CORNERS.map((p) => p.key), "bulat"),
    },
    pages,
  };
}

/** Website awal untuk toko baru: sudah bisa terbit walau belum diubah. */
export function starterDoc(shop: { name: string; tagline: string }): SiteDoc {
  return {
    theme: { palette: "kobalt", font: "yeseva", corner: "bulat" },
    pages: [
      {
        id: uid(), title: "Beranda", slug: "",
        blocks: [
          makeBlock("sampul", { eyebrow: shop.name, title: shop.tagline || BLOCKS.sampul.props.title }),
          makeBlock("vitrine"), makeBlock("katalog"), makeBlock("langkah"), makeBlock("pesan"), makeBlock("kontak"),
        ],
      },
    ],
  };
}
