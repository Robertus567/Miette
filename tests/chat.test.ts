import test from "node:test";
import assert from "node:assert/strict";
import { indexMenu, matchMenu } from "../lib/core/menu";
import { parseChat } from "../lib/core/parseChat";

/** Hari Minggu sore. Penanda hasil: "~" perlu dicek, "?" pilih salah satu, "!" tidak ada di menu. */
const NOW = Date.parse("2026-12-27T16:30:00+07:00");
const MENU = [["croissant", "Croissant Mentega"], ["pain", "Pain au Chocolat"], ["rol", "Rol Kayu Manis"], ["baguette", "Baguette Tradisi"], ["tawar", "Roti Tawar Susu"], ["sobek", "Roti Sobek Cokelat"], ["brioche", "Brioche Gula Aren"], ["eclair", "Éclair Vanila"], ["tart", "Tart Stroberi Mini"], ["kue", "Kue Stroberi Ulang Tahun"], ["bolu", "Bolu Pandan"], ["muffin", "Muffin Pisang"], ["kukis", "Kukis Cokelat Garam"], ["macaron", "Macaron Isi Enam"]].map(([id, name]) => ({ id, name }));

const CHATS: [chat: string, items: string, due: string | null, name?: string, note?: string][] = [
  ["Halo kak, aku Ratna. Mau pesan croissant 6 sama baguette 2 buat besok jam 4 sore ya, 081234567890","6 croissant|2 baguette","12-28 16:00","Ratna"],
  ["kak pesen kukis 10 bks bsk jam 9 pagi. dina 085612345678","10 kukis","12-28 09:00","Dina"],
  ["Nama: Budi Santoso\nHP: 0812-3456-7890\nPesanan:\n- Croissant 12\n- Muffin pisang 6\nAmbil: Senin jam 10.00","12 croissant|6 muffin","12-28 10:00","Budi Santoso"],
  ["6 brioche, 4 rol kayu manis, 1 roti tawar. ambil lusa jam 14.30. a.n. Sinta","6 brioche|4 rol|1 tawar","12-29 14:30","Sinta"],
  ["Selamat pagi, saya ingin memesan satu lusin croissant untuk hari Jumat pukul 08.00. Terima kasih, Hendra +62 812 9988 7766","12 croissant","01-01 08:00","Hendra"],
  ["min, muffin pisang setengah lusin ya buat ntar sore jam 5","6 muffin","12-27 17:00",""],
  ["mau order croissant dua belas sama kukis lima, besok siang jam 1, atas nama Wulan","12 croissant|5 kukis","12-28 13:00","Wulan"],
  ["Croissant x6\nBaguette x2\nBrioche x4\n\nBesok 15.00, Yoga 087811223344","6 croissant|2 baguette|4 brioche","12-28 15:00","Yoga"],
  ["kak masih ada kue stroberi ulang tahun? kalau ada mau 1 buat tgl 30 jam 3 sore, tulisannya Selamat Ultah Raka. dari Mega","1 kue","12-30 15:00","Mega","Tulisan: Selamat Ultah Raka"],
  ["pesan 20pcs croissant 10pcs pain au chocolat utk rapat kantor besok jam 8 pagi, bu Lestari 0811223344","20 croissant|10 pain","12-28 08:00","Bu Lestari"],
  ["Assalamualaikum, saya Aisyah. Pesan roti sobek 2 dan roti tawar 1 untuk besok ba'da ashar","2 sobek|1 tawar","12-28 15:30","Aisyah"],
  ["crossant 5, bagget 3, besok jam 10 ya kak. Tono","5 croissant|3 baguette","12-28 10:00","Tono"],
  ["mau keju 6 sama cokelat 10 buat besok jam 4 sore ya, Ratna 081234567890","6 !keju|10 ?cokelat","12-28 16:00","Ratna"],
  ["Pesan donat 12 sama croissant 6, besok jam 9 pagi. Fitri","12 !donat|6 croissant","12-28 09:00","Fitri"],
  ["Kak pesen lapis legit 1 loyang buat hari Minggu jam 11. Bu Ning 081390001122","1 !lapis legit","01-03 11:00","Bu Ning"],
  ["croissant 6 aja, eh ga jadi 8 deh. besok jam 7 pagi. Rio","8 croissant","12-28 07:00","Rio"],
  ["Mau kukis cokelat 15 dikirim ke Jl. Pemuda No. 12 Semarang besok jam 2 siang. Vina 0899 1234 567","15 kukis","12-28 14:00","Vina","Pemuda No 12"],
  ["croissant 4 (2 kotak terpisah), baguette 1, ambil 28/12 jam 9. Pak Joko","4 croissant|1 baguette","12-28 09:00","Pak Joko","2 kotak terpisah"],
  ["hi i'm Clara, can I get 6 croissants and 2 baguettes tomorrow at 3pm? 081200011122","6 croissant|2 baguette","12-28 15:00","Clara"],
  ["kakkk mau brioche nya 3 yaa, sm macaron 2 box, bsk mlm jam 7 🙏 - Tasya","3 brioche|2 macaron","12-28 19:00","Tasya"],
  ["[27/12 14.02] Rara: kak pesan croissant 6\n[27/12 14.03] Rara: sama muffin 4\n[27/12 14.05] Rara: buat besok jam 10 ya","6 croissant|4 muffin","12-28 10:00","Rara"],
  ["Pesan croissant, baguette, sama brioche masing-masing 5 buat Rabu jam 9 pagi. Galih","5 croissant|5 baguette|5 brioche","12-30 09:00","Galih"],
  ["Kak rolnya 4 tanpa kacang ya, anakku alergi. Besok jam 8.30. Mama Kenzo 082155667788","4 rol","12-28 08:30","Mama Kenzo","kacang"],
  ["croissant 2 lusin, kukis 1 lusin, tanggal 31 Desember jam 5 sore. DP dulu bisa? Andre","24 croissant|12 kukis","12-31 17:00","Andre"],
  ["sy mau ambil skrg bisa? croissant 3 baguette 1. nama Lia","3 croissant|1 baguette","12-27 17:00","Lia"],
  ["budget 200rb dapat berapa croissant? buat besok jam 12, Nando","TANYA","12-28 12:00","Nando"],
  ["Pesanan arisan: croissant 25, muffin pisang 25, roti sobek 5, kukis 30. Sabtu 2 Januari 2027 pukul 09.00. Ibu Kartika, 0813-2222-3333","25 croissant|25 muffin|5 sobek|30 kukis","01-02 09:00","Ibu Kartika"],
  ["Kak, brioche 6 sama kukis 10 buat besok jam 4 sore ya. Ratna","6 brioche|10 kukis","12-28 16:00","Ratna"],
  ["tart 3 besok jam 10. Sari","3 tart","12-28 10:00","Sari"],
  ["tart cokelat 2 besok jam 10. Sari","2 !tart cokelat","12-28 10:00","Sari"],
  ["tart stroberi 2 besok jam 10 pagi. Sari","2 tart","12-28 10:00","Sari"],
  ["tart stroberi besar 1 besok jam 10 pagi. Sari","1 ~tart","12-28 10:00","Sari"],
  ["croissant keju 4 buat lusa jam 9 pagi, Dedi","4 !croissant keju","12-29 09:00","Dedi"],
  ["roti cokelat 5 besok jam 8 pagi. Lina","5 sobek","12-28 08:00","Lina"],
  ["kue 2 besok jam 8 pagi. Lina","2 ?kue","12-28 08:00","Lina"],
  ["roti croissant 4, besok jam 8 pagi","4 croissant","12-28 08:00",""],
  ["bolu pandan 2 sama eclair vanilla 6 besok pagi. Pak Yusuf","2 bolu|6 eclair","12-28 08:00","Pak Yusuf"],
  ["cinnamon roll 8 besok jam 11. Bella","8 rol","12-28 11:00","Bella"],
  ["Mau pesan:\n1. Croissant - 10\n2. Baguette - 4\n3. Bolu pandan - 1\nAmbil Selasa jam 13.00\nNama: Tutik","10 croissant|4 baguette|1 bolu","12-29 13:00","Tutik"],
  ["pesan sepuluh croissant dan lima belas kukis besok jam sembilan pagi, an Joni","10 croissant|15 kukis","12-28 09:00","Joni"],
  ["min mau dua puluh lima muffin buat jumat jam 7 pagi. Sekar","25 muffin","01-01 07:00","Sekar"],
  ["croissant 10 brioche 5 kukis 20 besok jam 3 sore. Anto","10 croissant|5 brioche|20 kukis","12-28 15:00","Anto"],
  ["10 croissant 5 brioche 20 kukis besok jam 3 sore. Anto","10 croissant|5 brioche|20 kukis","12-28 15:00","Anto"],
  ["baguette 3 sama brioche 4, brioche ga jadi. besok jam 9 pagi. Wati","3 baguette","12-28 09:00","Wati"],
  ["croissant 5 ralat 7 ya kak, besok jam 9 pagi, Bagus","7 croissant","12-28 09:00","Bagus"],
  ["mau macaron isi enam 2 kotak, besok lusa jam 4 sore, Citra","2 macaron","12-29 16:00","Citra"],
  ["Kue ultah 1, tulisannya Happy Birthday Nara, tgl 5 jam 10 pagi. Bunda Nara","1 kue","01-05 10:00","Bunda Nara","Happy Birthday Nara"],
  ["pesan croissant 12 untuk 10 orang besok jam 10. Tia","12 croissant","12-28 10:00","Tia"],
  ["besok jam setengah 5 sore ambil baguette 2, Rudi","2 baguette","12-28 16:30","Rudi"],
  ["kukis 12 minggu depan jam 10 pagi, Sasa","12 kukis","01-03 10:00","Sasa"],
  ["muffin 6 30/12 jam 14.00 a/n Doni","6 muffin","12-30 14:00","Doni"],
  ["Halo, ini Pak Slamet. Roti tawar 3, bolu 1. Hari ini jam 7 malam","3 tawar|1 bolu","12-27 19:00","Pak Slamet"],
  ["pain au chocolat 6 dong kak buat hari kamis habis maghrib. Ayu","6 pain","12-31 18:15","Ayu"],
  ["ada donat?","TANYA",null,""],
  ["harga croissant berapa kak?","TANYA",null,""],
  ["croisant 3, mufin 2, makaron 1 besok jm 10 pagi. Ucup","3 croissant|2 muffin|1 macaron","12-28 10:00","Ucup"],
  ["risol mayo 20 sama croissant 5 besok jam 8 pagi. Ibu Sri","20 !risol mayo|5 croissant","12-28 08:00","Ibu Sri"],
  ["Pesan kukis 5 toples dan eclair 10 pcs, tanggal 3 Januari 2027, 09:30. Atas nama: Dewi Lestari, WA +62 857-1234-5678","5 kukis|10 eclair","01-03 09:30","Dewi Lestari"],
  ["croissant mentega 6\nroti sobek coklat 2\nTanpa gula ya kak\nbesok jam 8 pagi\nMaya","6 croissant|2 sobek","12-28 08:00","Maya","Tanpa gula"],
  ["mau 4 baguet buat besok siang, Hana","4 ~baguette","12-28 12:00","Hana"],
  ["stroberi 3 besok jam 10 pagi. Gita","3 ?stroberi","12-28 10:00","Gita"],
  ["kak pesan brioche gula aren 8 sm rol kayu manis 8 @ kotak terpisah, sabtu jam 9 pagi. Rina","8 brioche|8 rol","01-02 09:00","Rina"],
  ["croissant sama kukis @10 besok jam 10 pagi. Joko","10 croissant|10 kukis","12-28 10:00","Joko"],
  ["croissant besok jam 10 pagi. Joko","1 croissant","12-28 10:00","Joko"],
  ["Tolong siapkan 3 roti sobek coklat, 2 roti tawar susu dan 1 bolu pandan utk senin depan jam 8 pagi. Bu Endang 0878 1111 2222","3 sobek|2 tawar|1 bolu","12-28 08:00","Bu Endang"],
  ["6 croissant 2 kopi susu besok jam 10. Vino","6 croissant|2 !kopi susu","12-28 10:00","Vino"],
  ["Siang min. Bisa pesan kue buat arisan hari sabtu? butuh muffin 30 dan eclair 30, diambil jam 1 siang. Bu Ratih 08129998877","30 muffin|30 eclair","01-02 13:00","Bu Ratih"],
  ["Brioche 3, Croissant 3, Tart 3. Besok, 10.30. Nisa","3 brioche|3 croissant|3 tart","12-28 10:30","Nisa"],
  ["aku mau yg croissant 2 aja sm bagguette nya satu, ambilnya nanti malem jam 7 ya","2 croissant|1 baguette","12-27 19:00",""],
  ["Mas pesan 100 croissant utk acara kantor tgl 15 januari jam 7 pagi, bisa? PT Maju, Pak Herman 0811 222 3334","100 croissant","01-15 07:00","Pak Herman"],
  ["tolong bungkus 5 roti sobek coklat keju besok jam 9, Tari","5 !roti sobek coklat keju","12-28 09:00","Tari"],
  ["mau pesen kue tart buat ultah anakku yg ke 7, besok jam 3 sore. Mama Dito","1 tart","12-28 15:00","Mama Dito"],
  ["roti tawar 2 loaf, ambil besok pagi jam 7.15 - Hendro","2 tawar","12-28 07:15","Hendro"],
  ["Pesanan atas nama Lestari: 8 pain au chocolat, 8 croissant. Diambil 2 Januari 2027 pukul 15.00","8 pain|8 croissant","01-02 15:00","Lestari"],
  ["kak order kukis 3 toples sama brownies 2 loyang ya buat rabu sore jam 4, dari Kinan","3 kukis|2 !brownies","12-30 16:00","Kinan"],
  ["ambil 4 roti hari ini jam 6 sore. Yanto","4 ?roti","12-27 18:00","Yanto"],
  ["muffin pisang 1 lusin + bolu pandan 2, selasa 29/12 jam 10. Fajar","12 muffin|2 bolu","12-29 10:00","Fajar"],
  ["halo saya Putri mau pesan croissant sebanyak 7 dan kukis sebanyak 9 untuk besok jam 11 siang","7 croissant|9 kukis","12-28 11:00","Putri"],
  ["Croissant: 4\nKukis: 6\nBrioche: 2\nNama: Eka\nJam ambil: 16.30 besok","4 croissant|6 kukis|2 brioche","12-28 16:30","Eka"],
  ["2x baguette, 3x eclair tmrw 10am. thanks, Kevin","2 baguette|3 eclair","12-28 10:00","Kevin"],
  ["pesen croissant 3 yg 1 dipisah ya, besok jam 9. Lala","3 croissant","12-28 09:00","Lala"],
  ["Buka jam berapa ya kak?","TANYA",null,""],
  ["Roti tawar 1, jangan dipotong ya. Besok jam 8 pagi, Om Beni","1 tawar","12-28 08:00","Om Beni","angan dipotong"],
  ["mau croissant 4 atau 5 gitu besok jam 9 pagi, Sisi","4 croissant","12-28 09:00","Sisi"],
  ["croissant  6\nbaguette 2\n\nbsk jam 16.00\nratna","6 croissant|2 baguette","12-28 16:00","Ratna"],
  ["Sus 10, kroket 20, besok jam 8. Bu Harti","10 !sus|20 !kroket","12-28 08:00","Bu Harti"],
];

for (const [chat, items, due, name, note] of CHATS)
  test(`chat: ${chat.replace(/\n/g, " / ").slice(0, 90)}`, () => {
    const d = parseChat(chat, MENU, NOW);
    const got = d.question ? "TANYA" : d.items.map((i) => `${i.qty} ${{ cocok: "", cek: "~", pilih: "?", tidak: "!" }[i.match.state]}${i.match.id ?? i.raw}`).join("|");
    assert.equal(got, items);
    assert.equal(d.dueAt === null ? null : new Date(d.dueAt + 7 * 3_600_000).toISOString().slice(5, 16).replace("T", " "), due);
    if (name !== undefined) assert.equal(d.customer, name);
    if (note) assert.ok(d.note.includes(note), d.note);
  });

test("menu: tart yang tidak dijual tidak diganti tart lain", () => {
  const one = indexMenu([{ id: "tc", name: "Tart Cokelat" }, { id: "cm", name: "Croissant Mentega" }]);
  assert.equal(matchMenu("tart", one).id, "tc");
  assert.equal(matchMenu("tart coklat", one).id, "tc");
  assert.equal(matchMenu("tart choco dong kak", one).id, "tc");
  const no = matchMenu("tart stroberi", one);
  assert.equal(no.state, "tidak");
  assert.deepEqual(no.choices, ["tc"], "tart lain hanya ditawarkan sebagai pilihan");
  assert.equal(matchMenu("croissant keju", one).state, "tidak");
  const two = indexMenu([{ id: "tc", name: "Tart Cokelat" }, { id: "ts", name: "Tart Stroberi Mini" }]);
  assert.equal(matchMenu("tart", two).state, "pilih");
  assert.equal(matchMenu("tart stroberi", two).id, "ts");
  assert.equal(matchMenu("tart stroberi besar", two).state, "cek");
  assert.equal(matchMenu("tart strobri", two).id, "ts");
});
