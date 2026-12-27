# Miette

Ruang kerja digital untuk UMKM bakery. Miette menyatukan pesanan, jadwal oven, stok bahan, harga jual, tim, keuangan, dan website toko di satu dapur 3D.

*Miette* berarti remah roti dalam bahasa Prancis. Untung bakery kecil sering hilang dari hal sekecil itu: gram bahan yang tidak dihitung dan roti yang tidak terjual.

Dibuat untuk ITC 9.0, bidang Web Development, sektor **Digitalisasi UMKM & Ekonomi Lokal**.

**Buka aplikasinya: [miette-bake.vercel.app](https://miette-bake.vercel.app)**

![Beranda Miette](public/cuplikan/beranda.webp)

## Masalah yang diselesaikan

| Masalah di bakery kecil | Yang dilakukan Miette |
| --- | --- |
| Pesanan tercecer di chat | Chat ditempel, lalu dibaca menjadi pesanan. Pesanan website masuk sendiri |
| Oven penuh di jam yang salah | Jadwal dihitung mundur dari jam ambil dan mencari celah oven yang kosong |
| Harga dikira-kira | Modal per buah menghitung bahan, upah, oven, kemasan, dan adonan tercecer |
| Bahan habis saat dibutuhkan | Stok berkurang otomatis menurut resep, dengan peringatan dan daftar belanja |
| Roti sore dibuang | Harga hemat disarankan menurut umur roti, tidak di bawah modal bahan |

## Fitur

Setiap fitur adalah satu benda di ruang 3D. Semua fitur juga tersedia dalam tampilan 2D.

| Nama | Benda | Kegunaan |
| --- | --- | --- |
| Bonjour | Jam dinding | Garis waktu pekerjaan hari ini |
| Comptoir | Meja layan | Pesanan, uang muka, kasir cepat, pembaca chat |
| Fournée | Oven batu | Penjadwal oven: aduk, istirahat, panggang, dingin |
| Vitrine | Lemari kaca | Etalase, produk, resep, umur simpan |
| Dernière Miette | Peti roti | Penyelamatan roti sisa: hemat, donasi, olah |
| Garde-Manger | Rak bahan | Stok per kemasan, kedaluwarsa, daftar belanja |
| Juste Prix | Timbangan | Modal, harga jual tiga saluran, simulasi bahan naik |
| Caisse | Mesin kasir | Uang masuk dan keluar, grafik, unduhan CSV |
| Brigade | Papan tulis | Tugas, anggota, dan izin per fitur |
| Enseigne | Papan nama | Website toko dengan editor seret dan lepas |

Ditambah notifikasi 16 jenis yang mengikuti izin penerimanya, asisten AI, kalkulator takaran tanpa akun, dan mode coba berisi toko contoh yang benar-benar berjalan.

## Akun untuk mencoba

| Peran | Masuk dengan | Kata sandi |
| --- | --- | --- |
| Pemilik (juri) | `juri@miette.id` | `remahroti9` |
| Baker | `bagas.kenanga` | `remahroti9` |
| Kasir | `nadia.kenanga` | `remahroti9` |

Akun ini memakai toko contoh **Kenanga Boulangerie** yang disusun ulang setiap hari. Website tokonya ada di [miette-bake.vercel.app/toko/kenanga](https://miette-bake.vercel.app/toko/kenanga). Tombol **Coba sebagai pemilik bakery** di beranda membuat salinan pribadi tanpa akun, yang terhapus setelah 2 hari.

Alur yang disarankan:

1. Buka beranda, tekan **Coba sebagai pemilik bakery**.
2. Tekan **Pesan lewat website**, lalu kirim satu pesanan.
3. Kembali ke dapur. Lonceng berbunyi tanpa memuat ulang halaman.
4. Terima pesanan di Comptoir, lalu buka Fournée dan masukkan ke jadwal.
5. Jalankan panggangannya, lalu lihat stok, etalase, dan Caisse berubah.

## Menjalankan di komputer sendiri

### Windows, sekali klik

Klik dua kali **`Jalankan-Miette.bat`**. Berkas ini memeriksa Node.js, memasang komponen, menyusun aplikasi, lalu membuka browser. Internet hanya dibutuhkan saat pertama kali. Tidak perlu memasang basis data.

### Windows, macOS, atau Linux lewat terminal

Butuh Node.js 20.9 atau lebih baru.

```bash
npm run jalankan
```

Untuk pengembangan:

```bash
npm install
npm run dev
```

### Variabel lingkungan

Salin `.env.example` menjadi `.env.local`. Semuanya opsional di komputer sendiri.

| Nama | Kegunaan |
| --- | --- |
| `DATABASE_URL` | PostgreSQL. Bila kosong, aplikasi memakai PGlite di folder `.data` |
| `AUTH_SECRET` | Penanda tangan sesi, minimal 16 karakter. Wajib di server |
| `GEMINI_API_KEY` | Asisten AI. Bila kosong, asisten menjawab dari basis pengetahuan lokal |

## Teknologi

| Bagian | Pilihan | Alasan |
| --- | --- | --- |
| Kerangka | Next.js 16, React 19, TypeScript | Halaman dan server dalam satu kode, tipe data terjaga dari basis data sampai layar |
| Tampilan | Tailwind CSS 4, container query | Panel yang sama rapi di HP, tablet, dan layar lebar |
| 3D | Three.js | Semua model disusun dari kode, tanpa berkas model unduhan |
| Basis data | PostgreSQL di Neon, PGlite untuk lokal | SQL yang sama di server dan di komputer sendiri |
| Keamanan | JWT di cookie httpOnly, bcrypt, Zod | Setiap aksi memeriksa sesi, toko, izin, dan isi data |
| AI | Google Gemini | Menjawab dari pengetahuan aplikasi dan keadaan toko |
| Hosting | Vercel | Terbit otomatis setiap ada push ke `main` |

## Susunan kode

```
app/            halaman publik, dapur, editor, website toko, API
components/     tampilan; three/ berisi seluruh model 3D
lib/core/       perhitungan murni: oven, harga, umur roti, stok, pembaca chat
lib/server/     basis data, izin, layanan, notifikasi
lib/actions/    aksi yang dipanggil dari browser
tests/          uji perhitungan dan uji alur dengan basis data sungguhan
scripts/        penjalan lokal dan pembuat gambar dari model 3D
```

## Pengujian

```bash
npm test
```

Mencakup penjadwal oven, harga, umur roti, pemakaian stok, dan alur lengkap dari pesanan website sampai pembayaran.

## Batasan

- Pembayaran dicatat, belum diproses secara online.
- Pengiriman belum tersambung ke layanan kurir.
- Aplikasi membutuhkan koneksi internet, kecuali dijalankan di komputer sendiri.
- Waktu memakai zona WIB.
