# Panduan instalasi Framecraft — rilis V10 (DRAFT)

**Status dokumen:** panduan persiapan saja. Dokumen ini bukan persetujuan deploy, bukan perintah mengaktifkan backend, dan tidak mengubah konfigurasi produksi.

**Basis pemeriksaan:** branch `develop`, commit merge PR #110 `4f6b3088e1c82110cce7d745a7775ea7150a4f33` (15 Desember 2026).

> **Peringatan sebelum mulai:** pada commit ini, kode server V9 sudah ada, tetapi `README.md`, `docs/SETUP.md`, `index.html`, dan `dist/index.html` masih menyebut V5 RC.6.6. Belum ditemukan paket rilis V10 yang disahkan atau manifest berkas instalasi V10. Jangan menganggap folder `dist/` atau ZIP QA sebagai paket produksi. Panduan ini sengaja menandai bagian yang belum dapat dipastikan.

## 0. Siapkan keputusan terlebih dahulu

Yang sudah diketahui:

- Domain rilis aplikasi: `64.saiba.id`.
- Akses cPanel: Firman sudah login sendiri ke cPanel. Panduan ini tidak meminta kredensial dan tidak mengakses cPanel.

Yang masih perlu diperiksa langsung oleh Firman di cPanel (tanpa membagikan kredensial):

- Penyedia dan paket hosting: `[HOSTING]`
- Root folder web / document root untuk `64.saiba.id`: `[DOCUMENT_ROOT]`
- Host database: `[DB_HOST]`
- Nama database: `[DB_NAME]`
- Pengguna database: `[DB_USER]`

Hosting harus dikonfirmasi mendukung PHP **8.1 atau lebih baru**, ekstensi **PDO MySQL**, MySQL dengan tabel InnoDB, HTTPS, pengaturan environment variable untuk proses PHP, dan aturan rewrite/deny yang setara dengan berkas `.htaccess` di repositori. GitHub Pages tidak dapat menjalankan API PHP ini.

## 1. Upload berkas aplikasi

**Status sekarang: TUNDA.** Jangan upload atau deploy dari panduan draft ini.

Sebelum upload, Firman perlu menyetujui paket rilis dan lokasi document root. Repository belum menyediakan manifest paket V10 yang menyatakan berkas mana yang merupakan artefak produksi.

Temuan struktur yang harus diperhatikan saat paket disetujui:

- `index.html` adalah halaman aplikasi pada root dan saat ini masih berjudul **Framecraft Studio — V5 RC.6.6 Device Audit**. Halaman ini memuat berkas relatif di `js/` dan `v8/`; jangan upload `index.html` sendirian.
- `dist/index.html` juga masih berjudul V5 RC.6.6 dan merujuk `../v8/voice-provider.js` serta `../v8/voice-provider-status.js`. Jangan memindahkannya ke root atau menganggapnya paket mandiri tanpa keputusan artefak yang eksplisit.
- API autentikasi berada di `api/v9/index.php`; API persistence berada di `api/v9/persistence.php`.
- Modul server-only berada di `server/v9/`. Berkas `server/v9/.htaccess` menolak akses HTTP langsung. Jika hosting bukan Apache, siapkan aturan deny yang setara. Penempatan di luar document root hanya boleh dilakukan jika jalur include relatif PHP tetap benar.
- Komponen kuota dan skema berada di `backend/v9/`. Pertahankan struktur relatif yang dibutuhkan oleh include PHP.
- `setup-native.py --qa-only` membuat `framecraft-v5-native-qa-only.zip` yang secara eksplisit **internal QA only / distribution_approved=false**. Jangan upload atau distribusikan ZIP tersebut.

Checklist setelah paket rilis disetujui:

- [ ] Domain rilis `64.saiba.id` sudah ditetapkan.
- [ ] Firman memeriksa detail hosting dan document root `64.saiba.id` langsung di cPanel.
- [ ] DNS `64.saiba.id` sudah mengarah ke hosting yang benar (perlu bukti live).
- [ ] HTTPS/SSL `64.saiba.id` benar-benar aktif dan diuji (perlu bukti live).
- [ ] Paket V10 dan manifest berkas produksinya disetujui.
- [ ] Berkas diunggah sesuai manifest dengan struktur direktori tetap utuh.
- [ ] `api/v9/.htaccess` atau aturan rewrite setara berfungsi.
- [ ] `server/v9/` tidak dapat dibuka langsung melalui HTTP.
- [ ] Domain sudah menggunakan HTTPS.

## 2. Buat database

Gunakan database MySQL khusus aplikasi dan pengguna database khusus dengan hak minimum yang diperlukan. Jangan memakai akun root database untuk aplikasi.

Untuk **database baru/kosong**, skema bersih tersedia di repositori. Terapkan dalam urutan berikut:

1. `server/v9/schema.sql` — membuat `fc_v9_users` dan `fc_v9_sessions`.
2. `backend/v9/schema.sql` — membuat `fc_v9_quota_assignments` dan `fc_v9_asset_slots`; tabel ini bergantung pada `fc_v9_users`.
3. `backend/v9/persistence-schema.sql` — membuat `fc_v9_persistence_records`; tabel ini juga bergantung pada `fc_v9_users`.

Checklist:

- [ ] Database `[DB_NAME]` dibuat pada `[DB_HOST]`.
- [ ] Pengguna `[DB_USER]` dibuat dan diberi hak hanya pada database aplikasi.
- [ ] Ketiga skema bersih diterapkan dalam urutan di atas.
- [ ] Tabel `fc_v9_users`, `fc_v9_sessions`, `fc_v9_quota_assignments`, `fc_v9_asset_slots`, dan `fc_v9_persistence_records` terlihat.
- [ ] Tidak ada migrasi data lama yang dijalankan tanpa persetujuan terpisah.

**Jika database sudah berisi data:** berhenti dan minta pemeriksaan khusus. `CREATE TABLE IF NOT EXISTS` tidak menambahkan kolom `role` atau foreign key ke tabel yang sudah ada. Migrasi `backend/v9/migrations/20261215-persistence-user-fk.sql` bersifat manual saja: preflight harus bersih dan jendela migrasi harus disetujui operator. Jangan menjalankannya otomatis saat instalasi.

## 3. Isi konfigurasi server

Kode membaca konfigurasi database dan autentikasi melalui environment variable proses PHP, bukan dari JavaScript. `server/v9/Database.php` memakai `getenv()` untuk nama variabel berikut:

```text
FC_V9_DB_DSN=mysql:host=[DB_HOST];port=3306;dbname=[DB_NAME];charset=utf8mb4
FC_V9_DB_USER=[DB_USER]
FC_V9_DB_PASSWORD=[DB_PASSWORD]
FC_SESSION_SECRET=[RANDOM_SECRET_MINIMAL_32_BYTE]
FC_APP_ORIGIN=https://64.saiba.id
```

Keterangan:

- `FC_V9_DB_DSN` harus memakai awalan DSN MySQL `mysql:`.
- `FC_V9_DB_USER` dan `FC_V9_DB_PASSWORD` harus cocok dengan pengguna database yang dibuat.
- `FC_SESSION_SECRET` harus berupa rahasia acak minimal 32 byte. Buat dan simpan melalui fasilitas rahasia milik hosting; jangan tulis nilai aslinya di GitHub, HTML, JavaScript, atau chat.
- `FC_APP_ORIGIN` harus sama persis dengan origin aplikasi ber-HTTPS, misalnya pola `https://64.saiba.id`; jangan menambahkan path, query, atau fragment.

Atur variabel tersebut di konfigurasi environment server/PHP milik `[HOSTING]`. Repositori tidak menyediakan contoh `.env.example` dan kode ini tidak memuat pembaca file `.env`; jangan menganggap membuat file `.env` saja akan mengatur environment PHP. File `.env` diabaikan oleh Git.

Checklist:

- [ ] Kelima environment variable diatur di sisi server.
- [ ] `FC_SESSION_SECRET` dibuat acak dan disimpan privat.
- [ ] `FC_APP_ORIGIN` sama dengan origin HTTPS yang benar.
- [ ] Tidak ada password, secret, atau database DSN di browser atau commit Git.

## 4. Nyalakan backend — BELUM DIIZINKAN

**Status: HOLD / OFF (`false`). Jangan nyalakan. Backend, Paid API, dan Provider wajib tetap OFF (`false`) sampai pemeriksaan hosting dilakukan langsung dan hasilnya diverifikasi.**

`server/v9/provider-config.php` pada source yang diperiksa menetapkan:

- `FRAMECRAFT_V9_BACKEND_ENABLED = false`
- `FRAMECRAFT_V9_PAID_API_ENABLED = false`
- `FRAMECRAFT_V9_PROVIDER_ENABLED = false`

Ini adalah nilai pada source repo, bukan bukti bahwa konfigurasi hosting sudah diperiksa live. Akses cPanel yang dimiliki Firman tidak membuktikan DNS, HTTPS/SSL, PHP, database, atau environment variable sudah siap. Tidak ada environment variable yang dapat menggantikan kill switch tersebut. Mengisi variabel database atau session tidak mengaktifkan backend. Jangan mengedit konstanta, jangan mengubah konfigurasi produksi, dan jangan mencoba melewati gate ini.

Walaupun pemeriksaan live kelak selesai, aktivasi tetap memerlukan keputusan eksplisit Firman dan perubahan terpisah yang ditinjau serta disetujui. Panduan dan PR dokumentasi ini tidak mengaktifkan apa pun. Saat gate OFF, respons `BACKEND_DISABLED` adalah perilaku yang diharapkan.

Checklist untuk tahap mendatang:

- [ ] Firman memverifikasi langsung DNS, HTTPS/SSL, document root, PHP 8.1+, PDO MySQL, dan dukungan environment variable PHP.
- [ ] Firman memverifikasi koneksi database dan konfigurasi environment server tanpa membagikan secret.
- [ ] Jika aktivasi kelak dipertimbangkan, Firman memberi persetujuan eksplisit dan perubahan ditangani melalui PR terpisah dengan review yang diwajibkan.
- [ ] Backend, Paid API, dan Provider tetap OFF (`false`) sampai ada verifikasi live dan persetujuan terpisah.

## 5. Tes registrasi dan login

**Jalankan hanya setelah hosting, domain, database, dan aktivasi backend disetujui.** Saat ini tes live tidak boleh dilakukan karena backend masih OFF.

Repositori menyediakan endpoint API, tetapi `index.html` yang diperiksa tidak memuat integrasi `/api/v9/login` atau layar login. Karena itu contoh di bawah menguji API melalui `curl`, bukan melalui tombol login di halaman aplikasi.

Registrasi menerima JSON dengan tepat dua field, `email` dan `password`. Password harus 12–72 byte. Registrasi membuat akun Free; role atau paket tidak boleh dikirim oleh browser.

**A. Buat akun uji**

```sh
curl -i \
  -H 'Content-Type: application/json' \
  -H 'Origin: https://64.saiba.id' \
  --data '{"email":"[EMAIL]","password":"[PASSWORD]"}' \
  'https://64.saiba.id/api/v9/register'
```

Hasil yang diharapkan setelah backend diaktifkan: HTTP `201`, `ok: true`, user uji, dan membership `free`.

**B. Login dan simpan cookie sesi**

```sh
curl -i -c cookies.txt \
  -H 'Content-Type: application/json' \
  -H 'Origin: https://64.saiba.id' \
  --data '{"email":"[EMAIL]","password":"[PASSWORD]"}' \
  'https://64.saiba.id/api/v9/login'
```

Hasil yang diharapkan: HTTP `200`, `ok: true`, data user, membership Free, `csrfToken`, dan cookie `__Host-fc_session` dengan atribut Secure, HttpOnly, SameSite=Strict, dan Path=/.

**C. Periksa sesi**

```sh
curl -i -b cookies.txt 'https://64.saiba.id/api/v9/me'
```

Hasil yang diharapkan: HTTP `200`, `ok: true`, user yang sama dan membership Free. File `cookies.txt` berisi cookie sesi; simpan privat dan hapus setelah tes.

Checklist:

- [ ] Registrasi akun uji menghasilkan HTTP 201.
- [ ] Login menghasilkan HTTP 200 dan cookie sesi aman.
- [ ] `GET /api/v9/me` menghasilkan HTTP 200 untuk sesi yang sama.
- [ ] Cookie uji dihapus setelah pengujian.
- [ ] Tes tidak menggunakan akun admin atau kredensial produksi.

## Masalah umum

| Pesan / gejala | Arti dan pemeriksaan |
| --- | --- |
| `BACKEND_DISABLED` | Kill switch di `server/v9/provider-config.php` masih OFF. Ini kondisi sekarang; jangan mencoba mengatasinya dengan mengubah file atau environment variable. |
| `BACKEND_NOT_CONFIGURED` | Environment database belum lengkap atau `FC_V9_DB_DSN` bukan DSN MySQL. |
| `BACKEND_UNAVAILABLE` | Periksa koneksi database, host/port, hak pengguna, dan ekstensi PDO MySQL pada PHP. |
| `HTTPS_REQUIRED` | API harus menerima request HTTPS; periksa sertifikat dan konfigurasi HTTPS yang diteruskan ke PHP. |
| `ORIGIN_REJECTED` | `Origin` request tidak sama persis dengan `FC_APP_ORIGIN`. Periksa domain, skema HTTPS, dan port. |
| `INVALID_CREDENTIALS` | Email/password salah atau akun tidak aktif. Password saat registrasi harus 12–72 byte. |
| `EMAIL_UNAVAILABLE` | Email sudah terdaftar; gunakan akun uji lain atau proses akun yang sudah ada. |
| Route login/register menghasilkan 404 | Periksa rewrite `api/v9/.htaccess`, mod_rewrite/AllowOverride Apache, atau aturan rewrite setara di hosting. |
| Akses langsung ke `server/v9/` ditolak | Ini disengaja. Folder tersebut berisi modul include-only dan tidak boleh menjadi endpoint publik. |

## Yang masih belum diketahui / perlu diverifikasi langsung oleh Firman

Firman sudah login sendiri ke cPanel. Hal itu hanya mengonfirmasi bahwa Firman memiliki akses ke panel; pengaturan di bawah belum dianggap diperiksa atau aktif. Saya tidak mengakses cPanel dan tidak meminta atau menangani kredensial.

1. **Detail hosting selain akses cPanel:** `[HOSTING]` — penyedia dan paket hosting, jenis web server, serta fitur hosting yang tersedia belum diverifikasi.
2. **Document root:** lokasi document root untuk `64.saiba.id` (`[DOCUMENT_ROOT]`) belum diketahui.
3. **DNS:** belum ada bukti live bahwa DNS `64.saiba.id` sudah menunjuk ke hosting yang benar.
4. **HTTPS/SSL:** belum ada bukti live bahwa sertifikat SSL untuk `64.saiba.id` aktif dan HTTPS berfungsi.
5. **Runtime hosting:** belum diverifikasi bahwa hosting mendukung PHP 8.1+, ekstensi PDO MySQL, MySQL/InnoDB, dukungan environment variable untuk proses PHP, serta aturan rewrite/deny yang diperlukan.
6. **Database:** `[DB_HOST]`, `[DB_NAME]`, dan `[DB_USER]` belum diketahui/ditetapkan. Password database dan `FC_SESSION_SECRET` harus dibuat dan disimpan langsung di hosting, bukan di dokumen.
7. **Artefak rilis:** artefak dan manifest V10 yang benar belum disahkan. File aplikasi yang terlihat masih berlabel V5 RC.6.6; jangan upload sampai paket dan manifest produksi yang benar ditetapkan.
8. **Login UI:** endpoint backend tersedia, tetapi halaman `index.html` yang diperiksa belum memiliki integrasi login. Firman perlu memutuskan apakah tes API `curl` cukup untuk tahap awal atau UI login akan menjadi pekerjaan terpisah.
## Batas pekerjaan dokumen ini

Dokumen ini hanya menjelaskan temuan repositori dan langkah bersyarat untuk persiapan. Firman sudah login sendiri ke cPanel; saya tidak mengakses cPanel dan tidak meminta atau menangani kredensial. Tidak ada file aplikasi, konfigurasi produksi, database, hosting, DNS, secret, atau backend yang diubah. Tidak ada upload, deploy, migrasi, aktivasi, registrasi/login live, atau merge yang dilakukan. Backend, Paid API, dan Provider tetap OFF (`false`).
