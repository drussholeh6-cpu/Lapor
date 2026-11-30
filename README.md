# Lacak Aduan

Lacak Aduan adalah aplikasi web pengaduan publik untuk Kota Lowokwaru. Warga dapat mengirim laporan tanpa membuat akun, lalu memantau tindak lanjut menggunakan nomor aduan. Petugas mengelola laporan melalui ruang kerja internal; admin juga dapat mengelola akun petugas.

## Fitur

### Untuk warga

- Mengirim aduan dengan email wajib, nama opsional, kategori, lokasi, tingkat prioritas, dan deskripsi.
- Memilih titik lokasi pada peta atau menggunakan lokasi perangkat. Koordinat yang disimpan dibulatkan.
- Menambahkan foto bukti; gambar dikompres dan disimpan pada Supabase Storage.
- Mendapat nomor aduan dan konfirmasi melalui email jika layanan email dikonfigurasi.
- Melacak aduan, membaca status dan catatan yang ditujukan untuk warga, serta melihat riwayat tindak lanjut.
- Melihat papan pemantauan, sebaran lokasi, serta statistik publik yang disinkronkan setiap 15 detik; peta statistik hanya menampilkan area agregat dengan sedikitnya tiga aduan.

### Untuk petugas dan admin

- Masuk menggunakan akun yang dibuat oleh admin; pendaftaran publik tidak tersedia.
- Petugas melihat dan menangani aduan sesuai unitnya. Admin dapat mengakses seluruh aduan.
- Memfilter aduan menurut status dan prioritas, mengubah prioritas/unit/status, menyertakan alasan saat menolak aduan, dan mencatat tindak lanjut dengan bukti foto.
- Memilih visibilitas catatan dan bukti tindak lanjut: publik atau internal.
- Memantau ringkasan, tren laporan per tanggal/bulan/tahun dengan filter rentang tanggal. Grafik menampilkan 30 hari, 12 bulan, atau 5 tahun terakhir secara default.
- Menerima notifikasi dashboard saat aduan baru masuk; daftar aduan diperiksa tiap 15 detik dan saat dashboard kembali aktif.
- Admin dapat mengelola akun petugas dan menghapus aduan.

## Tampilan & Asisten AI

- **Tema Glass Modern** (`public/glass.css`): lapisan kaca di atas `style.css`, palet lumut + lime, mode gelap (default) dan terang. Untuk latar foto sendiri, taruh gambar di `public/img/bg.jpg` lalu tambahkan `:root { --hero-photo: url(/img/bg.jpg); }`.
- **Asisten AI (Google Gemini)**: widget chat di pojok kanan bawah. Browser hanya memanggil `POST /api/chat`; kunci `GEMINI_API_KEY` **hanya ada di server**. Aktifkan dengan mengisi `GEMINI_API_KEY` (dan opsional `GEMINI_MODEL`) di environment. Tanpa kunci, widget tetap tampil dengan pesan bahwa asisten belum aktif.
- Batas default chat: 6 pesan/menit dan 60 pesan/jam per IP pada setiap proses backend, maksimal 600 karakter per pesan. Pada deployment multi-instance, batas ini tidak dibagi secara global.

## Alur status

Alur penanganan terdiri dari aduan diterima, diverifikasi, diproses, lalu selesai atau ditolak. Status dan catatan publik dapat dilihat warga saat melacak. Catatan internal hanya tersedia bagi petugas. Penolakan harus disertai alasan.

## Teknologi

- Node.js 20 atau lebih baru dan Express
- Supabase PostgreSQL, Auth, dan Storage
- Brevo untuk pengiriman email transaksional
- Leaflet untuk peta
- ExcelJS untuk ekspor laporan
- HTML, CSS, dan JavaScript untuk antarmuka web

## Menjalankan secara lokal

### Persyaratan

- Node.js 20+
- npm
- Project Supabase dengan kredensial yang sesuai

### Instalasi

```bash
git clone https://github.com/drussholeh6-cpu/Lapor.git
cd Lapor
npm install
```

Salin `.env.example` menjadi `.env`, lalu isi konfigurasi yang diperlukan:

```env
NODE_ENV=development
PORT=3000
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
BREVO_API_KEY=your-brevo-api-key
SMTP_FROM_EMAIL=noreply@example.com
SMTP_FROM_NAME=Lacak Aduan
PUBLIC_APP_URL=http://localhost:3000
CHALLENGE_SECRET=generate-a-long-random-secret
```

Jangan masukkan kredensial asli ke Git. `SUPABASE_SERVICE_ROLE_KEY` hanya digunakan di backend dan harus dirahasiakan. `CHALLENGE_SECRET` digunakan untuk menandatangani tantangan matematika anti-bot. Email memerlukan `BREVO_API_KEY`, `SMTP_FROM_EMAIL`, dan `PUBLIC_APP_URL`; URL publik di production harus menggunakan HTTPS.

Siapkan skema dan bucket Supabase dengan menjalankan `database/supabase.sql` melalui SQL Editor Supabase. Kemudian jalankan:

```bash
npm run dev
```

Buka <http://localhost:3000>. Untuk menjalankan tanpa watch mode, gunakan `npm start`.

## Perintah npm

| Perintah | Kegunaan |
| --- | --- |
| `npm start` | Menjalankan server |
| `npm run dev` | Menjalankan server dengan Node watch mode |
| `npm run test:api` | Menjalankan pemeriksaan API dasar pada server lokal |
| `npm run staff:claims` | Menjalankan utilitas klaim petugas |
| `npm run migrate:firebase` | Menjalankan utilitas migrasi Firebase ke Supabase |

Tes otomatis yang tersedia dapat dijalankan dengan:

```bash
node --test
```

## Endpoint API

Semua endpoint backend diawali `/api`. Endpoint yang memerlukan sesi memakai autentikasi petugas berbasis cookie.

### Kesehatan dan statistik publik

| Metode | Endpoint | Keterangan |
| --- | --- | --- |
| `GET` | `/api/health` | Status aplikasi dan pemeriksaan koneksi database |
| `GET` | `/api/statistics` | Statistik publik |
| `GET` | `/api/complaints` | Daftar aduan untuk papan publik |
| `GET` | `/api/complaints/:code` | Detail publik aduan berdasarkan nomor |
| `GET` | `/api/challenge` | Tantangan matematika anti-bot |
| `GET` | `/api/chat/status` | Apakah asisten AI aktif |
| `POST` | `/api/chat` | Tanya asisten AI (Gemini) |

### Pengiriman dan interaksi warga

| Metode | Endpoint | Keterangan |
| --- | --- | --- |
| `POST` | `/api/complaints` | Mengirim aduan |
| `POST` | `/api/complaints/:code/confirmation` | Mengirim ulang konfirmasi |
| `POST` | `/api/complaints/:code/replies` | Membalas permintaan informasi |

### Autentikasi dan pengelolaan akun

| Metode | Endpoint | Akses |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Petugas/admin |
| `GET` | `/api/auth/me` | Sesi petugas/admin |
| `POST` | `/api/auth/logout` | Keluar dari sesi |
| `GET` | `/api/auth/staffs` | Admin |
| `POST` | `/api/auth/staffs/register` | Admin |
| `PATCH` | `/api/auth/staffs` | Admin |
| `DELETE` | `/api/auth/staffs` | Admin |

### Ruang kerja petugas

| Metode | Endpoint | Akses |
| --- | --- | --- |
| `GET` | `/api/staff/complaints` | Petugas/admin |
| `GET` | `/api/staff/complaints/:code` | Petugas/admin |
| `PATCH` | `/api/staff/complaints/:code` | Petugas/admin |
| `GET` | `/api/staff/complaints/report.xlsx` | Petugas/admin |
| `DELETE` | `/api/staff/complaints` | Admin |

## Struktur kode

- `public/` — halaman web, stylesheet, dan JavaScript frontend
- `routes/`, `controllers/` — routing API dan penanganan request
- `services/`, `models/` — logika bisnis, statistik, email, laporan, dan akses data
- `middleware/` — autentikasi, otorisasi, dan tantangan anti-bot
- `config/` — konfigurasi Supabase
- `core/` — inisialisasi Express, middleware umum, dan penanganan error
- `database/supabase.sql` — skema database dan konfigurasi bucket bukti
- `scripts/` — utilitas administrasi, migrasi, dan pemeriksaan API
- `tests/` — tes statistik publik dan layanan email

## Deployment

Konfigurasi `vercel.json` mengarahkan request ke server Node.js. Atur variabel environment dari `.env.example` pada platform deployment; jangan mengunggah file `.env`. Pastikan URL aplikasi production menggunakan HTTPS dan sesuai dengan `PUBLIC_APP_URL` agar tautan email mengarah ke situs yang benar.

## Privasi

Informasi identitas pelapor tidak ditampilkan pada papan publik maupun statistik publik. Statistik wilayah menggunakan area agregat, bukan alamat pelapor. Catatan internal dan bukti internal hanya ditujukan untuk petugas.

## Keamanan

- Content-Security-Policy ketat (tanpa script inline, `object-src 'none'`, `frame-ancestors 'none'`), HSTS di production, Permissions-Policy.
- Respons 5xx tidak membocorkan pesan internal; `/api/health` tidak menampilkan detail error database.
- Service worker melewatkan seluruh request `/api/*`; respons API bertanda `no-store` tidak disimpan ke cache perangkat.
- Chat AI: kunci hanya di server, input disanitasi dan dibatasi, instruksi sistem membatasi topik, balasan dirender dengan `textContent` (anti-XSS), error upstream tidak diteruskan ke klien.
- **Jangan pernah commit** `.env` atau `serviceAccountKey.json`. Jika sempat terunggah/terkirim ke pihak lain, putar (rotate) semua kuncinya.
