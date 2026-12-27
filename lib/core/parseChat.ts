import { canon, indexMenu, isFiller, MAKANAN, matchMenu, nearest, plain, type Match, type MenuIndex, type MenuName } from "./menu";
import { DAY, HOUR, MIN, atClock, minuteOfDay, startOfDay, weekday } from "./time";

export type ChatProduct = MenuName;
export type ChatItem = { raw: string; qty: number; qtyCheck: string; match: Match };
export type ChatDraft = {
  customer: string;
  phone: string;
  items: ChatItem[];
  dueAt: number | null;
  /** Alasan mengapa jamnya perlu dicek. Kosong berarti jelas. */
  dueCheck: string;
  note: string;
  /** Isinya bertanya, belum memesan. */
  question: boolean;
};

const SATUAN: Record<string, number> = { nol: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11, seratus: 100, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, dozen: 12 };
const HARI: Record<string, number> = { minggu: 0, ahad: 0, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, "jum'at": 5, sabtu: 6, sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
const BULAN = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];
const BULAN_LAIN: Record<string, number> = { may: 4, aug: 7, ags: 7, agt: 7, oct: 9, dec: 11, nop: 10 };
const UNIT = "pcs|pc|pieces|buah|bh|biji|bj|box|boxes|kotak|kotk|loyang|loaf|potong|ptg|porsi|bungkus|bks|toples|keping|lembar|pack|pak|paket|slice|dus|tray";
const UNITS = new Set(UNIT.split("|"));
/** Angka yang diikuti kata ini bukan jumlah roti. */
const BUKAN_JUMLAH = "orang|org|tamu|hari|jam|menit|rb|ribu|rbu|k|jt|juta|tahun|thn|th|meja|rt|rw|km|lt|lantai|cm|persen|anak|kali|x lipat";

const isStop = (w: string) => isFiller(w) || w in SATUAN || w in HARI || UNITS.has(w);
const cap = (s: string) => s.replace(/\S+/g, (w) => w[0].toUpperCase() + w.slice(1));

/** Pembaca chat tanpa AI: nama, nomor, roti, jumlah, hari, jam, dan catatan dari teks bebas. */
export function parseChat(text: string, products: ChatProduct[], now: number): ChatDraft {
  const index = indexMenu(products);
  const notes: string[] = [];
  let customer = "";
  // Ekspor WhatsApp: "[27/12 14.02] Rara: isi" atau "27/12/26, 14.02 - Rara: isi".
  let src = text.replace(/\r/g, "").replace(/^\s*\[?\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?,?\s+\d{1,2}[.:]\d{2}(?:[.:]\d{2})?\]?\s*-?\s*([^:\n]{2,40}):\s*/gm, (_, who: string) => { customer ||= who.trim(); return ""; });
  src = src.replace(/[*_~]/g, "").replace(/\p{Extended_Pictographic}\uFE0F?/gu, " ").replace(/[\u200d\ufe0f]/g, "");

  src = src.replace(/\b(jl|jln|no|gg|kec|kel)\.\s*/gi, "$1 ");

  const phoneHit = src.match(/(?:\+\s?62|\b62|\b0)[\s-]?8[\d\s-]{7,15}\d/);
  const phone = phoneHit ? phoneHit[0].replace(/\D/g, "").replace(/^62/, "0") : "";
  if (phoneHit) src = src.replace(phoneHit[0], " , ").replace(/\b(?:no\.?\s*)?(?:hp|wa|whatsapp|telp|tlp|telepon|nomor|nomer)\b\.?\s*[:=]?\s*(?=,)/gi, " ");

  // Catatan dan alamat diambil dulu supaya angkanya tidak terbaca sebagai jumlah roti.
  const lift = (re: RegExp, make: (m: string, ...g: string[]) => string) => {
    src = src.replace(re, (m: string, ...g: string[]) => { const n = make(m, ...g).replace(/\s+/g, " ").replace(/[\s,.;]+$/, "").trim(); if (n) notes.push(n[0].toUpperCase() + n.slice(1)); return " , "; });
  };
  const DATEISH = "(?=[,\\n]|\\s+(?:besok|bsk|lusa|hari|tgl|tanggal|jam|pukul|pkl|senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu)\\b|\\.\\s|\\.?$)";
  lift(new RegExp(`(?:tolong\\s+)?(?:di\\s?)?(?:kirim(?:kan|in)?|antar(?:kan|in)?|anter(?:in)?)\\s+(?:aja\\s+)?ke\\s+(.+?)${DATEISH}`, "gim"), (_, a) => `Minta diantar ke ${a}`);
  lift(new RegExp(`\\balamat(?:nya)?\\s*[:=]?\\s*(.+?)(?=\\n|$)`, "gim"), (_, a) => `Alamat: ${a}`);
  lift(new RegExp(`\\b(?:jl|jln|jalan)\\b\\.?\\s+(.+?)${DATEISH}`, "gim"), (_, a) => `Alamat: Jalan ${a}`);
  lift(/\bcatatan\s*[:=]\s*(.+?)(?=\n|$)/gim, (_, a) => a);
  lift(/\b(?:tulisan(?:nya)?|ditulis(?:in)?|tulisin|ucapan(?:nya)?)\s*[:=]?\s*(.+?)(?=[,.\n]|$)/gim, (_, a) => `Tulisan: ${a.replace(/^["“']|["”']$/g, "")}`);
  lift(/\(([^)\n]{3,80})\)/g, (_, a) => a);
  lift(/(?:^|[\s,.])((?:tanpa|jangan(?:\s+pakai|\s+pake)?|no)\s+(?!hp|wa|telp)[a-z' ]{3,40}?)(?=\s+(?:ya|yah|dong|kak|dan|sama|besok|bsk|lusa|jam)\b|[,.\n]|$)/gim, (_, a) => a);
  lift(/(?:^|[\s,.])((?:(?:anak|suami|istri|ibu|bapak)(?:ku|nya| saya)?\s+|saya\s+|aku\s+|ada\s+(?:yang|yg)\s+)?alergi(?:\s+(?!besok|bsk|lusa|jam)[a-z]+){0,3})(?=[,.\n]|\s+(?:besok|bsk|lusa|jam|jadi|ya)\b|$)/gim, (_, a) => a);
  lift(/\b((?:yg|yang)\s+(?:\d+|satu|dua|tiga)\s+di[a-z]+)/gi, (_, a) => a);
  lift(/\b(lilin(?:nya)?\s+(?:angka\s+)?[a-z0-9 ]{1,20}?)(?=[,.\n]|$)/gim, (_, a) => a);

  // "4 atau 5" dicatat supaya ditanyakan lagi. Yang diisikan angka pertamanya.
  src = src.replace(/\b(\d+)\s*(?:atau|ato|atw)\s*(\d+)\b/gi, (_, a, b) => { notes.push(`Jumlahnya ${a} atau ${b}, tanyakan lagi`); return a; }).replace(/\b(?:yg|yang)?\s*ke\s*-?\s*\d+\b/gi, " ");

  const who = findName(src, index);
  if (who.name) customer = who.name;
  src = who.rest;

  const due = findDue(src, now);
  const found = findItems(due.rest, index);
  const asks = /\?|\bberapa\b|\bbrp\b|\bhow much\b/i.test(text);
  const money = /\b(?:budget|bajet|dana|harga(?:nya)?|kisaran)\b/i.test(text);
  const ordering = found.some((i) => !i.guessed);
  const question = asks && !ordering && (money || /\b(?:berapa|brp|ada|ready|jual|buka|how much)\b/i.test(text));

  return {
    customer: customer.slice(0, 60), phone, dueAt: due.at, dueCheck: due.check, note: [...new Set(notes)].join(". ").slice(0, 400), question,
    items: question ? [] : found.map(({ raw, qty, guessed }) => ({ raw, qty, qtyCheck: guessed ? "Jumlahnya tidak disebut" : "", match: matchMenu(raw, index) })),
  };
}

/* ---------- Nama ---------- */
const SAPA = "(?:bu|ibu|pak|bapak|mbak|mba|mas|mama|papa|bunda|ayah|kak|tante|om|mr|mrs|ms)";
function findName(src: string, index: MenuIndex): { name: string; rest: string } {
  const known = (w: string) => { const c = canon(w, index.vocab); return index.vocab.has(c) || MAKANAN.has(c); };
  const tidy = (s: string, strict: boolean) => {
    const out: string[] = [];
    for (const w of s.trim().split(/\s+/)) {
      const p = plain(w).replace(/[^a-z']/g, "");
      if (!p || (known(w) && !/^[A-Z]/.test(w))) break;
      if (new RegExp(`^${SAPA}$`).test(p) && !out.length && p !== "kak") { out.push(w); continue; }
      if (isStop(p) || /^(besok|bsk|lusa|nanti|hp|no|wa|untuk|buat|utk|pesanan|dari|jam)$/.test(p)) break;
      if (strict && !/^[A-Z]/.test(w)) break;
      out.push(w.replace(/[^A-Za-z.'-]/g, ""));
      if (out.length === 4 || /[a-z]{2}\.$/.test(w)) break;
    }
    return cap(out.join(" ").replace(/[.']+$/, ""));
  };
  const tries: [RegExp, boolean][] = [
    [/\b(?:nama(?:ku|nya)?(?:\s+saya)?(?:\s+pemesan)?|atas\s+nama|a\.\s?n\.?|a\/n|\ban)\s*[:=]?\s+([^\n,;]{2,40})/i, false],
    [/\bnama\s*[:=]([^\n,;]{2,40})/i, false],
    [/\b(?:i'm|i am|my name is|this is)\s+([^\n,;]{2,40})/i, false],
    [/\b(?:saya|aku|ini|dengan|dgn|dari|sy|dr)\s+([^\n,;]{2,40})/, true],
    [/\b(?:Saya|Aku|Ini|Dengan|Dari|Sy)\s+([^\n,;]{2,40})/, true],
    [/\b(?:ini|dengan|dari|dgn)\s+([a-z]{3,15})(?=\s*(?:,|mau|pesan|pesen|order|\n|$))/, false],
  ];
  for (const [re, strict] of tries) {
    const m = src.match(re);
    if (!m) continue;
    const name = tidy(m[1], strict);
    if (name.replace(/[^A-Za-z]/g, "").length < 2) continue;
    const at = m.index! + m[0].length - m[1].length;
    const len = src.slice(at).toLowerCase().indexOf(name.toLowerCase()) === m[1].length - m[1].trimStart().length ? name.length + (m[1].length - m[1].trimStart().length) : 0;
    return { name, rest: `${src.slice(0, m.index)} , ${src.slice(len ? at + len : at)}` };
  }
  // Nama di ujung pesan, misalnya "makasih, Bu Ning" atau "- Tasya".
  const parts = src.split(/[\n,.;?!–—]|\s-\s/).map((s) => s.trim());
  for (let i = parts.length - 1; i >= 0; i--) {
    const s = parts[i];
    if (!s) continue;
    const t = s.replace(/^(?:makasih|terima kasih|thanks|thx|trims|salam|ttd)\s*/i, "");
    if (!t || t.length > 40 || /\d/.test(t)) continue;
    const ws = t.split(/\s+/);
    if (ws.length > 4 || ws.some((w) => isStop(plain(w)) && !new RegExp(`^${SAPA}$`, "i").test(w)) || ws.some(known) || /^(jam|besok|bsk|lusa|tanggal|tgl|hari|pukul|budget|utk|untuk|buat)$/i.test(ws[0])) continue;
    const titled = new RegExp(`^${SAPA}$`, "i").test(ws[0]) && ws.length > 1;
    const capped = ws.every((w) => /^[A-Z]/.test(w));
    const last = parts.slice(i + 1).every((x) => !x || !/[a-z]{3}/i.test(x));
    if (titled || (last && (capped || (ws.length === 1 && t.length > 2 && !nearest(plain(t), index.vocab))))) {
      const at = src.lastIndexOf(t);
      return { name: cap(t), rest: `${src.slice(0, at)} , ${src.slice(at + t.length)}` };
    }
  }
  return { name: "", rest: src };
}

/* ---------- Waktu ---------- */
const SALAT: [RegExp, string][] = [[/\bsubuh\b/, "05:00"], [/\b(?:dzuhur|dhuhur|zuhur|duhur|lohor)\b/, "12:30"], [/\b(?:ashar|asar)\b/, "15:30"], [/\b(?:maghrib|magrib)\b/, "18:15"], [/\b(?:isya|isya'|isa)\b/, "19:30"]];
function findDue(src: string, now: number): { at: number | null; check: string; rest: string } {
  let t = plain(src);
  let check = "";
  let day: number | null = null;
  let clock: string | null = null;
  const today = startOfDay(now);
  const cut = (re: RegExp): RegExpMatchArray | null => {
    const m = t.match(re);
    if (m) t = `${t.slice(0, m.index)} , ${t.slice(m.index! + m[0].length)}`;
    return m;
  };
  const date = (y: number, m: number, d: number) => {
    const at = Date.parse(`${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}T00:00:00+07:00`);
    return Number.isFinite(at) && new Date(at + 7 * HOUR).getUTCDate() === d ? at : null;
  };
  const wib = new Date(now + 7 * HOUR);
  const [Y, M] = [wib.getUTCFullYear(), wib.getUTCMonth()];

  /* Jam */
  const PART = "(pagi|pg|siang|sore|sre|malam|malem|mlm|subuh|am|pm)";
  const norm = (h: number, part: string | undefined) => {
    if (h > 24) return null;
    if (part) {
      if (/^(sore|sre|malam|malem|mlm|pm)$/.test(part) && h < 12) return h + 12;
      if (part === "siang" && h < 8) return h + 12;
      if (/^(malam|malem|mlm)$/.test(part) && h === 12) return 0;
      return h % 24;
    }
    // Toko roti tidak buka jam 1 sampai 6 pagi, jadi "jam 4" berarti sore.
    return h >= 1 && h <= 6 ? h + 12 : h % 24;
  };
  let part: string | undefined;
  let m = cut(new RegExp(`\\b${PART}\\s*(?:an\\s*)?(?:jam|pukul|pkl|jm)\\.?\\s*(setengah\\s+)?(\\d{1,2})(?:[.:](\\d{2}))?\\b`));
  let h = 0, mm = 0, half = false;
  if (m) [part, half, h, mm] = [m[1], !!m[2], Number(m[3]), Number(m[4] ?? 0)];
  else if ((m = cut(new RegExp(`\\b(?:jam|pukul|pkl|jm|at)\\.?\\s*(setengah\\s+)?(\\d{1,2})(?:[.:](\\d{2}))?\\s*(?:-?an\\s+)?${PART}?\\b`)))) [half, h, mm, part] = [!!m[1], Number(m[2]), Number(m[3] ?? 0), m[4]];
  else if ((m = cut(/\b(\d{1,2})(?:[.:](\d{2}))?\s*(am|pm)\b/))) [h, mm, part] = [Number(m[1]), Number(m[2] ?? 0), m[3]];
  else if ((m = cut(new RegExp(`(?<![\\d/])\\b([01]?\\d|2[0-3])[.:]([0-5]\\d)\\b(?![./]\\d)\\s*${PART}?`)))) [h, mm, part] = [Number(m[1]), Number(m[2]), m[3]];
  else if ((m = cut(new RegExp(`\\bjam\\s+(setengah\\s+)?(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|sebelas)\\s*${PART}?\\b`)))) [half, h, part] = [!!m[1], SATUAN[m[2]], m[3]];
  if (m) {
    if (!part) { const p = cut(/\b(?:nanti\s+|ntar\s+)?(pagi|siang|sore|malam|malem|mlm)\b(?=\s*[,.\n]|\s*$|\s+(?:ya|besok|bsk|hari|ini|nanti))/); part = p?.[1]; }
    const x = norm(h, part);
    if (x === null || mm > 59) check = "Jamnya tidak wajar";
    else clock = half ? `${(x + 23) % 24}:30` : `${x}:${String(mm).padStart(2, "0")}`;
    if (!part && h >= 1 && h <= 6) check ||= "Dianggap sore karena tidak disebut";
  } else {
    for (const [re, c] of SALAT) if (cut(new RegExp(`(?:\\b(?:ba'?da|bada|habis|abis|setelah|sesudah|sebelum|pas|bis)\\s+)?${re.source}`))) { clock = c; check = "Jam dikira-kira dari waktu salat"; break; }
  }

  /* Tanggal */
  if ((m = cut(new RegExp(`\\b(?:tgl|tanggal|tggl)?\\.?\\s*(\\d{1,2})\\s*(${[...BULAN, ...Object.keys(BULAN_LAIN)].join("|")})[a-z]*\\.?(?:\\s*(\\d{4}))?\\b`)))) {
    const mon = BULAN.includes(m[2]) ? BULAN.indexOf(m[2]) : BULAN_LAIN[m[2]];
    day = date(m[3] ? Number(m[3]) : Y, mon, Number(m[1]));
    if (day !== null && !m[3] && day < today) day = date(Y + 1, mon, Number(m[1]));
  } else if ((m = cut(/(?<![\d.])\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b(?![\d.])/)) && Number(m[2]) <= 12 && Number(m[1]) <= 31) {
    const y = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : Y;
    day = date(y, Number(m[2]) - 1, Number(m[1]));
    if (day !== null && !m[3] && day < today) day = date(y + 1, Number(m[2]) - 1, Number(m[1]));
  } else if ((m = cut(/\b(?:tgl|tanggal|tggl)\.?\s*(\d{1,2})\b/))) {
    const d = Number(m[1]);
    day = date(Y, M, d);
    if (day === null || day < today) day = date(M === 11 ? Y + 1 : Y, (M + 1) % 12, d);
  }
  if (m && day === null) check = "Tanggalnya tidak ada di kalender";
  const rel: [RegExp, number][] = [[/\b(?:besok\s+)?lusa\b/, 2], [/\b(?:besok|bsk|bsok|besuk|esok|tomorrow|tmrw|tmr)\b/, 1], [/\b(?:hari ini|hr ini|today|tonight)\b/, 0]];
  for (const [re, n] of rel) if (cut(re)) { day ??= today + n * DAY; break; }
  if ((m = cut(/\b(\d{1,2})\s*hari\s*(?:lagi|kedepan|ke depan)\b/))) day ??= today + Number(m[1]) * DAY;
  if ((m = cut(new RegExp(`\\b(?:hari\\s+|hr\\s+)?(${Object.keys(HARI).join("|")})(\\s+(?:depan|dpn|besok|ini|pagi|siang|sore|malam))?\\b`)))) {
    const next = /depan|dpn/.test(m[2] ?? "");
    if (m[1] === "minggu" && next && !/hari\s+minggu/.test(m[0])) { day ??= today + 7 * DAY; check ||= "“Minggu depan” bisa berarti hari Minggu atau tujuh hari lagi"; }
    else if (day === null) { day = today + ((HARI[m[1]] - weekday(now) + 7) % 7 || 7) * DAY; if (next) check ||= "Pastikan minggu ini atau minggu depan"; }
    const p = m[2]?.trim();
    if (p && /pagi|siang|sore|malam/.test(p)) { if (clock && !part && p !== "pagi" && p !== "siang" && Number(clock.split(":")[0]) < 12) clock = `${Number(clock.split(":")[0]) + 12}:${clock.split(":")[1]}`; else if (!clock) part = p; }
  }

  const soon = !!cut(/\b(?:sekarang|skrg|skrng|skr|sekrg|now|langsung ambil)\b/);
  const later = !!cut(/\b(?:nanti|ntar|entar)\b/);
  if (!clock && !soon) {
    const p = part ? [part, part] : cut(/\b(pagi|siang|sore|malam|malem|mlm)\b(?!\s*,?\s*(?:kak|min|mbak|mas|bu|pak|gan|sis|saya|aku|semua))/) ;
    const greet = /selamat\s+(?:pagi|siang|sore|malam)/.test(plain(src)) && !part;
    if (p && !greet) { clock = { pagi: "8:00", siang: "12:00", sore: "16:00" }[p[1]!] ?? "19:00"; check ||= `Jam "${p[1]}" belum pasti`; }
  }
  if (soon && !clock) return { at: Math.ceil((now + 30 * MIN) / (15 * MIN)) * 15 * MIN, check: "Pembeli ingin mengambil sekarang", rest: t };
  if (day === null && !clock) return { at: null, check: check || "Hari dan jamnya belum disebut", rest: t };
  if (!clock) return { at: atClock(day!, "10:00"), check: check || "Jamnya belum disebut", rest: t };
  let at = atClock(day ?? now, clock);
  if (day === null) {
    if (at <= now && !part && minuteOfDay(at) < 720 && at + 12 * HOUR > now && later) { at += 12 * HOUR; check ||= "Dianggap malam ini"; }
    else if (at <= now) { at += DAY; check ||= "Harinya tidak disebut"; }
    else if (!later) check ||= "Harinya tidak disebut";
  } else if (at <= now) check ||= "Jamnya sudah lewat";
  return { at, check, rest: t };
}

/* ---------- Roti dan jumlah ---------- */
type Tok = { t: "num"; n: number } | { t: "word"; w: string } | { t: "sep"; hard: boolean } | { t: "each" } | { t: "fix" } | { t: "drop" };
type Found = { raw: string; qty: number; guessed: boolean };

function tokenize(s: string, index: MenuIndex): Tok[] {
  const clean = plain(s)
    .replace(/kayu[\s-]*manis/g, "kayumanis").replace(/ulang[\s-]*tahun/g, "ulangtahun").replace(/gula[\s-]*aren/g, "gulaaren").replace(/red[\s-]*velvet/g, "redvelvet")
    .replace(/(?:rp\.?\s*)?\d[\d.,]*\s*(?:rb|ribu|rbu|k|jt|juta)\b/g, " , ").replace(/rp\.?\s*\d[\d.,]*/g, " , ")
    .replace(new RegExp(`\\b\\d+\\s*(?:-\\s*\\d+\\s*)?(?:${BUKAN_JUMLAH})\\b`, "g"), " , ")
    .replace(/\bga(?:k)?\s*jadi\b|\bgajadi\b|\bnggak\s+jadi\b|\bgk\s+jd\b/g, " gajadi ")
    .replace(/\bmasing\s*-?\s*(?:masing|2)\b|\bmasing2\b|\bmsg2\b|\bper item\b|\beach\b|\bsemuanya\b(?=\s*\d)/g, " masingmasing ")
    .replace(/\b(?:setengah|1\/2|½)\s*(?:lusin|lsn|dozen)\b/g, " 6 ").replace(/\b(?:selusin|a dozen)\b/g, " 12 ").replace(/\bsepasang\b/g, " 2 ").replace(/\bsekodi\b/g, " 20 ")
    .replace(/\b(\d+)\s*(?:lusin|lsn|dozen)\b/g, (_, n) => ` ${Number(n) * 12} `)
    .replace(/\b(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)\s+(?:lusin|lsn)\b/g, (_, n) => ` ${SATUAN[n] * 12} `).replace(/\blusin\b/g, " 12 ")
    .replace(/\b(dua|tiga|empat|lima|enam|tujuh|delapan|sembilan)\s+puluh(?:\s+(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan))?\b/g, (_, a, b) => ` ${SATUAN[a] * 10 + (b ? SATUAN[b] : 0)} `)
    .replace(/\b(dua|tiga|empat|lima|enam|tujuh|delapan|sembilan)\s+belas\b/g, (_, a) => ` ${SATUAN[a] + 10} `)
    .replace(/(\d)\s*[x×](?![a-z])/g, "$1 ").replace(/(?<![a-z])[x×]\s*(\d)/g, " $1").replace(/@\s*(\d)/g, " masingmasing $1").replace(/(\d)([a-z])/g, "$1 $2").replace(/([a-z])(\d)/g, "$1 $2");
  const out: Tok[] = [];
  const raw = clean.match(/\d+|[a-z']+|[,;\n+&/]|[.?!:=-]/g) ?? [];
  raw.forEach((r, i) => {
    if (/^\d+$/.test(r)) {
      const prev = raw[i - 1];
      // "isi 6" menerangkan kemasan, bukan jumlah pesanan.
      if (prev === "isi") return;
      out.push({ t: "num", n: Number(r) });
    } else if (r in SATUAN) {
      if (raw[i - 1] === "isi" && index.list.some((m) => m.tokens.includes(r))) out.push({ t: "word", w: r });
      else if (raw[i - 1] !== "isi") out.push({ t: "num", n: SATUAN[r] });
    } else if (r === "masingmasing") out.push({ t: "each" });
    else if (r === "gajadi" || r === "batal") out.push({ t: "drop" });
    else if (/^(eh|ralat|maksudnya|maksudku|jadinya|revisi|ganti|koreksi)$/.test(r)) out.push({ t: "fix" });
    else if (/^[,;\n+&/]$/.test(r) || /^(dan|sama|sm|dgn|dengan|plus|terus|trus|lalu|and|tambah|juga)$/.test(r)) out.push({ t: "sep", hard: r === "\n" });
    else if (/^[.?!]$/.test(r)) out.push({ t: "sep", hard: true });
    else if (/^(buat|untuk|utk|bwt|for|soalnya|karena|krn|biar|supaya|tulisan|ambil|diambil|pickup)$/.test(r)) out.push({ t: "word", w: "\u0000" });
    else if (/^[:=-]$/.test(r)) return;
    else if (!UNITS.has(r)) out.push({ t: "word", w: r });
  });
  return out;
}

function findItems(s: string, index: MenuIndex): Found[] {
  const items: Found[] = [];
  const known = (w: string) => { const c = canon(w, index.vocab); return index.vocab.has(c) || MAKANAN.has(c) || nearest(c, index.vocab) !== null; };
  /** Membuang sapaan di depan dan keterangan di belakang, menyisakan sebutan rotinya. */
  const phrase = (ws: string[]) => {
    const cut = ws.indexOf("\u0000");
    let list = cut === 0 ? phraseAfter(ws) : cut > 0 ? ws.slice(0, cut) : ws;
    list = list.filter((w) => w !== "\u0000" && !isFiller(w));
    const first = list.findIndex(known);
    return { text: (first > 0 ? list.slice(first) : list).join(" "), food: first >= 0 };
  };
  const phraseAfter = (ws: string[]) => { const rest = ws.slice(1); const i = rest.findIndex(known); return i >= 0 ? rest.slice(i) : []; };
  let from = 0;
  const push = (ws: string[], qty: number | null) => {
    const p = phrase(ws);
    if (!p.text || (!p.food && (qty === null || p.text.split(" ").length > 4))) return false;
    if (qty !== null && qty < 1) return false;
    items.push({ raw: p.text, qty: Math.min(1000, qty ?? 1), guessed: qty === null });
    return true;
  };

  let buf: string[] = [];
  let lead: number | null = null;
  let mode: "" | "fix" | "each" | "drop" = "";
  let after = false; // jumlah terakhir baru saja menutup sebuah roti
  const flush = (hard: boolean) => {
    if (mode === "drop" && buf.length) {
      const p = phrase(buf);
      const m = matchMenu(p.text, index);
      const at = items.findIndex((i) => i.raw === p.text || (m.id && matchMenu(i.raw, index).id === m.id));
      if (at >= 0) items.splice(at, 1);
    } else if (lead !== null) { if (!push(buf, lead) && !phrase(buf).text && items.length && items[items.length - 1].guessed) Object.assign(items[items.length - 1], { qty: lead, guessed: false }); }
    else if (buf.length) push(buf, null);
    buf = []; lead = null; mode = ""; after = false;
    if (hard) from = items.length;
  };
  for (const k of tokenize(s, index)) {
    if (k.t === "word") {
      if (after && isFiller(k.w)) continue;
      after = false;
      buf.push(k.w);
    } else if (k.t === "num") {
      if (mode === "each") { const open = items.slice(from).filter((i) => i.guessed); for (const i of open.length ? open : items.slice(from)) Object.assign(i, { qty: k.n, guessed: false }); mode = ""; buf = []; after = true; continue; }
      if ((mode === "fix" || mode === "drop") && items.length && !buf.some(known)) { Object.assign(items[items.length - 1], { qty: k.n, guessed: false }); mode = ""; buf = []; after = true; continue; }
      const said = buf.some((w) => w !== "\u0000" && !isFiller(w));
      if (lead !== null) { push(buf, lead); buf = []; lead = k.n; }
      else if (said && phrase(buf).food) { push(buf, k.n); buf = []; mode = ""; after = true; }
      else { buf = []; lead = k.n; }
    } else if (k.t === "each") { const keep = from; flush(false); from = keep; mode = "each"; }
    else if (k.t === "fix" || k.t === "drop") {
      // "brioche ga jadi" membatalkan; "6 croissant, eh ga jadi 8" mengganti jumlahnya.
      if (k.t === "drop" && buf.some(known) && lead === null) { mode = "drop"; flush(false); }
      else { if (lead !== null || buf.length) { const m = mode; flush(false); mode = m; } mode = k.t === "fix" ? "fix" : "drop"; }
    } else if (mode === "fix" || mode === "drop" || mode === "each") { if (buf.length) flush(k.hard); }
    else flush(k.hard && false);
  }
  flush(true);

  // Roti yang disebut dua kali disatukan bila sebutan pertamanya belum berjumlah.
  const out: Found[] = [];
  for (const i of items) {
    const same = out.find((x) => x.raw === i.raw || (matchMenu(x.raw, index).id && matchMenu(x.raw, index).id === matchMenu(i.raw, index).id));
    if (!same) out.push(i);
    else if (same.guessed && !i.guessed) Object.assign(same, i);
    else if (!i.guessed) same.qty += i.qty;
  }
  // Sebutan tanpa jumlah hanya dipakai bila benar-benar nama roti.
  const sure = out.some((i) => !i.guessed);
  return out.filter((i) => !i.guessed || (sure && /^(?:roti|kue)$/.test(i.raw) ? false : matchMenu(i.raw, index).state !== "tidak" || i.raw.split(" ").some((w) => MAKANAN.has(canon(w, index.vocab)))));
}
