# Panduan instalasi Framecraft — rilis V10

**Status dokumen:** panduan langkah demi langkah untuk Firman. Dokumen ini bukan persetujuan deploy atau aktivasi dan tidak mengubah konfigurasi produksi.

**Pemeriksaan repositori (15 Desember 2026, 2026-12-15 08:55 WIB):** `develop` = `0c29b4068a039ba2a45eac37ed0336d59a145176` (merge #119).

**Laporan live dari Firman:** halaman statis `64.saiba.id` dapat dibuka. Ini laporan pemilik situs; protokol/HTTPS dan fingerprint build belum diverifikasi secara independen. Paket statis terbaru setelah merge #119/#123 belum terbukti dipasang ulang. Jangan menyimpulkan perubahan terbaru di `develop` sudah live hanya karena domain dapat dibuka.

## Ringkasan cepat

- **Situs:** halaman statis `64.saiba.id` dilaporkan dapat dibuka. HTTPS dan fingerprint build live belum diverifikasi.
- **Paket:** belum ada bukti paket terbaru setelah merge #119/#123 dipasang ulang. Manifest #114 masih baseline lama; jangan unggah ulang berdasarkan asumsi.
- **Repository:** #119, #120, #123 sudah MERGED, tetapi itu bukan bukti fitur tersebut sudah terpasang di situs.
- **OAuth:** #122 masih OPEN / DRAFT dan CI exact HEAD belum lulus penuh. Jangan buat/daftarkan OAuth client atau coba login.
- **Sekarang:** Backend, Paid API, Provider, Payment tetap OFF. Jangan migrasi database, kirim email nyata, deploy, atau melakukan pembayaran.

**Merge/deploy/aktivasi hanya dengan keputusan Firman.**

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
- [#122 Google OAuth](https://github.com/firmanbijak/Framecraftmotion/pull/122) — **OPEN / DRAFT / NOT MERGED**, exact HEAD `7c8c42c9e3427d1aa071c6b75c9dcab4eae4026f`, base `develop@0c29b406`, **16 file**, compare **19 ahead / 0 behind**, mergeable=true. Exact HEAD: **18/20 check-runs SUCCESS, 2 FAILURE, 0 IN PROGRESS**; Actions **13/14 workflow SUCCESS, 1 FAILURE, 0 IN PROGRESS**. Failure pada `V9 Google OAuth QA`: `qa/v9/google-oauth.test.php:180` melaporkan `$redirect` undefined dan assertion “one fixed generic callback response” gagal. #122 belum merged/deployed; CI belum lulus. PR body masih memuat pin lama `985f852` dan keterangan stack lama. Jessica/Beaked belum memberi review pada SHA ini; review lama tidak diwariskan. #121 tetap hanya panduan, bukan implementasi OAuth.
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
FC_EMAIL_FROM=[SENDER_EMAIL_VALID]
```

Periksa satu per satu:

1. `FC_V9_DB_DSN` memakai DSN MySQL dan nilai host/nama database yang benar.
2. `FC_V9_DB_USER` dan `FC_V9_DB_PASSWORD` cocok dengan pengguna database yang dibuat.
3. `FC_SESSION_SECRET` adalah nilai acak rahasia dengan panjang **minimal 32 byte**. Buat dan simpan langsung di fasilitas rahasia hosting.
4. `FC_APP_ORIGIN` harus persis `https://64.saiba.id` — tanpa path, query, atau fragment.
5. `FC_EMAIL_FROM` harus berupa alamat email pengirim yang valid. PHP memakai fungsi bawaan `mail()`; hosting harus memiliki mail transport yang berfungsi. Ini belum diuji live.
6. Pastikan keenam environment variable benar-benar diteruskan ke proses PHP. Repositori tidak menyediakan pembaca file `.env`; membuat file `.env` saja tidak otomatis mengatur environment PHP.
7. Pastikan koneksi database dapat diuji dari sisi server dengan aman. Jangan menampilkan atau mencatat password, DSN lengkap yang berisi rahasia, atau session secret.

Checklist konfigurasi:

- [ ] Keenam environment variable diatur pada sisi server/PHP, termasuk `FC_EMAIL_FROM`.
- [ ] Hosting/PHP `mail()` sudah dikonfigurasi dan email uji benar-benar diterima sebelum aktivasi.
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
3. Keenam environment variable sudah diatur dan dapat dibaca oleh proses PHP; koneksi database dan hak akses pengguna sudah diverifikasi secara aman.
4. Firman sudah memastikan HTTPS/SSL benar-benar aktif, PHP 8.1+, PDO MySQL, aturan route/rewrite API, dan perlindungan akses langsung ke `server/v9/`.
5. `FC_EMAIL_FROM` valid dan mail transport PHP terbukti menerima email uji; HTTP 202 saja bukan bukti akun dibuat atau email terkirim.
6. Residual keamanan #118/#120 ditutup dengan perbaikan dan review exact-HEAD, atau Firman memberi risk acceptance tertulis: limiter #118 belum punya batas agregat IP-only/global; resend #120 hanya cooldown 5 menit per akun, belum memakai limiter IP/global; urutan lock resend/verify berlawanan dan belum ada bukti MySQL concurrency resend/verify.
7. Jessica dan Beaked meninjau bukti perbaikan/risk disposition pada exact HEAD.
8. Firman memberi keputusan eksplisit untuk mempertimbangkan aktivasi backend.
9. **Hanya setelah semua langkah di atas lulus dan ada persetujuan Firman**, aktivasi backend dilakukan melalui perubahan source terpisah yang ditinjau dan disetujui. Perubahan itu hanya boleh mengubah `FRAMECRAFT_V9_BACKEND_ENABLED` menjadi `true`.
7. `FRAMECRAFT_V9_PAID_API_ENABLED` dan `FRAMECRAFT_V9_PROVIDER_ENABLED` harus tetap `false`. Paid API dan Provider tidak ikut diaktifkan.

Checklist gate backend:

- [ ] Database dan seluruh tabel terverifikasi.
- [ ] Environment variable dan koneksi database terverifikasi.
- [ ] HTTPS/SSL, versi PHP, PDO MySQL, routing API, dan perlindungan `server/v9/` terverifikasi.
- [ ] `FC_EMAIL_FROM` dan mail transport terbukti berfungsi melalui tes yang disetujui.
- [ ] Residual #118/#120 ditutup atau ada risk acceptance tertulis dari Firman, ditinjau Jessica/Beaked.
- [ ] Ada keputusan eksplisit Firman.
- [ ] Perubahan aktivasi ditinjau dan disetujui secara terpisah.
- [ ] Backend tetap OFF sampai seluruh syarat di atas terpenuhi.
- [ ] Paid API tetap OFF (`false`).
- [ ] Provider tetap OFF (`false`).

Panduan ini tidak mengubah konstanta, tidak menyalakan backend, dan tidak melakukan deploy. Saat backend masih OFF, respons API `BACKEND_DISABLED` adalah tanda bahwa gate masih menutup akses, bukan instruksi untuk melewatinya. Residual keamanan #118/#120 di atas adalah blocker tambahan; CI hijau untuk fitur lain tidak menutupnya.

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
- **#122 Google sign-in:** OPEN / DRAFT (`draft=true`), HEAD `7c8c42c9e3427d1aa071c6b75c9dcab4eae4026f`, base `develop@0c29b406`, 16 file; compare **19 ahead / 0 behind**. Exact-HEAD check-runs **18 SUCCESS / 2 FAILURE / 0 IN PROGRESS**; Actions **13 SUCCESS / 1 FAILURE / 0 IN PROGRESS**. Failure ada pada `V9 Google OAuth QA`; belum merged/deployed. Mergeable=true hanya berarti GitHub tidak melihat konflik, bukan persetujuan merge.
- **#121** yang sudah merged adalah panduan Google saja, bukan implementasi OAuth.

Semua hasil CI adalah pemeriksaan kode, bukan uji situs live. Saat backend OFF, route V9 mengembalikan `503 BACKEND_DISABLED`. Tidak ada sesi sukses, email nyata, atau redirect Google yang boleh diklaim.

Setelah ada persetujuan terpisah Firman, HTTPS valid, backend ON, dan konfigurasi server/database lolos, alur yang diimplementasikan adalah:
1. Registrasi mengembalikan HTTP `202` generik dengan status `verification_pending`; tidak memberikan sesi atau data akun.
2. Pengguna menerima token verifikasi; token berlaku 24 jam dan hanya dapat dipakai sekali. Untuk verifikasi, kirim HTTP POST ke `/api/v9/verify-email` dengan JSON `{"token":"[TOKEN]"}`. Respons berhasil adalah HTTP `200` dengan status `verified`.
3. Jika perlu, kirim ulang melalui POST `/api/v9/resend-verification` dengan JSON `{"email":"[EMAIL]"}`; respons generik HTTP `202`, dengan cooldown 5 menit.
4. Setelah email diverifikasi, pengguna dapat login. Login mengembalikan cookie sesi aman dan CSRF token; sesi dapat diperiksa melalui `GET /api/v9/me`.

Tes live belum boleh dijalankan sekarang. Setelah HTTPS, backend, email sender, dan persetujuan Firman benar-benar siap, gunakan akun uji sekali pakai:

1. Registrasi memakai `POST /api/v9/register`. Respons HTTP `202` generik **tidak membuktikan akun berhasil dibuat atau email terkirim**; pastikan email/token benar-benar diterima.
2. Verifikasi memakai `POST /api/v9/verify-email` dengan token; hasil sukses HTTP `200` dan status `verified`.
3. Resend memakai `POST /api/v9/resend-verification`; respons generik `202`, cooldown saat ini 5 menit per akun. Namun jalur resend masih punya blocker rate-limit/concurrency di atas; jangan aktifkan backend sebelum ditutup atau disetujui secara tertulis.
4. Setelah verifikasi, login dan periksa sesi melalui `GET /api/v9/me`. Jangan menganggap HTTP 202 sebagai sesi aktif.
5. Jika tes API memakai `curl`, jangan menaruh password di command line atau shell history. Hindari `curl -i` yang dapat menampilkan header `Set-Cookie`. Bila cookie jar memang diperlukan, mulai dengan `umask 077`, simpan di file privat, jangan bagikan, dan hapus setelah tes. Jangan pernah menyalin cookie/session token ke chat atau Issue.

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
7. **Environment:** keenam variabel sudah diatur dan terbaca PHP atau belum; koneksi database belum diuji.
8. **Backend di hosting:** keberadaan dan kelengkapan seluruh berkas backend/API V9 di hosting belum diverifikasi. Situs statis yang terbuka bukan bukti backend terpasang.
9. **Aktivasi dan login:** backend masih OFF; registrasi, login, `/api/v9/me`, dan Google callback belum diuji live.
10. **UI Akun:** PR #119 sudah MERGED ke develop; pemasangannya pada situs live belum dikonfirmasi. Backend tetap OFF sehingga login tidak boleh dianggap berfungsi.
11. **Google sign-in:** PR #122 OPEN / DRAFT, HEAD `7c8c42c9e3427d1aa071c6b75c9dcab4eae4026f`; 18/20 check-runs SUCCESS, 2 gagal, 0 masih berjalan. Belum merged/deployed atau diuji live. UI dan route backend pada branch #122 juga belum selaras.

Firman sudah login sendiri ke cPanel. Saya tidak mengakses cPanel dan tidak meminta atau menangani kredensial. Jangan mengirim password database, session secret, cookie, atau kredensial cPanel ke GitHub atau chat.


## 8. Login Google — persiapan saja, belum boleh dikonfigurasi

**Status exact HEAD saat diperiksa (15 Desember 2026, 08:56 WIB):** PR [#122](https://github.com/firmanbijak/Framecraftmotion/pull/122) OPEN / DRAFT / NOT MERGED; HEAD `7c8c42c9e3427d1aa071c6b75c9dcab4eae4026f`; base `develop@0c29b406`; 16 file; compare 19 ahead / 0 behind; mergeable=true. CI exact HEAD **18/20 SUCCESS, 2 FAILURE, 0 IN PROGRESS**. Workflow `V9 Google OAuth QA` gagal: `qa/v9/google-oauth.test.php:180` menghasilkan PHP Warning `Undefined variable $redirect`, lalu assertion “one fixed generic callback response” gagal. Dua check-runs gagal pada job yang sama; dua check-runs browser export kini SUCCESS. Tidak ada check-run yang masih berjalan. PR body #122 sendiri masih memuat pin lama `985f852`.

**Ada mismatch integrasi yang belum selesai:** `js/auth-ui.js` masih memanggil `/api/v9/oauth/google/status` dan `/api/v9/oauth/google/start`, sedangkan API pada branch #122 mendefinisikan `/api/v9/auth/google/status` dan `/api/v9/auth/google/start`. Jangan menganggap tombol Google sudah terhubung atau OAuth siap dipakai.

### Informasi kode kandidat #122 — bukan konfigurasi live

- Environment server saja: `FC_GOOGLE_CLIENT_ID` dan `FC_GOOGLE_CLIENT_SECRET`. Jangan masukkan Client Secret ke browser, JavaScript, build, GitHub, atau chat.
- Branch #122 menambahkan flag server `FRAMECRAFT_V9_GOOGLE_OAUTH_ENABLED = false`. Backend global juga tetap OFF. Flag ini berada di PR yang belum merged, bukan bukti konfigurasi produksi.
- Callback yang saat ini ditetapkan oleh kode kandidat: `https://64.saiba.id/api/v9/auth/google/callback`. Google mengirim callback sebagai POST `form_post`. Ini **kandidat kode yang belum lulus CI/review**, bukan instruksi untuk mendaftarkan URI sekarang.
- Login hanya untuk akun aktif yang sudah memiliki pemetaan Google subject. Tidak ada auto-create atau auto-link berdasarkan email.
- Endpoint linking kandidat: `POST /api/v9/auth/google/link/start`. Memerlukan sesi aktif, CSRF same-origin, pengguna memasukkan ulang password, lalu menyelesaikan persetujuan Google. Callback memeriksa sesi yang sama sebelum membuat pemetaan. Alur ini belum terhubung dengan UI karena mismatch route di atas.

### Yang harus dilakukan Firman nanti — jangan dilakukan sekarang

1. **Tunggu** Robert memperbaiki kegagalan CI dan menyelaraskan route UI/API pada satu exact HEAD.
2. Minta Jessica dan Beaked memeriksa SHA yang sama; jangan memakai verdict dari SHA lama.
3. Tunggu keputusan Firman untuk merge dan persetujuan terpisah untuk konfigurasi/deploy.
4. Baru setelah callback final dikonfirmasi, HTTPS valid, dan seluruh gate lulus, Firman dapat membuat OAuth Client ID tipe **Web application** di Google Cloud dan mendaftarkan redirect URI yang sudah disetujui. Jangan gunakan kandidat URI di atas sebelum dikonfirmasi ulang.
5. Simpan `FC_GOOGLE_CLIENT_ID` dan `FC_GOOGLE_CLIENT_SECRET` hanya di server environment/PHP hosting. Firman mengelola nilainya sendiri; jangan mengirim kunci atau kredensial cPanel ke tim.

### Status OFF dan checklist

Pada `develop`, `server/v9/provider-config.php` menetapkan Backend, Paid API, dan Provider `false`. Branch #122 juga menetapkan Google OAuth `false`. Jangan menyalakan salah satu flag atau menjalankan migration `server/v9/google-oauth-migration.sql`.

- [ ] CI #122 lulus pada exact HEAD final.
- [ ] Route UI/API dan callback final sudah sama dan ditinjau.
- [ ] Jessica dan Beaked memberi review pada SHA yang sama.
- [ ] HTTPS/SSL valid dan konfigurasi Google disetujui Firman.
- [ ] Keputusan merge dan deploy diberikan Firman secara terpisah.
- [ ] Backend/OAuth baru dipertimbangkan setelah semua gate di atas; Paid API dan Provider tetap OFF.

Belum ada Google Client ID/Secret yang dikonfigurasi, migration dijalankan, panggilan Google nyata, atau callback live. **Jangan membuat OAuth client, mengisi kunci, atau mencoba login sekarang.** NO NOSE tetap `REVIEW_REQUIRED`.

## Batas pekerjaan dokumen ini

Pembaruan ini docs-only pada PR #124 yang sudah ada; tidak ada PR baru, perubahan source, upload, deploy, akses cPanel, database migration, aktivasi, pembayaran, atau merge. Menurut laporan Firman, halaman statis `64.saiba.id` dapat dibuka, tetapi HTTPS dan fingerprint build live belum diverifikasi; paket terbaru setelah merge #119/#123 belum terbukti dipasang ulang. PR #123 MERGED tetapi belum dipasang ulang ke hosting; fallback suara Indonesia tidak diklaim aktif live. PR #119 MERGED ke develop tetapi pemasangannya belum dikonfirmasi; backend OFF sehingga login/registrasi tidak boleh diklaim berhasil. #114/#118/#120/#121/#123/#119 sudah merged. #122 masih OPEN / DRAFT, HEAD `7c8c42c9e3427d1aa071c6b75c9dcab4eae4026f`, 16 file, 19 ahead / 0 behind, mergeable=true, CI 18/20 SUCCESS, 2 FAILURE, 0 IN PROGRESS. Google route UI/API belum selaras dan CI callback gagal; tidak ada review Jessica/Beaked pada SHA ini. Backend, Paid API, Provider dan Payment tetap OFF; branch #122 juga menetapkan Google OAuth OFF. Tidak ada kunci atau kredensial yang diminta atau ditangani; NO NOSE tetap `REVIEW_REQUIRED`.