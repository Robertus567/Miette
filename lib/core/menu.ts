/**
 * Mencocokkan sebutan pembeli dengan menu toko.
 *
 * Aturannya: jangan pernah menebak diam-diam. Setiap kata yang disebut pembeli harus ada di nama
 * menu. "Tart" cocok dengan satu-satunya tart, tetapi "tart stroberi" tidak boleh menjadi
 * "Tart Cokelat". Bila ragu, hasilnya berupa pertanyaan beserta pilihannya.
 */
export type MenuName = { id: string; name: string };
export type Match =
  | { state: "cocok"; id: string; choices: string[]; why: "" }
  | { state: "cek"; id: string; choices: string[]; why: string }
  | { state: "pilih"; id: null; choices: string[]; why: string }
  | { state: "tidak"; id: null; choices: string[]; why: string };

export const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`´]/g, "'");

/** Ejaan lain, singkatan, dan bahasa Inggris yang artinya sama. */
const SAMA: Record<string, string> = {
  coklat: "cokelat", choco: "cokelat", choc: "cokelat", coco: "cokelat", chocolate: "cokelat", chocolat: "cokelat", cklt: "cokelat", coklt: "cokelat",
  strawberry: "stroberi", strawbery: "stroberi", strawberi: "stroberi", stroberry: "stroberi", strobery: "stroberi", stoberi: "stroberi", stawberry: "stroberi", strobri: "stroberi",
  croisant: "croissant", crossant: "croissant", croissan: "croissant", kroisan: "croissant", kruasan: "croissant", kroisant: "croissant", krosan: "croissant", crosant: "croissant", croisan: "croissant", cruasan: "croissant", crossiant: "croissant",
  bagget: "baguette", baget: "baguette", bagguette: "baguette", bagete: "baguette", bagette: "baguette", brioce: "brioche", briosh: "brioche", brios: "brioche", brioches: "brioche",
  cookie: "kukis", cookies: "kukis", kuki: "kukis", cookis: "kukis", kukies: "kukis", roll: "rol", rolls: "rol", cinnamon: "kayumanis", cinamon: "kayumanis", sinamon: "kayumanis",
  ultah: "ulangtahun", birthday: "ulangtahun", bday: "ulangtahun", vanilla: "vanila", vanili: "vanila", butter: "mentega", banana: "pisang", cake: "kue", cakes: "kue", bread: "roti", makaron: "macaron", makron: "macaron", macarons: "macaron", macron: "macaron",
  mafin: "muffin", mufin: "muffin", muffins: "muffin", tarts: "tart", tar: "tart", pie: "pai", donut: "donat", donuts: "donat", doughnut: "donat", bluder: "bluder", ekler: "eclair", eclairs: "eclair", ekleir: "eclair", cheese: "keju", sobekan: "sobek", traditional: "tradisi", tradisional: "tradisi", salted: "garam", milk: "susu", cream: "krim", bolen: "bolen", tawer: "tawar", besarr: "besar", gede: "besar", big: "besar", small: "kecil", chees: "keju", brownis: "brownies", browniz: "brownies",
};
const UKURAN = new Set(["mini", "kecil", "sedang", "besar", "jumbo", "large", "regular", "reguler", "premium", "original", "ori", "spesial", "special"]);
const UMUM = new Set(["roti", "kue"]);
/** Kata makanan yang lazim di toko roti, supaya yang tidak ada di menu tetap terbaca sebagai pesanan. */
export const MAKANAN = new Set(
  "roti kue tart donat keju cokelat stroberi lapis legit brownies puding pudding nastar kastengel putri salju pizza burger sosis abon matcha durian srikaya kacang almond nanas pandan ubi talas kentang blueberry bluberi lemon oreo tiramisu kopi moka mocha susu vanila red velvet cheesecake pai bluder bolen pisang risol risoles lemper pastel sus kroket lumpia martabak bakpia bakpao dorayaki pancake waffle wafel scone bagel pretzel sourdough focaccia ciabatta boule danish pastry cromboloni cruffin sandwich roll toast garlic bawang chiffon sifon marmer tiramisu mille crepes crepe opera eclair macaron muffin croissant baguette brioche kukis bolu rol cupcake tumpeng semprit lidah kucing kaastengels stollen panettone gandum tuna ayam daging sapi telur mayo wijen kismis karamel caramel taro redvelvet klepon onde lupis dadar gulung serabi apem carabikang bika ambon"
    .split(" "),
);
const PENGISI = new Set(
  "yang yg yaa ya yah kak kakak ka min mimin mbak mba mas bu pak om tante gan sis bang bro dong donk deh sih kok nih tuh aja saja doang lagi juga jg itu ini nya the a an of some please pls plis tolong mohon hangat fresh segar enak baru biasa mau mw pengen pengin ingin minta pesan pesen psn pesankan pesenin memesan pemesanan order orders orderan beli ambil get can could i me my have would like to want need halo hai hallo hi hello hay pagi siang sore malam selamat assalamualaikum assalamu'alaikum permisi tambah tambahin plus dan sama dgn dengan sm terus trus lalu kemudian ada masih masi msh bisa bs saya aku sy ak gue gw kami kita kalau kalo klo jadi jd total semua nanti ntar tapi isi per isian bungkus rasa varian menu item daftar pesanan pesananku list detail berikut arisan rapat acara kantor makasih terima kasih thanks thank you thx trims oke ok sip siap cuma cuman hanya buatkan bikinin bikin dibuatkan sebanyak sejumlah gitu kira kira2 sekitar kurang lebih butuh perlu tersedia ready"
    .split(" "),
);
export const isFiller = (w: string) => PENGISI.has(w);

export function canon(word: string, vocab?: Set<string>): string {
  const w = plain(word).replace(/[^a-z0-9']/g, "");
  if (!w) return "";
  const s = SAMA[w] ?? w;
  if (!vocab || vocab.has(s) || MAKANAN.has(s)) return s;
  for (const cut of [w.replace(/nya$/, ""), w.replace(/(.)\1+$/, "$1"), w.replace(/s$/, ""), w.replace(/es$/, "")]) {
    const c = SAMA[cut] ?? cut;
    if (c !== w && (vocab.has(c) || MAKANAN.has(c))) return c;
  }
  return s;
}

/** "kayu manis" dan "ulang tahun" adalah satu pengertian, jadi disatukan menjadi satu kata. */
const join = (s: string) => s.replace(/kayu[\s-]*manis/g, "kayumanis").replace(/ulang[\s-]*tahun/g, "ulangtahun").replace(/gula[\s-]*aren/g, "gulaaren").replace(/red[\s-]*velvet/g, "redvelvet");
export const words = (s: string, vocab?: Set<string>) => join(plain(s)).split(/[^a-z0-9']+/).map((w) => canon(w, vocab)).filter(Boolean);

type Entry = { id: string; name: string; tokens: string[] };
export type MenuIndex = { list: Entry[]; vocab: Set<string> };
const KECIL = new Set(["au", "de", "la", "le", "dan", "isi", "dengan"]);
export function indexMenu(menu: MenuName[]): MenuIndex {
  const list = menu.map((m) => ({ id: m.id, name: m.name, tokens: words(m.name) }));
  return { list, vocab: new Set(list.flatMap((m) => m.tokens).filter((w) => !KECIL.has(w))) };
}

/** Jarak salah ketik: huruf kurang, lebih, tertukar, atau berbeda. */
export function typoDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}
/** Kata menu yang paling mungkin dimaksud dari kata yang salah ketik. */
export function nearest(w: string, vocab: Set<string>): string | null {
  if (w.length < 4 || MAKANAN.has(w)) return null;
  let best: string | null = null;
  let score = w.length >= 6 ? 2 : 1;
  for (const v of vocab) {
    if (v.length < 4 || v[0] !== w[0]) continue;
    const n = typoDistance(w, v);
    if (n <= score && (best === null || n < score)) { best = v; score = n; }
  }
  return best;
}

export function matchMenu(phrase: string, index: MenuIndex): Match {
  const { list, vocab } = index;
  const no = (why: string, near: Entry[] = []): Match => ({ state: "tidak", id: null, choices: near.map((x) => x.id), why });
  let asked = words(phrase, vocab).filter((w) => !PENGISI.has(w) && !/^\d+$/.test(w));
  if (!asked.length) return no("Nama rotinya belum jelas");

  let typo = "";
  asked = asked.map((w) => {
    if (vocab.has(w)) return w;
    const n = nearest(w, vocab);
    if (n) typo = w;
    return n ?? w;
  });
  asked = [...new Set(asked)];

  const having = (ws: string[]) => list.filter((m) => ws.every((w) => m.tokens.includes(w)));
  const name = (m: Entry) => m.name;
  const settle = (hits: Entry[], check: string): Match => {
    // Nama yang sama persis menang atas nama yang lebih panjang.
    const exact = hits.filter((m) => m.tokens.length === asked.length);
    const one = exact.length === 1 ? exact[0] : hits.length === 1 ? hits[0] : null;
    if (!one) return { state: "pilih", id: null, choices: hits.map((x) => x.id), why: `Ada ${hits.length} menu yang cocok` };
    if (typo) return { state: "cek", id: one.id, choices: [one.id], why: `Maksudnya ${name(one)}?` };
    return check ? { state: "cek", id: one.id, choices: [one.id], why: check } : { state: "cocok", id: one.id, choices: [one.id], why: "" };
  };

  // "Roti" atau "kue" saja terlalu umum untuk ditebak.
  if (asked.every((w) => UMUM.has(w))) {
    const hits = having(asked);
    const all = hits.length ? hits : list;
    return { state: "pilih", id: null, choices: all.map((x) => x.id), why: `${asked[0] === "kue" ? "Kue" : "Roti"} yang mana?` };
  }

  const full = having(asked);
  if (full.length) return settle(full, "");

  // Kata "roti" di "roti croissant" hanya pelengkap.
  const core = asked.filter((w) => !UMUM.has(w));
  if (core.length < asked.length) {
    const hits = having(core);
    if (hits.length) {
      const heads = hits.filter((m) => m.tokens.find((t) => !UMUM.has(t)) === core[0] || m.tokens[0] === core[0]);
      return heads.length === 1 && hits.length === 1 ? settle(hits, "") : hits.length === 1 ? settle(hits, `Maksudnya ${name(hits[0])}?`) : settle(hits, "");
    }
  }

  // Ukuran yang tidak tertulis di nama menu perlu ditanyakan, bukan diabaikan.
  const size = core.filter((w) => UKURAN.has(w));
  if (size.length && size.length < core.length) {
    const hits = having(core.filter((w) => !UKURAN.has(w)));
    if (hits.length) return hits.length === 1 ? settle(hits, `Pembeli menyebut ukuran "${size.join(" ")}"`) : settle(hits, "");
  }

  const head = core.find((w) => vocab.has(w));
  return no("Belum ada di menu", head ? list.filter((m) => m.tokens.includes(head)) : []);
}
