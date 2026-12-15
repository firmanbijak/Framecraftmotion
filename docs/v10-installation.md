# Panduan instalasi Framecraft — rilis V10

**Status dokumen:** panduan langkah demi langkah untuk Firman. Dokumen ini bukan persetujuan deploy atau aktivasi dan tidak mengubah konfigurasi produksi.

**Pemeriksaan repositori (15 Desember 2026, 2026-12-15 08:32 WIB):** `develop` = `0c29b4068a039ba2a45eac37ed0336d59a145176` (merge #119).

**Laporan live terbaru dari Firman:** `64.saiba.id` sudah berjalan/dapat dibuka. Ini adalah laporan pemilik situs; protokol yang dipakai dan fingerprint build yang sedang terpasang belum dikonfirmasi secara independen. Jangan menyimpulkan semua perubahan terbaru di `develop` sudah terpasang hanya karena domain dapat dibuka.

**Merge terkonfirmasi:**
- PR #114 — MERGED 07:51:51 WIB; merge `49c64f2` (persiapan paket statis cPanel; bukan upload/deploy).
- PR #121 — MERGED 07:52:08 WIB; merge `aa2fda5` (panduan Google saja; bukan implementasi OAuth).
- PR #118 — MERGED 07:52:25 WIB; merge / develop ancestor `9dd077d` (rate limit login/registrasi).
- PR #120 — MERGED 08:15:20 WIB; merge `363fb449` (email verification API).
- PR #123 — MERGED 08:15:56 WIB; merge `22094ea` (fallback suara browser Indonesia).
- PR #119 — MERGED 08:17:59 WIB; merge / current develop `0c29b406` (Account UI).

**Status pemasangan di situs:**
- **Suara #123:** sudah MERGED ke repositori, tetapi menurut laporan Firman belum dipasang/diunggah ulang ke hosting setelah merge. Karena itu fallback bahasa Indonesia dari #123 belum boleh diklaim aktif di situs live.
- **Login UI #119:** sudah MERGED ke develop. Pemasangannya pada situs live belum dikonfirmasi. Walaupun tombol/dialog Akun terlihat, backend tetap OFF sehingga login/registrasi tidak dapat dinyatakan berhasil; UI harus tetap fail-closed.
- **Email verification #120 dan rate limit #118:** kode sudah MERGED, tetapi backend OFF; tidak ada migrasi database atau pengiriman email nyata yang dilakukan.
- **Paket statis #114:** PR ini menyiapkan manifest berdasarkan baseline lama. Manifest tersebut bukan paket terbaru yang sudah diverifikasi untuk memuat perubahan #119 dan #123. Jangan menganggap merge #114 otomatis memasang fitur terbaru.

**Implementasi yang belum merged:**
- [#122 Google OAuth](https://github.com/firmanbijak/Framecraftmotion/pull/122) — OPEN / READY, exact HEAD `76bdfd0074f50aa019046855cad24e3abfa4c59d`, base `develop@0c29b406`, 15 file, compare 16 ahead / 0 behind. Pada pemeriksaan exact HEAD: **14/20 check-runs SUCCESS, 6 IN PROGRESS**; Actions menampilkan 13 workflow SUCCESS dan 1 IN PROGRESS. Tidak ada failure pada check-runs yang terlihat saat pemeriksaan, tetapi CI belum seluruhnya selesai. Belum merged/deployed. #121 tetap hanya panduan, bukan implementasi OAuth.
- [#124 panduan instalasi](https://github.com/firmanbijak/Framecraftmotion/pull/124) — PR docs-only yang sama; hanya `docs/v10-installation.md`. Review PR ini tidak berarti persetujuan deploy atau aktivasi.

**HTTPS dan build live:** laporan terbaru hanya memastikan domain dapat dibuka; tidak menetapkan bahwa HTTPS/SSL valid atau bahwa artefak repo terbaru sudah terpasang. Firman perlu memeriksa HTTPS/sertifikat langsung di browser sebelum mencoba autentikasi. Pemeriksaan jaringan Scans sebelumnya gagal pada resolver lingkungan pemeriksaan termasuk domain kontrol; kegagalan itu bukan bukti situs down dan tidak menggantikan laporan live terbaru Firman.

**Fingerprint repositori (bukan bukti build live):**
- `develop@0c29b406` `dist/index.html`: judul `Framecraft`, 1.084.138 byte, blob SHA `2f35fb6652fc7c0f189828c6f8910ac0513e0118`; berisi Account UI #119.
- `v8/voice-provider-status.js`: blob SHA `8b2d067cd7beab8058d6b1a752eb3130b854b9b0`, berisi fallback #123.
- README/manifest #114 masih dipatok ke baseline lama `develop@5e3d0b8`; jangan menganggap manifest itu memuat artefak #119/#123 terbaru.
- `deploy/cpanel/public_html/.htaccess` masih membiarkan redirect HTTP→HTTPS dikomentari sampai sertifikat AutoSSL valid diverifikasi langsung.

**Status gate:** `server/v9/provider-config.php` menetapkan Backend, Paid API, dan Provider semuanya `false`. Tidak ada migrasi, email nyata, aktivasi, deploy, atau pembayaran. NO NOSE tetap `REVIEW_REQUIRED`.

> **Penting:** domain yang dapat dibuka bukan bukti bahwa file terbaru telah dipasang, HTTPS valid, API/backend aktif, atau login/suara sudah berfungsi. Jangan upload berdasarkan asumsi; pemasangan ulang artefak terbaru memerlukan paket yang sesuai dan keputusan terpisah Firman.

## 0. Yang sudah diketahui dan yang perlu dicek

**Sudah diketahui:**

- Domain aplikasi: `64.saiba.id`.
- Situs statis sudah diunggah dan dapat dibuka — berdasarkan laporan Firman.
- Firman sudah login sendiri ke cPanel. Panduan ini tidak meminta atau menangani kredensial dan tidak mengakses cPanel.

**Belum diverifikasi; Firman periksa sendiri melalui cPanel atau alat hosting terkait:**

- Detail penyedia/paket hosting, jenis web server, dan fitur hosting selain fakta bahwa akses cPanel tersedia.
- Document root untuk `64.saiba.id`.
- Record DNS dan target hosting yang dituju. Domain dapat dibuka menurut laporan terbaru Firman, tetapi record/target DNS belum diperiksa secara terpisah.
- Apakah HTTPS/SSL benar-benar aktif dan valid.
- Dukungan PHP 8.1+, ekstensi PDO MySQL, MySQL/InnoDB, environment variable untuk proses PHP, dan aturan rewrite/deny.
- Database, nama pengguna, serta konfigurasi server. Nilai `[DB_HOST]`, `[DB_NAME]`, dan `[DB_USER]` belum diketahui.
- Apakah seluruh berkas backend V9 yang diperlukan sudah terpasang di hosting. Jangan simpulkan dari halaman statis yang terbuka.

## 1. Upload situs


**Status: SELESAI untuk situs statis saja.** Firman melaporkan situs statis sudah diunggah dan dapat dibuka di `64.saiba.id`. Tidak perlu mengulang upload situs statis hanya untuk mengikuti panduan ini.

**Paket statis cPanel — PR #114 MERGED 07:51:51 WIB** (merge commit `49c64f2`). Merge hanya memasukkan manifest dan QA; tidak mengunggah atau men-deploy apa pun. Manifest paket statis yang disiapkan PR #114 terdiri dari empat berkas:
- `dist/index.html` → `<DOCROOT>/index.html`
- `v8/voice-provider.js` → `<DOCROOT>/v8/voice-provider.js`
- `v8/voice-provider-status.js` → `<DOCROOT>/v8/voice-provider-status.js`
- `deploy/cpanel/public_html/.htaccess` → `<DOCROOT>/.htaccess`

Jangan unggah `config.env.example`, PHP/backend, folder API/server, database, secret, atau berkas QA sebagai bagian paket statis. Document root dan protokol HTTPS tetap harus diperiksa Firman sendiri. Laporan bahwa situs sudah terbuka tidak membuktikan bahwa manifest PR #114 inilah yang sedang live.

Checklist:

- [x] Situs statis sudah diunggah dan dapat dibuka — berdasarkan laporan Firman.
- [ ] Firman memastikan document root yang digunakan untuk `64.saiba.id`.
- [ ] Firman memastikan record DNS mengarah ke hosting yang dimaksud.
- [ ] Firman memeriksa dan menguji HTTPS/SSL secara langsung. Laporan terbaru menyatakan domain dapat dibuka, tetapi belum memastikan protokol atau validitas sertifikat.
- [ ] Paket backend/API dan manifest berkas produksi V10 dipastikan benar sebelum ada upload backend tambahan.

Catatan struktur repositori:

- Pada `develop@0c29b406`, `index.html` berjudul `Framecraft` (blob SHA `2dc6d5c97d7e4f4d9d790659d0989fe7eedf2f95`); ini file sumber, bukan otomatis paket upload.
- `dist/index.html` di develop terbaru berjudul `Framecraft`, 1.084.138 byte, blob SHA `2f35fb6652fc7c0f189828c6f8910ac0513e0118`; isinya mencakup UI Akun #119 dan memakai referensi relatif ke aset. Ini fingerprint repo, bukan identitas build live.
- Manifest #114 masih mematok dist lama SHA `ba01fd4ad86663df256fa62a564569c8a7f5f776`; file voice status di manifest baseline juga berbeda dari develop sesudah #123. Jangan menganggap manifest empat file #114 sudah membawa UI Akun/fallback Indonesia terbaru.
- Laporan terbaru Firman menyatakan domain dapat dibuka, tetapi isi/fingerprint build live belum dicocokkan dengan artefak develop.
- API autentikasi berada di `api/v9/index.php`; modul server-only berada di `server/v9/`; skema database berada di `server/v9/` dan `backend/v9/`.
- `server/v9/.htaccess` menolak akses HTTP langsung. Jika hosting bukan Apache, aturan deny yang setara harus disiapkan.
- `setup-native.py --qa-only` menghasilkan ZIP internal QA dengan `distribution_approved=false`. Jangan upload atau distribusikan ZIP QA tersebut.

## 2. Buat database

Lakukan langkah ini setelah Firman memastikan hosting menyediakan MySQL dan PDO MySQL. Gunakan database khusus aplikasi dan pengguna database khusus dengan hak minimum; jangan gunakan akun root database untuk aplikasi.

1. Buat database baru untuk Framecraft. Catat nama database dan host database secara privat.
2. Buat pengguna database khusus. Beri hak yang diperlukan hanya pada database Framecraft.
3. Jika database masih kosong, jalankan tiga file skema berikut **dalam urutan ini**:
   - `server/v9/schema.sql`
   - `backend/v9/schema.sql`
   - `backend/v9/persistence-schema.sql`
4. Periksa bahwa tabel berikut sudah ada:
   - `fc_v9_users`
   - `fc_v9_sessions`
   - `fc_v9_quota_assignments`
   - `fc_v9_asset_slots`
   - `fc_v9_persistence_records`
   - `fc_v9_auth_rate_limits` (ditambahkan oleh PR #118 yang sudah merged)
   - `fc_v9_email_verifications` (ditambahkan oleh PR #120 yang sudah merged)
5. Pastikan pengguna database aplikasi dapat mengakses database tersebut. Jangan menaruh password database di GitHub, HTML, JavaScript, atau chat.

Checklist database:

- [ ] Database dibuat; nilai `[DB_HOST]` dan `[DB_NAME]` dicatat secara privat.
- [ ] Pengguna dibuat; nilai `[DB_USER]` dicatat secara privat.
- [ ] Hak pengguna dibatasi ke database aplikasi.
- [ ] Ketiga skema dijalankan sesuai urutan di atas.
- [ ] Semua tabel yang tercantum terlihat.
- [ ] Akses pengguna database diperiksa tanpa membagikan password.
- [ ] Tidak ada migrasi data lama yang dijalankan.

**Jika database sudah berisi data:** berhenti. Jangan menjalankan skema atau migrasi secara otomatis. Minta pemeriksaan khusus terlebih dahulu. Migrasi `backend/v9/migrations/20261215-persistence-user-fk.sql` hanya boleh dipertimbangkan setelah preflight bersih dan persetujuan operator.

### Rate limit login/registrasi — PR #118 (MERGED)

PR #118 sudah MERGED 07:52:25 WIB ke develop (merge commit `9dd077d`). Skema `server/v9/schema.sql` kini memuat tabel `fc_v9_auth_rate_limits`; migrasi manual `server/v9/auth-rate-limits-migration.sql` tersedia untuk database lama.

- Login: maksimal 5 percobaan gagal per 15 menit; registrasi: maksimal 5 percobaan per 60 menit.
- Bucket memakai HMAC dari IP dan email yang dinormalisasi; IP diambil hanya dari `REMOTE_ADDR`, bukan `X-Forwarded-For`.
- Batas menghasilkan HTTP 429 `RATE_LIMITED`; jika tabel/driver/IP/storage tidak siap, sistem fail-closed dengan HTTP 503.
- Database baru memakai versi skema yang sudah memuat tabel tersebut. Database lama jangan diulang skema; migrasi manual hanya setelah backup, preflight, rencana terpisah, dan persetujuan Firman.
- **Tidak ada migrasi yang dijalankan dalam pekerjaan ini.** Backend tetap OFF; merge kode tidak mengaktifkan API.

### Verifikasi email — PR #120 (MERGED)

Untuk database baru, `server/v9/schema.sql` sudah memuat status akun `pending_verification` dan tabel `fc_v9_email_verifications`. Untuk database lama, tersedia migrasi manual `server/v9/email-verification-migration.sql`; jalankan hanya setelah backup, preflight, dan persetujuan Firman. Registrasi baru tidak aktif dan tidak mendapat sesi sampai token satu-kali diverifikasi; token berlaku 24 jam. **Jangan jalankan migrasi sekarang** dan jangan mengaktifkan email/backend dalam tahap panduan ini.

## 3. Isi konfigurasi/environment server

Lakukan ini **setelah database dan pengguna database siap**. Kode PHP membaca environment variable melalui `getenv()`. Atur nilainya pada fasilitas environment server/PHP yang disediakan hosting.

Gunakan nama dan pola nilai berikut. Ganti placeholder dengan nilai milik hosting; jangan masukkan rahasia asli ke dokumen atau GitHub.

```text
FC_V9_DB_DSN=mysql:host=[DB_HOST];port=3306;dbname=[DB_NAME];charset=utf8mb4
FC_V9_DB_USER=[DB_USER]
FC_V9_DB_PASSWORD=[DB_PASSWORD]
FC_SESSION_SECRET=[RANDOM_SECRET_MINIMAL_32_BYTE]
FC_APP_ORIGIN=https://64.saiba.id
```

Periksa satu per satu:

1. `FC_V9_DB_DSN` memakai DSN MySQL dan nilai host/nama database yang benar.
2. `FC_V9_DB_USER` dan `FC_V9_DB_PASSWORD` cocok dengan pengguna database yang dibuat.
3. `FC_SESSION_SECRET` adalah nilai acak rahasia dengan panjang **minimal 32 byte**. Buat dan simpan langsung di fasilitas rahasia hosting.
4. `FC_APP_ORIGIN` harus persis `https://64.saiba.id` — tanpa path, query, atau fragment.
5. Pastikan environment variable benar-benar diteruskan ke proses PHP. Repositori tidak menyediakan pembaca file `.env`; membuat file `.env` saja tidak otomatis mengatur environment PHP.
6. Pastikan koneksi database dapat diuji dari sisi server dengan aman. Jangan menampilkan atau mencatat password, DSN lengkap yang berisi rahasia, atau session secret.

Checklist konfigurasi:

- [ ] Kelima environment variable diatur pada sisi server/PHP.
- [ ] Nilai database cocok dengan database dan pengguna yang sudah dibuat.
- [ ] Session secret acak, minimal 32 byte, dan hanya disimpan privat.
- [ ] `FC_APP_ORIGIN=https://64.saiba.id`.
- [ ] PHP dapat membaca environment variable tersebut.
- [ ] Koneksi database dan hak akses pengguna sudah diperiksa secara aman.
- [ ] Tidak ada secret yang dikirim ke browser atau disimpan di GitHub.

Jika hosting tidak menyediakan cara yang aman untuk mengatur environment variable bagi proses PHP, **berhenti dulu** dan minta petunjuk penyedia hosting. Jangan menggantinya dengan menaruh secret di JavaScript atau membuat file `.env` dengan asumsi file itu otomatis dibaca.

## 4. Nyalakan backend — hanya setelah semua pemeriksaan lulus

**Status sekarang: OFF. Jangan aktifkan sekarang.** Backend, Paid API, dan Provider tetap `false`.

Source `server/v9/provider-config.php` saat ini menetapkan:

- `FRAMECRAFT_V9_BACKEND_ENABLED = false`
- `FRAMECRAFT_V9_PAID_API_ENABLED = false`
- `FRAMECRAFT_V9_PROVIDER_ENABLED = false`

Flag backend adalah konstanta di source PHP, bukan environment variable yang dapat dinyalakan dengan mengisi konfigurasi database di cPanel.

**Urutan wajib sebelum backend boleh ON:**

1. Situs statis tetap dapat dibuka di `64.saiba.id`.
2. Database dan pengguna database sudah dibuat; tiga skema dijalankan dengan urutan yang benar; semua tabel wajib terlihat.
3. Kelima environment variable sudah diatur dan dapat dibaca oleh proses PHP; koneksi database dan hak akses pengguna sudah diverifikasi secara aman.
4. Firman sudah memastikan HTTPS/SSL benar-benar aktif, PHP 8.1+, PDO MySQL, aturan route/rewrite API, dan perlindungan akses langsung ke `server/v9/`.
5. Firman memberi keputusan eksplisit untuk mempertimbangkan aktivasi backend.
6. **Hanya setelah semua langkah di atas lulus dan ada persetujuan Firman**, aktivasi backend dilakukan melalui perubahan source terpisah yang ditinjau dan disetujui. Perubahan itu hanya boleh mengubah `FRAMECRAFT_V9_BACKEND_ENABLED` menjadi `true`.
7. `FRAMECRAFT_V9_PAID_API_ENABLED` dan `FRAMECRAFT_V9_PROVIDER_ENABLED` harus tetap `false`. Paid API dan Provider tidak ikut diaktifkan.

Checklist gate backend:

- [ ] Database dan seluruh tabel terverifikasi.
- [ ] Environment variable dan koneksi database terverifikasi.
- [ ] HTTPS/SSL, versi PHP, PDO MySQL, routing API, dan perlindungan `server/v9/` terverifikasi.
- [ ] Ada keputusan eksplisit Firman.
- [ ] Perubahan aktivasi ditinjau dan disetujui secara terpisah.
- [ ] Backend tetap OFF sampai seluruh syarat di atas terpenuhi.
- [ ] Paid API tetap OFF (`false`).
- [ ] Provider tetap OFF (`false`).

Panduan ini tidak mengubah konstanta, tidak menyalakan backend, dan tidak melakukan deploy. Saat backend masih OFF, respons API `BACKEND_DISABLED` adalah tanda bahwa gate masih menutup akses, bukan instruksi untuk melewatinya.

## 5. Preview suara dan status provider

**PR #117 — MERGED 06:26:23 WIB** (merge `71efea1`): preview menggunakan `window.speechSynthesis` dan `SpeechSynthesisUtterance` setelah klik pengguna.

**PR #123 — MERGED 08:15:56 WIB** (merge `22094ea`, sudah ada di develop): fallback bahasa Indonesia memilih voice lokal `id-ID` terlebih dahulu, lalu voice `id-ID` lain, lalu voice Indonesia lain. Jika tidak tersedia, browser menentukan voice default dengan bahasa yang diminta `id-ID`. Voice non-lokal/default mungkin memakai layanan jaringan yang dikelola browser. Ini bukan panggilan Framecraft Provider, bukan Paid API, dan tidak memakai kunci provider Framecraft.

**Status pemasangan live:** menurut laporan terbaru Firman, perubahan #123 belum dipasang/diunggah ulang ke hosting setelah merge. Karena itu, meskipun `64.saiba.id` sudah dapat dibuka, jangan mengklaim fallback Indonesia #123 sudah tersedia di situs live atau bahwa audio sudah terdengar. File repo terbaru `v8/voice-provider-status.js` adalah fingerprint repositori, bukan bukti file tersebut sudah terpasang di hosting.

Status provider `Suara: unavailable/not connected` atau `disabled/not_connected` berbeda dari preview browser-native. Preview browser menggunakan Web Speech API; Provider Framecraft tetap hard-disabled. Tes mock/CI juga bukan bukti audio akustik nyata. NO NOSE tetap `REVIEW_REQUIRED`.

Jika preview tidak bersuara setelah artefak #123 benar-benar dipasang dan disetujui:
1. Browser mendukung `speechSynthesis` dan `SpeechSynthesisUtterance`.
2. Daftar voice browser sudah termuat; tunggu `voiceschanged` bila daftar awal kosong.
3. Bahasa narasi dan voice yang dipilih sesuai. Voice non-lokal/default mungkin memakai layanan jaringan browser.
4. Volume tab, volume perangkat, dan output audio.
5. Preview dimulai melalui klik/tap pengguna; jangan mengandalkan autoplay.

Provider Framecraft tetap hard-disabled: `v8/voice-provider.js` mengembalikan status `disabled / not_connected` dan `audio: null`. Backend, Paid API, dan Provider tetap `false`. Jangan mengaktifkan provider berbayar sebagai jalan pintas.

## 6. Tes registrasi, login, dan sesi

Tes live **belum boleh dijalankan**. Backend tetap OFF. Domain dilaporkan dapat dibuka, tetapi HTTPS/SSL harus diperiksa langsung sebelum autentikasi; jangan mencoba login, registrasi, mengirim email nyata, atau membuat sesi.

Status implementasi GitHub:
- **#120 Email verification API:** MERGED 08:15:20 WIB (merge `363fb449`). Registrasi baru masuk status `pending_verification`; token sekali pakai berlaku 24 jam, hanya hash token yang disimpan, dan resend memiliki cooldown 5 menit. Email memakai PHP native `mail()` hanya di balik backend gate ON dan konfigurasi server `FC_EMAIL_FROM`; QA memakai fake sender. Tidak ada email nyata yang dikirim dalam pekerjaan ini.
- **#119 Account UI:** MERGED 08:17:59 WIB (merge/develop `0c29b406`). Source tombol/dialog Akun sudah ada di develop; pemasangannya pada situs live belum dikonfirmasi. UI mewajibkan HTTPS dan status API yang valid; backend OFF berarti form tidak aktif/fail-closed.
- **#122 Google sign-in:** OPEN / READY (`draft=false`), HEAD `76bdfd0074f50aa019046855cad24e3abfa4c59d`, base `develop@0c29b406`, 15 file; compare 16 ahead / 0 behind. Exact-HEAD check-runs **14/20 SUCCESS, 6 IN PROGRESS**; 13/14 Actions workflows SUCCESS dan 1 IN PROGRESS. Tidak ada failure pada check-runs yang terlihat; CI belum seluruhnya selesai. GitHub `mergeable=true / clean`; belum merged/deployed.
- **#121** yang sudah merged adalah panduan Google saja, bukan implementasi OAuth.

Semua hasil CI adalah pemeriksaan kode, bukan uji situs live. Saat backend OFF, route V9 mengembalikan `503 BACKEND_DISABLED`. Tidak ada sesi sukses, email nyata, atau redirect Google yang boleh diklaim.

Setelah ada persetujuan terpisah Firman, HTTPS valid, backend ON, dan konfigurasi server/database lolos, alur yang diimplementasikan adalah:
1. Registrasi mengembalikan HTTP `202` generik dengan status `verification_pending`; tidak memberikan sesi atau data akun.
2. Pengguna menerima token verifikasi; token berlaku 24 jam dan hanya dapat dipakai sekali. Untuk verifikasi, kirim HTTP POST ke `/api/v9/verify-email` dengan JSON `{"token":"[TOKEN]"}`. Respons berhasil adalah HTTP `200` dengan status `verified`.
3. Jika perlu, kirim ulang melalui POST `/api/v9/resend-verification` dengan JSON `{"email":"[EMAIL]"}`; respons generik HTTP `202`, dengan cooldown 5 menit.
4. Setelah email diverifikasi, pengguna dapat login. Login mengembalikan cookie sesi aman dan CSRF token; sesi dapat diperiksa melalui `GET /api/v9/me`.

Perintah API di bawah hanya contoh untuk tahap setelah semua gate di atas disetujui dan terpenuhi. Jalankan hanya dengan akun uji; jangan menjalankannya sekarang.

Gunakan akun uji. Registrasi menerima tepat dua field JSON: `email` dan `password`. Password harus 12–72 byte.

**A. Registrasi — setelah backend dan email sender disetujui/aktif**

```sh
curl -i -H 'Content-Type: application/json' -H 'Origin: https://64.saiba.id' --data '{"email":"[EMAIL]","password":"[PASSWORD]"}' 'https://64.saiba.id/api/v9/register'
```

Berhasil jika respons HTTP `202` dan JSON generik berisi `"status": "verification_pending"`. Respons ini tidak membuktikan email terkirim; jangan menganggap akun aktif atau memiliki sesi.

**B. Verifikasi email — hanya dengan token yang diterima**

```sh
curl -i -X POST -H 'Content-Type: application/json' -H 'Origin: https://64.saiba.id' --data '{"token":"[TOKEN]"}' 'https://64.saiba.id/api/v9/verify-email'
```

Berhasil jika respons HTTP `200` dan `"status": "verified"`. Token kedaluwarsa/tidak valid atau yang sudah dipakai harus ditolak.

**C. Login dan simpan cookie sesi — setelah verifikasi email berhasil**

```sh
curl -i -c cookies.txt -H 'Content-Type: application/json' -H 'Origin: https://64.saiba.id' --data '{"email":"[EMAIL]","password":"[PASSWORD]"}' 'https://64.saiba.id/api/v9/login'
```

Berhasil jika respons HTTP `200`, JSON berisi `"ok": true`, user, membership, `csrfToken`, dan cookie `__Host-fc_session`. Cookie harus memiliki atribut Secure, HttpOnly, SameSite=Strict, dan Path=/.

**D. Periksa sesi login**

```sh
curl -i -b cookies.txt 'https://64.saiba.id/api/v9/me'
```

Berhasil jika respons HTTP `200` dan JSON berisi `"ok": true`, user yang sama, serta membership. Jika cookie tidak ada atau sesi kedaluwarsa, hasil yang diharapkan adalah `UNAUTHENTICATED`.

**E. Uji dialog Akun (hanya setelah syarat merge/deploy/HTTPS/backend ON di atas terpenuhi)**

1. Buka tombol **Akun** pada halaman yang benar-benar memakai artefak hasil merge #119.
2. Pilih **Daftar**, isi email uji dan kata sandi, lalu kirim. UI tidak boleh menganggap akun aktif hanya dari HTTP 202; pengguna masih perlu verifikasi email.
3. Verifikasi email, lalu pilih **Masuk**. Pastikan sesi hanya ditampilkan aktif setelah respons API valid; uji **Keluar** dan pastikan sesi dicabut.
4. Google sign-in belum boleh diuji: PR #122 belum merged; tunggu CI final, review, keputusan merge Firman, konfigurasi server, dan deploy terpisah.
5. Jika backend OFF/tidak tersedia, HTTPS belum aktif, atau status tidak dapat diverifikasi, status harus tetap nonaktif/gagal-tertutup. Jangan membuat akun uji live sekarang.

Checklist tes API dan UI:

- [ ] Registrasi menghasilkan HTTP 202 generik `verification_pending` tanpa sesi.
- [ ] Email uji diterima dan token verifikasi valid; token tidak dapat dipakai dua kali.
- [ ] Verifikasi token menghasilkan HTTP 200 `verified`.
- [ ] Login setelah verifikasi menghasilkan HTTP 200 dan cookie sesi aman.
- [ ] `GET /api/v9/me` menghasilkan HTTP 200 untuk sesi yang sama.
- [ ] Dialog Akun #119 diuji hanya setelah merge/deploy yang disetujui, HTTPS valid, dan backend ON dengan izin Firman.
- [ ] Google sign-in #122 diuji hanya setelah CI/review selesai, PR di-merge oleh Firman, deploy disetujui, HTTPS valid, dan backend/OAuth dikonfigurasi oleh Firman.
- [ ] Dialog tidak menunjukkan sesi/akun aktif dan Google tidak memulai redirect saat backend OFF atau status belum terverifikasi.
- [ ] Cookie uji dihapus setelah tes.
- [ ] Tidak menggunakan akun admin atau kredensial produksi.

**Tanda gagal yang perlu dikenali:**

| Respons / kode | Arti dan tindakan |
| --- | --- |
| HTTP 503 `BACKEND_DISABLED` | Backend masih OFF atau konfigurasi wajib belum siap. Saat ini ini memang kondisi yang diharapkan; jangan mencoba melewati gate. |
| HTTP 503 `BACKEND_NOT_CONFIGURED` | DSN bukan MySQL atau `FC_V9_DB_DSN`, `FC_V9_DB_USER`, atau `FC_V9_DB_PASSWORD` belum terbaca/diisi benar. |
| HTTP 503 `BACKEND_UNAVAILABLE` | Koneksi database atau layanan server gagal. Periksa host, port, hak pengguna, PDO MySQL, dan log server tanpa membocorkan secret. |
| HTTP 503 `HTTPS_REQUIRED` | PHP tidak mendeteksi request sebagai HTTPS. Periksa SSL dan konfigurasi reverse proxy/hosting. |
| HTTP 403 `ORIGIN_REJECTED` | Header Origin tidak sama persis dengan `FC_APP_ORIGIN`. |
| HTTP 400 `INVALID_INPUT` | Email/password tidak valid atau field JSON tidak tepat. Password registrasi harus 12–72 byte. |
| HTTP 400 `VERIFICATION_INVALID` | Token verifikasi tidak valid, kedaluwarsa, atau sudah dipakai. |
| HTTP 429 `RATE_LIMITED` | Batas percobaan login/registrasi tercapai; tunggu jendela batas berakhir. |
| HTTP 401 `INVALID_CREDENTIALS` | Email/password login salah, atau akun belum aktif/terverifikasi. |
| HTTP 401 `UNAUTHENTICATED` | Cookie sesi tidak ada, tidak valid, atau sudah kedaluwarsa. |
| HTTP 503 `SESSION_COOKIE_UNAVAILABLE` | Server gagal memasang cookie sesi; periksa dukungan cookie HTTPS pada hosting. |
| HTTP 404 / `NOT_FOUND` | Route API tidak ditemukan. Periksa aturan rewrite untuk `api/v9/` dan lokasi berkas API.

## 7. Yang masih belum diketahui / perlu diverifikasi Firman

1. **Hosting:** penyedia, paket, jenis web server, dan fitur selain akses cPanel.
2. **Document root:** lokasi folder web untuk `64.saiba.id`.
3. **DNS:** record dan target yang dipakai. Domain dapat dibuka menurut laporan Firman, tetapi record/target DNS belum diperiksa terpisah.
4. **HTTPS/SSL:** sertifikat dan HTTPS benar-benar aktif dan valid atau belum; laporan bahwa domain dapat dibuka tidak menetapkan status TLS.
5. **Runtime:** PHP 8.1+, PDO MySQL, MySQL/InnoDB, environment variable PHP, rewrite API, dan aturan deny untuk `server/v9/`.
6. **Database:** `[DB_HOST]`, `[DB_NAME]`, `[DB_USER]`, database/tabel, dan hak akses pengguna belum diverifikasi.
7. **Environment:** kelima variabel sudah diatur dan terbaca PHP atau belum; koneksi database belum diuji.
8. **Backend di hosting:** keberadaan dan kelengkapan seluruh berkas backend/API V9 di hosting belum diverifikasi. Situs statis yang terbuka bukan bukti backend terpasang.
9. **Aktivasi dan login:** backend masih OFF; registrasi, login, `/api/v9/me`, dan Google callback belum diuji live.
10. **UI Akun:** PR #119 sudah MERGED ke develop; pemasangannya pada situs live belum dikonfirmasi. Backend tetap OFF sehingga login tidak boleh dianggap berfungsi.
11. **Google sign-in:** PR #122 OPEN / READY, HEAD `76bdfd0074f50aa019046855cad24e3abfa4c59d`; 14/20 check-runs SUCCESS dan 6 masih berjalan pada pemeriksaan terakhir. Belum merged/deployed atau diuji live.

Firman sudah login sendiri ke cPanel. Saya tidak mengakses cPanel dan tidak meminta atau menangani kredensial. Jangan mengirim password database, session secret, cookie, atau kredensial cPanel ke GitHub atau chat.


## 8. Login Google — Firman membuat kunci sendiri

**Status saat diperiksa (15 Desember 2026, ${wib} WIB):** PR #121 panduan Google sudah MERGED 07:52:08 WIB (merge `aa2fda5`), tetapi isinya dokumentasi saja. Implementasi OAuth berada di PR #122 yang OPEN / READY (`draft=false`), exact HEAD `76bdfd0074f50aa019046855cad24e3abfa4c59d`, base `develop@0c29b406`, 15 file, compare 16 ahead / 0 behind. Exact-HEAD check-runs **14/20 SUCCESS, 6 IN PROGRESS**; Actions menampilkan 13 workflow SUCCESS dan 1 IN PROGRESS. Tidak ada failure pada check-runs yang terlihat, tetapi CI belum seluruhnya selesai. GitHub `mergeable=true / clean`; belum merged/deployed. Ini status CI pada kode PR, bukan bukti Google login tersedia atau sudah diuji live.

PR #122 memakai alur OAuth **server-side**. Nilai konfigurasi yang benar-benar dibaca kode:
- `FC_GOOGLE_CLIENT_ID`
- `FC_GOOGLE_CLIENT_SECRET`

Callback yang dipatok kode:
- Redirect URI: `https://64.saiba.id/api/v9/oauth/google/callback`
- Setelah berhasil: kembali ke `https://64.saiba.id/`
- Scope yang diminta kode: `openid email`

### Langkah Google Cloud (dilakukan Firman sendiri, setelah ada keputusan untuk menyiapkan OAuth)

1. Buka Google Cloud Console dan pilih atau buat project Framecraft.
2. Atur OAuth consent screen / Google Auth Platform: nama aplikasi **Framecraft**, support email yang Firman kendalikan, dan scope minimum `openid` serta `email`. Jika status masih Testing, tambahkan akun Firman sebagai Test user.
3. Buat OAuth Client ID dengan tipe **Web application**.
4. Tambahkan Authorized redirect URI persis:
   `https://64.saiba.id/api/v9/oauth/google/callback`
5. Jangan menebak atau mengganti callback. Kode saat ini menolak origin/callback yang tidak sama persis.

### Simpan konfigurasi dengan aman

- Nama environment variable sudah ditetapkan di kode: `FC_GOOGLE_CLIENT_ID` dan `FC_GOOGLE_CLIENT_SECRET`.
- Keduanya dikonfigurasi pada **server environment/PHP hosting**, bukan di HTML, JavaScript, localStorage, sessionStorage, build artifact, atau GitHub.
- **Client Secret tidak pernah dikirim ke browser.** Client ID adalah identifier publik yang dipakai pada redirect ke Google; jangan menanamkannya sebagai konfigurasi JS sendiri.
- Firman mengelola nilai sendiri di sisi hosting saat tahap aktivasi yang disetujui. Jangan kirim Client ID/Secret, password, atau kredensial cPanel ke chat atau Issue. Panduan ini tidak meminta Firman membagikan kunci kepada tim.

### Mengapa belum bisa dipakai sekarang

`server/v9/provider-config.php` menetapkan:
- `FRAMECRAFT_V9_BACKEND_ENABLED = false`
- `FRAMECRAFT_V9_PAID_API_ENABLED = false`
- `FRAMECRAFT_V9_PROVIDER_ENABLED = false`

`api/v9/index.php` memeriksa gate backend sebelum memproses route; saat OFF, Google status/start/callback juga berhenti dengan `503 BACKEND_DISABLED` sebelum state OAuth dibuat, panggilan Google, akses database, atau penerbitan sesi. Jadi jangan nyalakan backend atau mencoba callback sekarang.

Belum ada bukti bahwa Google Client ID/Secret sudah dikonfigurasi di hosting, migration `server/v9/google-oauth-migration.sql` dijalankan, atau callback nyata berhasil. Jangan jalankan migrasi dan jangan deploy dari panduan ini.

Catatan perilaku pada implementasi PR #122 saat ini: hanya akun Framecraft aktif yang sudah ditautkan secara eksplisit sebelumnya dan memiliki email Google terverifikasi yang cocok yang dapat memperoleh sesi. Tidak ada pembuatan akun otomatis atau auto-link berdasarkan email yang sama. Akun pending/disabled gagal tertutup; linking/provisioning eksplisit memerlukan alur dan persetujuan terpisah.

### Checklist singkat

- [ ] HTTPS/SSL `https://64.saiba.id` diverifikasi valid sebelum OAuth diuji.
- [ ] Google Cloud Web application client disiapkan dengan callback URI yang persis.
- [ ] Environment variable disimpan di server saja; Client Secret tidak pernah masuk browser/chat/GitHub.
- [ ] PR #122 menyelesaikan CI dan review pada exact HEAD final, mendapat keputusan merge Firman, lalu artefak disetujui untuk deploy.
- [ ] Backend diaktifkan hanya melalui keputusan terpisah Firman; Paid API dan Provider tetap OFF.
- [ ] Uji callback nyata baru dilakukan setelah seluruh syarat di atas terpenuhi.

## Batas pekerjaan dokumen ini

Pembaruan ini docs-only pada PR #124 yang sudah ada; tidak ada PR baru, perubahan source, upload, deploy, akses cPanel, database migration, aktivasi, pembayaran, atau merge. Domain `64.saiba.id` dilaporkan Firman sudah berjalan/dapat dibuka, tetapi protokol dan fingerprint build live belum dikonfirmasi secara independen. PR #123 sudah MERGED tetapi belum dipasang ulang ke hosting setelah merge; fallback suara Indonesia tidak diklaim aktif live. PR #119 sudah MERGED ke develop; pemasangannya di situs belum dikonfirmasi dan backend tetap OFF, sehingga login/registrasi tidak boleh diklaim berhasil. #114/#118/#120/#121/#123/#119 sudah merged; #122 masih OPEN / READY, HEAD `76bdfd0074f50aa019046855cad24e3abfa4c59d`, 15 file, 14/20 check-runs SUCCESS dan 6 IN PROGRESS pada pemeriksaan terakhir. Backend, Paid API, dan Provider tetap OFF (`false`). Tidak ada kunci atau kredensial yang diminta atau ditangani; NO NOSE tetap `REVIEW_REQUIRED`.