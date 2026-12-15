# Panduan instalasi Framecraft — rilis V10

**Status dokumen:** panduan langkah demi langkah untuk Firman. Dokumen ini bukan persetujuan deploy atau aktivasi dan tidak mengubah konfigurasi produksi.

**Snapshot historis sebelum merge #125 (bukan status terkini):** PR #125 saat itu OPEN/DRAFT, HEAD `1446b5c36d28409f611d194dec1542df74d56965`, satu file `docs/v10-installation.md`, exact-HEAD CI **1/1 SUCCESS**. PR #125 kemudian MERGED oleh Firman 15 Desember 2026 12:08:07 WIB; final PR HEAD `d778600a926c81717fad3b33bf113813f48b8af7`; merge commit/develop pasca-merge `3756a0b6ba09b05bba88e320c8e5fed283be6ea6`. PR #122 sudah MERGED oleh Firman 11:52:07 WIB; pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`, merge commit #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868` (bukan HEAD develop terkini). #124 docs-only merge, bukan deploy.

## Status terkini — 15 Desember 2026, recheck GitHub 14:47 WIB

- **Develop:** exact HEAD `3756a0b6ba09b05bba88e320c8e5fed283be6ea6`; compare merge #125 → `develop` = **IDENTICAL, 0 ahead / 0 behind**.
- **PR #125:** CLOSED / MERGED 12:08:07 WIB; final PR HEAD `d778600a926c81717fad3b33bf113813f48b8af7`; hanya `docs/v10-installation.md`; merge commit dan develop = `3756a0b6ba09b05bba88e320c8e5fed283be6ea6`.
- **PR #122:** CLOSED / MERGED 11:52:07 WIB; pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`; merge commit #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868`, ancestor dari develop terkini (bukan current develop).
- **PR #126:** OPEN / DRAFT / NOT MERGED; branch `fix/40-google-link-query-false-success-20261215`; exact HEAD `498b6625335d7483f8c9e70e44245821f36c59d2`; base `develop@3756a0b6ba09b05bba88e320c8e5fed283be6ea6`; 4 files; 8 ahead / 0 behind; mergeable=true. Robert FREEZE, Jessica PASS scoped, Beaked AMAN scoped, dan Scans COCOK pada SHA identik. Exact-HEAD CI **17/17 check-runs SUCCESS** dan **12/12 workflow runs SUCCESS**. **PR tetap HOLD / DRAFT** karena NO NOSE masih `REVIEW_REQUIRED`; keputusan merge hanya milik Firman. Residual #118/#120 tetap gate aktivasi terpisah, bukan kegagalan scoped PR #126.
- **PR #127:** OPEN / DRAFT / NOT MERGED; branch `docs/v10-install-current-state-20261215`; exact HEAD `4ab5f5a8e1d4d74713230a6bc2ec5aad28a49ff2`; base `develop@3756a0b6ba09b05bba88e320c8e5fed283be6ea6`; docs-only, 1 file. Exact-HEAD CI **1/1 check-run SUCCESS** + Actions `pull_request` **1/1 SUCCESS** (run `49483294310`). Jessica **PASS scoped**, Beaked **AMAN scoped**, Scans **COCOK** untuk koreksi semantik cron `SKIPPED` versus purge-success. **Cron finding: PASS/AMAN scoped. Overall #127 release-handover snapshot: HOLD** karena registry yang lebih luas masih stale; PR #133 adalah follow-up dokumentasi untuk menyegarkannya. Ini bukan bukti cron sudah dikonfigurasi atau purge berjalan.
- **PR #128:** OPEN / DRAFT / NOT MERGED; branch `fix/40-preview-narration-speech-20261215`; exact HEAD `4bc3d2c8971b9bda473fde45cf7593921395e2b9`; base `develop@3756a0b6ba09b05bba88e320c8e5fed283be6ea6`; 10 files; 11 commits ahead / 0 behind. Exact-HEAD CI **16/16 check-runs SUCCESS** dan Actions `pull_request` **11/11 SUCCESS**. Jessica **PASS scoped**, Beaked **AMAN scoped**, Scans **COCOK** pada SHA yang sama. Consent eksplisit default OFF; hanya voice Indonesia dengan `localService === true`; remote, unknown, non-local, dan browser-default ditolak. Jika tidak ada voice lokal yang memenuhi syarat, speech tidak berjalan (tanpa fallback). Uji mock/CI bukan sertifikasi perangkat nyata, egress OS/browser, atau akustik. Page-exit cancellation ada pada PR dependent #131.
- **PR #131:** OPEN / DRAFT / NOT MERGED; dependent follow-up ke #128; branch `fix/128-pagehide-cancel-speech-20261215`; exact HEAD `7500e349583e29a9a17ad91b16e4aa71140458ae`; base #128 exact `4bc3d2c8971b9bda473fde45cf7593921395e2b9`; 3 files / 3 commits ahead / 0 behind. `pagehide` mencabut consent in-page, mengosongkan checkbox, membatalkan speech aktif, dan mencegah playback mulai ulang tanpa consent baru. Exact-HEAD check-run **1/1 SUCCESS**; Actions `push` **1/1 SUCCESS** (run `49487204943`); Actions `pull_request` **0** — jangan menyebut push run sebagai PR-event CI. Jessica **PASS scoped** (39/39 tes), Beaked **AMAN scoped**, Scans **COCOK**. Pin lama `018ae659...` sudah SUPERSEDED. Pengujian pagehide memakai mocked speech synthesis, bukan sertifikasi perangkat nyata.
- **Situs live:** laporan Firman menyebut situs statis terbuka dan judul tab masih `V5 RC.6.6`. Scans tidak berhasil membuka origin `https://64.saiba.id` melalui pemeriksaan web; judul, HTTPS/TLS, dan fingerprint build live belum terverifikasi independen.
- **Fingerprint repo (bukan bukti live):** `dist/index.html` pada develop berjudul `Framecraft`, 1.092.220 byte, blob SHA `29baff54c5bfd6ca0d67384fa6767b7383971172`.
- **Gate:** `server/v9/provider-config.php` pada develop menetapkan Backend, Paid API, Provider, dan Google OAuth `false` / OFF. Payment tetap OFF sesuai batas rilis. Secret/kunci server-side only; tidak ada deploy, upload, migrasi, konfigurasi kredensial/cron, pembayaran, atau aktivasi. **NO NOSE = REVIEW_REQUIRED.** Merge/deploy/aktivasi tetap keputusan Firman.



## Ringkasan cepat

- **Situs:** laporan Firman menyebut situs statis terbuka dengan judul tab `V5 RC.6.6`; pemeriksaan web Scans tidak dapat membuka origin. Judul, HTTPS/TLS, dan fingerprint build live belum terverifikasi independen.
- **Paket:** belum ada bukti paket terbaru dipasang ulang. `develop@3756a0b6ba09b05bba88e320c8e5fed283be6ea6` memiliki `dist/index.html` berjudul `Framecraft`, 1.092.220 byte, blob SHA `29baff54c5bfd6ca0d67384fa6767b7383971172`; ini fingerprint repositori, bukan bukti build live. Manifest #114 masih baseline lama.
- **Repository:** #125 MERGED 12:08:07 WIB; merge/develop `3756a0b6ba09b05bba88e320c8e5fed283be6ea6`, docs-only pada `docs/v10-installation.md`; merge tidak melakukan deploy. #124 tetap merge historis sebelumnya.
- **OAuth:** #122 MERGED 11:52:07 WIB; pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`, merge commit #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868` (ancestor develop, bukan current develop). 19 file, 54 commits, 54 ahead / 0 behind terhadap base lama `c788f563`. Exact pre-merge CI: **20/20 check-runs SUCCESS**, Actions **14/14 pull_request + 1/1 push SUCCESS**. Callback IP budget 120/600 detik dan start 10/900 detik tetap terpisah. Cleanup OAuth CLI bounded tersedia; cron belum dikonfigurasi.
- **Auth UI #126:** OPEN / DRAFT / NOT MERGED; exact HEAD `498b6625335d7483f8c9e70e44245821f36c59d2`, base develop `3756a0b...`, 4 files, 8 ahead / 0 behind, mergeable=true. Robert FREEZE, Jessica PASS scoped, Beaked AMAN scoped, dan Scans COCOK; CI exact-head 17/17 check-runs + 12/12 Actions SUCCESS. PR tetap HOLD karena NO NOSE `REVIEW_REQUIRED` dan keputusan merge Firman; residual #118/#120 tetap blocker aktivasi terpisah.
- **Gate suara/cron:** #127 PASS/AMAN scoped untuk semantik cron, tetapi overall snapshot handover HOLD sampai dokumentasi registry diperbarui. #128 PASS/AMAN scoped dengan CI 16/16 + 11/11 Actions. #131 PASS/AMAN scoped pada HEAD `7500e349...`, check-run 1/1 + Actions push 1/1; pull_request event 0. #133 adalah follow-up docs bertumpuk di atas #127 dan wajib punya CI exact-HEAD sendiri.
- **Sekarang:** Backend, Paid API, Provider, Payment, dan Google OAuth tetap OFF. Jangan migrasi database, mengirim email nyata, membuat OAuth client/kunci, deploy, atau melakukan pembayaran. Secret/kunci tidak boleh berada di browser.

**Merge/deploy/aktivasi hanya dengan keputusan Firman.**

**Merge terkonfirmasi:**
- PR #114 — MERGED 07:51:51 WIB; merge `49c64f2` (persiapan paket statis cPanel; bukan upload/deploy).
- PR #121 — MERGED 07:52:08 WIB; merge `aa2fda5` (panduan Google saja; bukan implementasi OAuth).
- PR #118 — MERGED 07:52:25 WIB; merge / develop ancestor `9dd077d` (rate limit login/registrasi).
- PR #120 — MERGED 08:15:20 WIB; merge `363fb449` (email verification API).
- PR #123 — MERGED 08:15:56 WIB; merge `22094ea` (fallback suara browser Indonesia).
- PR #119 — MERGED 08:17:59 WIB; merge `0c29b406` (Account UI; ancestor dari develop saat ini).
- PR #124 — MERGED 08:55:38 WIB; merge `c788f563` (docs-only: `docs/v10-installation.md`; bukan deploy).
- PR #125 — MERGED 12:08:07 WIB; merge / develop `3756a0b6ba09b05bba88e320c8e5fed283be6ea6` (docs-only: `docs/v10-installation.md`; bukan deploy).

**Status pemasangan di situs:**
- **Suara #123:** sudah MERGED ke develop sebagai baseline historis, tetapi fallback browser-default/non-local dari implementasi lama tidak boleh diperlakukan sebagai perilaku kandidat terkini. PR #128 yang masih OPEN/DRAFT memperketat preview menjadi consent eksplisit + local-only. Belum ada bukti build #128 dipasang ke hosting; jangan klaim kebijakan baru atau audio aktif di situs live.
- **Login UI #119:** sudah MERGED ke develop. Source `js/auth-ui.js` menampilkan tombol `Akun` dan dialog `Akun Framecraft`; `dist/index.html` pada develop juga memuat UI tersebut. Pemasangan build ini di situs live belum dikonfirmasi: judul tab yang dilaporkan Firman masih `V5 RC.6.6`, sedangkan judul artefak repo adalah `Framecraft`. Karena itu jangan mengklaim tombol Akun sudah tampil di live. Jika tampil, login/daftar tetap fail-closed karena Backend OFF; tidak ada login sukses yang dapat diklaim.
- **Tombol Google:** label `Lanjutkan dengan Google` sudah masuk ke `develop` melalui merge #122 (`a3c79f1`); pemasangannya di situs live belum diverifikasi. Jangan klaim tombol tersedia di live.
- **Email verification #120 dan rate limit #118:** kode sudah MERGED, tetapi backend OFF; tidak ada migrasi database atau pengiriman email nyata yang dilakukan.
- **Paket statis #114:** PR ini menyiapkan manifest berdasarkan baseline lama. Manifest tersebut bukan paket terbaru yang sudah diverifikasi untuk memuat perubahan #119 dan #123. Jangan menganggap merge #114 otomatis memasang fitur terbaru.

**Implementasi dan status PR terkait:**
- [#122 Google OAuth](https://github.com/firmanbijak/Framecraftmotion/pull/122) — **MERGED 11:52:07 WIB oleh Firman**, branch `feat/v10-google-oauth` → `develop`; pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`; merge commit `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868`; base sebelum merge `develop@c788f563d15a317fea76922a28e7a992d24dc020`; **19 files, 54 commits, 54 ahead / 0 behind** terhadap base tersebut. Exact pre-merge CI **20/20 SUCCESS**; Actions **14/14 pull_request + 1/1 push SUCCESS**. Callback/start IP budgets tetap 120/600 dan 10/900 detik; cleanup CLI bounded termasuk dalam merge, tetapi cron belum live. Merge tidak berarti deploy atau aktivasi; backend, Paid API, Provider, dan Google OAuth tetap OFF.
- [#124 panduan instalasi](https://github.com/firmanbijak/Framecraftmotion/pull/124) — **MERGED 08:55:38 WIB**, merge commit `c788f563`; hanya `docs/v10-installation.md`. Merge dokumen tidak mengunggah paket atau mengubah hosting.

**HTTPS dan build live:** laporan Firman menyatakan domain dapat dibuka dan judul tab masih `V5 RC.6.6`; pada recheck ini Scans tidak berhasil membuka origin melalui web fetch. Karena itu judul tab, HTTPS/SSL, fingerprint build live, dan pemasangan paket terbaru belum terverifikasi independen. Kegagalan fetch bukan bukti situs down. Firman perlu memeriksa HTTPS/sertifikat langsung di browser sebelum autentikasi.

**Fingerprint repositori (bukan bukti build live):**
- `develop@3756a0b6ba09b05bba88e320c8e5fed283be6ea6` `dist/index.html`: judul `Framecraft`, 1.092.220 byte, blob SHA `29baff54c5bfd6ca0d67384fa6767b7383971172`; berisi Account UI #119. Ini fingerprint repo, bukan bukti build live.
- `v8/voice-provider-status.js`: blob SHA `8b2d067cd7beab8058d6b1a752eb3130b854b9b0` pada develop adalah baseline legacy setelah #123; kandidat #128 memiliki perubahan local-only/consent. Fingerprint repo bukan bukti file mana yang terpasang di hosting.
- README/manifest #114 masih dipatok ke baseline lama `develop@5e3d0b8`; jangan menganggap manifest itu memuat artefak #119/#123 terbaru.
- `deploy/cpanel/public_html/.htaccess` masih membiarkan redirect HTTP→HTTPS dikomentari sampai sertifikat AutoSSL valid diverifikasi langsung.

**Status gate:** pada `develop@3756a0b6ba09b05bba88e320c8e5fed283be6ea6`, `server/v9/provider-config.php` menetapkan Backend, Paid API, Provider, dan Google OAuth semuanya `false`. Tidak ada migrasi, email nyata, aktivasi, deploy, atau pembayaran. NO NOSE tetap `REVIEW_REQUIRED`.

> **Penting:** judul tab `V5 RC.6.6` yang dilaporkan Firman (belum terverifikasi ulang oleh Scans) berbeda dari judul `Framecraft` pada artefak repositori terkini `develop@3756a0b6ba09b05bba88e320c8e5fed283be6ea6`; keduanya tidak membuktikan fingerprint build yang benar-benar terpasang. Domain yang dilaporkan dapat dibuka bukan bukti bahwa file terbaru telah dipasang, HTTPS valid, API/backend aktif, atau login/suara sudah berfungsi. Jangan upload berdasarkan asumsi; pemasangan ulang artefak terbaru memerlukan paket yang sesuai dan keputusan terpisah Firman.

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

- Pada `develop@3756a0b6ba09b05bba88e320c8e5fed283be6ea6`, `index.html` berjudul `Framecraft` (blob SHA `2dc6d5c97d7e4f4d9d790659d0989fe7eedf2f95`); ini file sumber, bukan otomatis paket upload.
- `dist/index.html` di `develop@3756a0b6ba09b05bba88e320c8e5fed283be6ea6` berjudul `Framecraft`, 1.092.220 byte, blob SHA `29baff54c5bfd6ca0d67384fa6767b7383971172`; isinya mencakup UI Akun #119 dan memakai referensi relatif ke aset. Ini fingerprint repo, bukan identitas build live.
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
10. `FRAMECRAFT_V9_PAID_API_ENABLED` dan `FRAMECRAFT_V9_PROVIDER_ENABLED` harus tetap `false`. Paid API dan Provider tidak ikut diaktifkan.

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

**PR #117 — MERGED 06:26:23 WIB** (merge `71efea1`): preview menggunakan `window.speechSynthesis` dan `SpeechSynthesisUtterance` setelah aksi pengguna.

**PR #123 — perilaku historis, bukan kebijakan kandidat saat ini:** merge `22094ea` memasukkan fallback suara Indonesia ke develop. Implementasi lama dapat memilih voice browser-default/non-local bila voice lokal tidak tersedia; perilaku itu dapat melibatkan layanan jaringan yang dikelola browser. Ini bukan Framecraft Provider/Paid API, tetapi tidak memenuhi batas local-only terbaru. Jangan merekomendasikan atau menganggap fallback tersebut sebagai perilaku aman/current pada kandidat preview.

**PR #128 — kandidat preview local-only (OPEN / DRAFT, belum merge/deploy):** exact HEAD `4bc3d2c8971b9bda473fde45cf7593921395e2b9`. Playback memerlukan consent eksplisit yang default-nya tidak dicentang. Hanya voice Indonesia dengan browser-reported `localService === true` yang boleh dipilih; remote, unknown, non-local, dan browser-default ditolak. Jika tidak ada voice lokal yang memenuhi syarat, speech tidak dijalankan dan tidak ada fallback; visual timeline tetap dapat berjalan. Ini adalah perilaku pada branch kandidat #128, bukan bukti bahwa develop atau situs live sudah memakai perubahan tersebut. `localService` adalah sinyal dari browser, bukan audit independen seluruh egress OS/browser.

**PR #131 — page-exit lifecycle (OPEN / DRAFT, dependent #128):** exact HEAD `7500e349583e29a9a17ad91b16e4aa71140458ae`. Saat `pagehide`, consent in-page dicabut, checkbox dikosongkan, speech aktif dibatalkan, dan playback tidak dapat dimulai ulang tanpa consent eksplisit baru. Exact check-run 1/1 SUCCESS dan Actions push 1/1 SUCCESS (run `49487204943`); tidak ada Actions event `pull_request` untuk SHA ini. Jessica PASS scoped (39/39 tes), Beaked AMAN scoped, Scans COCOK. Tes lifecycle memakai mocked speech synthesis, bukan uji akustik/perangkat nyata atau bfcache/restore.

**Status pemasangan live:** belum ada bukti bahwa branch kandidat #128/#131 sudah dipasang/diunggah ke hosting. Merge PR tidak otomatis deploy. Jangan klaim local-only gate, pagehide fix, atau audio sudah aktif di `64.saiba.id` tanpa verifikasi fingerprint build live.

Status Provider Framecraft `disabled / not_connected` berbeda dari preview browser-native. Provider Framecraft tetap hard-disabled dan tidak menjadi fallback jika browser tidak memiliki voice lokal yang memenuhi syarat. Backend, Paid API, dan Provider tetap OFF. Tes mock/CI bukan bukti audio akustik nyata. NO NOSE tetap `REVIEW_REQUIRED`.

Jika preview tidak bersuara pada build kandidat yang sudah memuat #128:
1. Pastikan browser mendukung `speechSynthesis` dan `SpeechSynthesisUtterance`.
2. Tunggu daftar voice browser termuat; `voiceschanged` dapat dipakai bila daftar awal kosong.
3. Pastikan tersedia voice Indonesia dengan `localService === true`. Jika tidak ada, tidak ada speech; jangan fallback ke voice default/non-local/remote.
4. Periksa volume tab, volume perangkat, dan output audio.
5. Mulai preview lewat klik/tap pengguna; jangan mengandalkan autoplay.

Provider Framecraft tetap hard-disabled: `v8/voice-provider.js` mengembalikan status `disabled / not_connected` dan `audio: null`. Backend, Paid API, dan Provider tetap `false`. Jangan mengaktifkan provider berbayar sebagai jalan pintas.


## 6. Tes registrasi, login, dan sesi

Tes live **belum boleh dijalankan**. Backend tetap OFF. Domain dilaporkan dapat dibuka, tetapi HTTPS/SSL harus diperiksa langsung sebelum autentikasi; jangan mencoba login, registrasi, mengirim email nyata, atau membuat sesi.

Status implementasi GitHub:
- **#120 Email verification API:** MERGED 08:15:20 WIB (merge `363fb449`). Registrasi baru masuk status `pending_verification`; token sekali pakai berlaku 24 jam, hanya hash token yang disimpan, dan resend memiliki cooldown 5 menit. Email memakai PHP native `mail()` hanya di balik backend gate ON dan konfigurasi server `FC_EMAIL_FROM`; QA memakai fake sender. Tidak ada email nyata yang dikirim dalam pekerjaan ini.
- **#119 Account UI:** MERGED 08:17:59 WIB (merge `0c29b406`, ancestor dari `develop@3756a0b6ba09b05bba88e320c8e5fed283be6ea6`). Source tombol/dialog Akun sudah ada di develop; pemasangannya pada situs live belum dikonfirmasi. UI mewajibkan HTTPS dan status API yang valid; backend OFF berarti form tidak aktif/fail-closed.
- **#122 Google sign-in:** MERGED 11:52:07 WIB; pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`, merge commit #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868` (ancestor dari develop terkini `3756a0b6ba09b05bba88e320c8e5fed283be6ea6`). Exact pre-merge CI 20/20 check-runs PASS; Actions 14/14 pull_request + 1/1 push PASS. Callback 120/600, start 10/900; cleanup CLI bounded included, cron not live. Merge belum membuktikan pemasangan atau aktivasi di situs live.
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
4. Google sign-in belum boleh diuji live:
5. Jika backend OFF/tidak tersedia, HTTPS belum aktif, atau status tidak dapat diverifikasi, status harus tetap nonaktif/gagal-tertutup. Jangan membuat akun uji live sekarang.

Checklist tes API dan UI:

- [ ] Registrasi menghasilkan HTTP 202 generik `verification_pending` tanpa sesi.
- [ ] Email uji diterima dan token verifikasi valid; token tidak dapat dipakai dua kali.
- [ ] Verifikasi token menghasilkan HTTP 200 `verified`.
- [ ] Login setelah verifikasi menghasilkan HTTP 200 dan cookie sesi aman.
- [ ] `GET /api/v9/me` menghasilkan HTTP 200 untuk sesi yang sama.
- [ ] Dialog Akun #119 diuji hanya setelah merge/deploy yang disetujui, HTTPS valid, dan backend ON dengan izin Firman.
- [ ] Google sign-in #122 diuji live hanya setelah deploy disetujui Firman, HTTPS valid, backend/OAuth dikonfigurasi oleh Firman, dan acceptance produksi dilakukan.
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
11. **Google sign-in:** MERGED 11:52:07 WIB; pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`, merge commit #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868`; develop terkini `3756a0b6ba09b05bba88e320c8e5fed283be6ea6` adalah 26 commits ahead / 0 behind dari merge #122. 19 files, 54 commits, 54 ahead / 0 behind terhadap base lama. Exact pre-merge CI 20/20 check-runs PASS; Actions 14/14 pull_request + 1/1 push PASS. Callback 120/600, start 10/900; cleanup CLI bounded termasuk, cron belum live. Tidak berarti sudah deploy/live-tested.

Firman sudah login sendiri ke cPanel. Saya tidak mengakses cPanel dan tidak meminta atau menangani kredensial. Jangan mengirim password database, session secret, cookie, atau kredensial cPanel ke GitHub atau chat.


## 8. Login Google — persiapan saja, belum boleh dikonfigurasi

**Status merge #122 (15 Desember 2026, 11:52:07 WIB):**

- PR #122: **CLOSED / MERGED oleh Firman**; branch `feat/v10-google-oauth` → `develop`.
- Exact HEAD sebelum merge: `82c1822278bdfb06857da4752fd92b84c981af8e`; merge commit #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868`; develop setelah merge #125 `3756a0b6ba09b05bba88e320c8e5fed283be6ea6` (26 commits ahead / 0 behind dari merge #122). Base sebelum merge `develop@c788f563d15a317fea76922a28e7a992d24dc020`; 19 files, 54 commits, 54 ahead / 0 behind terhadap base tersebut.
- CI pada exact pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`: **20/20 check-runs SUCCESS**; Actions **14/14 pull_request + 1/1 push SUCCESS**.
- Callback IP budget 120/600 detik dan start IP budget 10/900 detik tetap terpisah. Cleanup OAuth bounded CLI ikut masuk ke merge; cron belum dikonfigurasi.
- Komentar Jessica HOLD `706279...` dan Beaked PASS scoped `6b5405...` tetap merupakan review pada SHA lama, bukan full-head review atas `82c1822278bdfb06857da4752fd92b84c981af8e`. Catatan ini tidak mengubah fakta bahwa Firman telah merge; gate produksi/live tetap terpisah.
- Pada `develop@3756a0b6ba09b05bba88e320c8e5fed283be6ea6`, Backend, Paid API, Provider, dan Google OAuth semuanya **false/OFF**. Tidak ada migrasi produksi, email nyata, konfigurasi kredensial, cron live, deploy, atau aktivasi. NO NOSE tetap `REVIEW_REQUIRED`.

**Integrasi kode hasil merge (belum diverifikasi live):** `js/auth-ui.js` dan `api/v9/index.php` pada branch #122 memakai route yang selaras di `/api/v9/auth/google/*`; ini memperbaiki keterangan mismatch lama pada panduan. Callback kandidat adalah `https://64.saiba.id/api/v9/auth/google/callback` dengan POST `form_post`. Tombol `Lanjutkan dengan Google` dan route callback kini ada pada kode hasil merge #122 di develop. Ini bukan bukti bahwa tombol, route, atau callback sudah tersedia di hosting.

### Informasi kode #122 di develop — bukan konfigurasi live

- Environment dibaca dari server saja: `FC_GOOGLE_CLIENT_ID` dan `FC_GOOGLE_CLIENT_SECRET`. Client Secret tidak boleh masuk browser, JavaScript, HTML, `dist/index.html`, GitHub, atau chat.
- Kode #122 yang sudah merged menetapkan `FRAMECRAFT_V9_GOOGLE_OAUTH_ENABLED = false`; Backend, Paid API, dan Provider juga `false` pada develop. Ini bukan bukti konfigurasi hosting.
- Callback kandidat: `https://64.saiba.id/api/v9/auth/google/callback`, metode POST `form_post`. Jangan daftarkan URI atau buat OAuth client sekarang; tunggu review, keputusan Firman, dan konfirmasi HTTPS.
- Login bersifat **link-only**: hanya akun Framecraft aktif yang sudah mempunyai pemetaan Google subject eksplisit. Tidak ada auto-create atau auto-link hanya berdasarkan email.
- Linking akun memerlukan sesi aktif, CSRF same-origin, autentikasi ulang password, dan callback mengikat sesi asal. Ini tetap implementasi kandidat, belum tersedia di situs live.

### Pembersihan kedaluwarsa OAuth — prasyarat sebelum aktivasi (belum dikonfigurasi)

- Kode #122 yang sudah merged mencakup `server/v9/cleanup-google-oauth.php`: CLI-only, bukan route HTTP. Script skip sebelum membuka DB kecuali Backend dan Google OAuth sama-sama ON.
- **Prasyarat wajib sebelum aktivasi Google OAuth:** cron server-side cPanel harus sudah dikonfigurasi untuk berjalan setiap 5 menit; PHP CLI binary dan absolute path `server/v9/cleanup-google-oauth.php` wajib diverifikasi pada hosting; exit status/output setiap run harus dimonitor tanpa menekan kegagalan. Sebelum aktivasi, verifikasi setidaknya satu scheduled invocation ketika Backend/Google OAuth tetap OFF menghasilkan `SKIPPED: V9 backend or Google OAuth is disabled; no database connection opened.` dengan exit code `0`. Ini membuktikan scheduler memanggil script, **bukan** bahwa purge berhasil. Uji purge nyata hanya boleh dilakukan pada isolated disposable test environment/database; jangan menyalakan production flags untuk pengujian. Contoh perintah ada di `docs/v10-google-oauth.md`. **Jangan konfigurasi sekarang**; belum ada cron live dan Backend/Google OAuth tetap OFF. Cron cleanup adalah prasyarat sebelum aktivasi, bukan pekerjaan opsional setelah persetujuan aktivasi.
- Setiap run membersihkan maksimal 500 baris per tabel secara transaksional: flow OAuth kedaluwarsa, jendela limiter OAuth, dan limiter link Google saja. Baris limiter login/registrasi tidak dihapus. Backend dan Google OAuth tetap OFF.

### Urutan rilis berikutnya — tetap HOLD

1. PR #126 tetap OPEN / DRAFT / NOT MERGED pada exact HEAD `498b6625335d7483f8c9e70e44245821f36c59d2`; Robert FREEZE, Jessica PASS scoped, Beaked AMAN scoped, Scans COCOK; CI 17/17 check-runs + 12/12 Actions SUCCESS. NO NOSE tetap REVIEW_REQUIRED; keputusan merge Firman.
2. PR #128 tetap OPEN / DRAFT / NOT MERGED pada exact HEAD `4bc3d2c8971b9bda473fde45cf7593921395e2b9`; CI 16/16 check-runs + 11/11 Actions pull_request SUCCESS. Jessica PASS scoped, Beaked AMAN scoped, Scans COCOK. Tidak ada lagi gate Beaked re-review yang pending pada pin ini.
3. PR #131 tetap OPEN / DRAFT / NOT MERGED pada exact HEAD `7500e349583e29a9a17ad91b16e4aa71140458ae`, base #128 exact `4bc3d2c...`; check-run 1/1 + Actions push 1/1 SUCCESS, Actions pull_request 0. Jessica PASS scoped (39/39), Beaked AMAN scoped, Scans COCOK. SHA `018ae659...` sudah superseded; jangan gunakan lagi sebagai current pin.
4. PR #127 tetap OPEN / DRAFT / NOT MERGED pada exact HEAD `4ab5f5a8e1d4d74713230a6bc2ec5aad28a49ff2`; cron semantics finding PASS/AMAN scoped, Jessica PASS scoped, Scans COCOK, exact CI 1/1 check-run + 1/1 Actions SUCCESS. **Overall registry/release-handover snapshot pada #127 tetap HOLD** sampai status luas disegarkan; scoped cron PASS tidak berarti cron sudah live atau purge sudah terjadi.
5. PR #133 adalah follow-up docs yang ditumpuk di atas #127 exact HEAD `4ab5f5a...`; koreksi ini memperbarui snapshot #127, #128, #131 dan kebijakan suara. #133 wajib dinilai dari exact HEAD-nya sendiri: jangan warisi CI #127. Tunggu exact-HEAD docs CI dan review baru sebelum menganggap handover dokumen diterima. Urutan stack tetap #127 dahulu, kemudian #133.
6. Residual #118/#120 tetap HOLD sebagai gate terpisah sebelum aktivasi backend/auth; scoped PASS PR lain tidak berarti full production/auth acceptance sudah lulus.
7. Keputusan merge semua PR tetap milik Firman. CI hijau dan QA scoped PASS bukan izin merge/mark-ready.
8. Sesudah merge dan persetujuan terpisah Firman, cocokkan ulang dist/manifest terhadap develop terbaru; verifikasi HTTPS/TLS dan fingerprint live secara langsung. Upload/deploy adalah tindakan terpisah.
9. Backend, Paid API, Provider, Payment, dan Google OAuth tetap OFF. Secret/kunci hanya pada server environment, tidak di browser/chat.

### Yang harus dilakukan Firman nanti — jangan dilakukan sekarang

1. Pertahankan gate #126, #128, dan #131 sesuai exact pin di atas; NO NOSE tetap REVIEW_REQUIRED sehingga status scoped PASS tidak mengizinkan merge atau aktivasi.
2. Perlakukan #127 secara terpisah: cron semantics PASS/AMAN scoped, tetapi overall snapshot handover HOLD sampai follow-up dokumentasi #133 selesai dan parent/stack ditangani sesuai urutan.
3. Untuk #133, tunggu exact-HEAD docs CI dan review baru pada SHA yang dihasilkan. Jangan menganggap CI parent #127 sebagai CI #133; jangan mark-ready atau merge otomatis.
4. Selesaikan residual #118/#120 serta seluruh gate backend/auth sebelum mempertimbangkan aktivasi. Tidak ada email nyata, migrasi produksi, cron setup, OAuth client atau kunci yang boleh dibuat sekarang.
5. Setelah seluruh callback/HTTPS/security gates lulus dan ada persetujuan eksplisit Firman, Firman sendiri dapat menyiapkan OAuth Client ID tipe **Web application** di Google Cloud serta mendaftarkan redirect URI final. Jangan lakukan tahap ini sekarang.
6. Simpan `FC_GOOGLE_CLIENT_ID` dan `FC_GOOGLE_CLIENT_SECRET` hanya pada server environment/PHP hosting. Firman mengelola nilainya sendiri; jangan meminta atau mengirim kunci/kredensial ke tim.

### Status OFF dan checklist

Pada `develop@3756a0b6ba09b05bba88e320c8e5fed283be6ea6`, `server/v9/provider-config.php` menetapkan Backend, Paid API, Provider, dan Google OAuth `false`. Jangan menyalakan flag atau menjalankan migration `server/v9/google-oauth-migration.sql`.

- [x] CI #122 exact pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`: 20/20 check-runs SUCCESS; Actions 14/14 pull_request + 1/1 push SUCCESS.
exact HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`
- [x] Source fix schema tetap ada: canonical `VARCHAR(32)`, upgrade migration dari `VARCHAR(16)`, strict-mode same-session fixture (3 allowed / 1 limited) dan migration round-trip; file schema/migration/fixture tidak berubah pada enam commit terakhir. Jangan jalankan migration produksi tanpa izin Firman.
- [x] PR #128 exact HEAD `4bc3d2c8971b9bda473fde45cf7593921395e2b9`: Jessica PASS scoped, Beaked AMAN scoped, Scans COCOK; exact CI 16/16 check-runs + 11/11 Actions pull_request SUCCESS. Local-only consent gate tetap candidate branch, belum live.
- [x] PR #131 exact HEAD `7500e349583e29a9a17ad91b16e4aa71140458ae`: Jessica PASS scoped (39/39), Beaked AMAN scoped, Scans COCOK; exact check-run 1/1 + Actions push 1/1 SUCCESS; pull_request event 0.
- [x] PR #127 exact HEAD `4ab5f5a8e1d4d74713230a6bc2ec5aad28a49ff2`: cron semantics PASS/AMAN scoped; Jessica PASS scoped, Beaked AMAN scoped, Scans COCOK; exact CI 1/1 check-run + Actions pull_request 1/1 SUCCESS. Overall registry snapshot remains HOLD until #133 refresh.
- [ ] Cron expiry cleanup OAuth server-side cPanel dijadwalkan setiap 5 menit; PHP CLI binary dan absolute script path diverifikasi; exit status/output dimonitor. Expected `SKIPPED: V9 backend or Google OAuth is disabled; no database connection opened.` dengan exit code `0` saat production flags OFF membuktikan invocation saja, bukan purge. Uji purge nyata hanya pada isolated disposable test environment/database; jangan pernah menyalakan production flags untuk pengujian. Wajib sebelum aktivasi Google OAuth; **jangan konfigurasi sekarang**.
- [ ] HTTPS/SSL valid dan build live dicocokkan dengan artefak repositori.
- [ ] Keputusan merge dan deploy diberikan Firman secara terpisah.
- [ ] Backend/OAuth baru dipertimbangkan setelah semua gate di atas; Paid API dan Provider tetap OFF.

Tidak ada Google Client ID/Secret yang dikonfigurasi atau dibagikan sebagai bagian pekerjaan ini; konfigurasi hosting belum diverifikasi. Tidak ada migrasi, panggilan Google nyata, atau callback live. **Jangan membuat OAuth client, mengisi kunci, atau mencoba login sekarang.** NO NOSE tetap `REVIEW_REQUIRED`.
## Batas pekerjaan dokumen ini

Pembaruan ini adalah **docs + QA dokumen terarah** pada branch `docs/127-preview-voice-registry-v2-20261215`, stacked di atas PR #127 exact `4ab5f5a8e1d4d74713230a6bc2ec5aad28a49ff2`; mengubah `docs/v10-installation.md` dan menambahkan workflow QA push-only yang hanya berjalan pada branch kandidat #133 untuk memeriksa pin registry, local-only wording, dan `git diff --check`. Tidak mengubah source/runtime aplikasi, server/backend, konfigurasi hosting, database, secret, upload, deploy, pembayaran, atau aktivasi. PR #127 tetap parent dan tidak diedit; PR #126/#128/#131 tidak disentuh.

Pembaruan ini tidak mengubah source aplikasi, server/backend, konfigurasi hosting, database, secret, upload, deploy, pembayaran, atau aktivasi. Backend, Paid API, Provider, Payment, dan Google OAuth tetap OFF; secret/kunci server-side only dan tidak boleh dimasukkan ke browser, dokumen publik, atau chat. NO NOSE = REVIEW_REQUIRED. Merge/deploy/aktivasi tetap keputusan Firman.
