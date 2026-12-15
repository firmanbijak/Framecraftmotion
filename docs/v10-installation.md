# Panduan instalasi Framecraft — rilis V10

**Status dokumen:** panduan langkah demi langkah untuk Firman. Dokumen ini bukan persetujuan deploy atau aktivasi dan tidak mengubah konfigurasi produksi.

## Gate NO NOSE — wajib dan tidak dapat di-waive

- **NO NOSE = REVIEW_REQUIRED.** Gate ini bersifat wajib dan fail-closed; selama belum dinyatakan lulus melalui proses review yang sah, status kandidat tetap REVIEW_REQUIRED / HOLD.
- **Risk acceptance tidak dapat melewati NO NOSE.** Tidak ada risk acceptance, termasuk persetujuan tertulis Firman untuk risiko lain, yang dapat menghapus, menurunkan, mengesampingkan, atau mem-bypass status NO NOSE = REVIEW_REQUIRED.
- Risk acceptance untuk residual keamanan lain (misalnya #118/#120) hanya dapat mencatat disposisi residual tersebut; itu bukan pengganti penutupan NO NOSE dan bukan izin mark-ready, merge, deploy, atau aktivasi.


**Snapshot historis sebelum merge #125 (bukan status terkini):** PR #125 saat itu OPEN/DRAFT, HEAD `1446b5c36d28409f611d194dec1542df74d56965`, satu file `docs/v10-installation.md`, exact-HEAD CI **1/1 SUCCESS**. PR #125 kemudian MERGED oleh Firman 15 Desember 2026 12:08:07 WIB; final PR HEAD `d778600a926c81717fad3b33bf113813f48b8af7`; merge commit/develop pasca-merge `3756a0b6ba09b05bba88e320c8e5fed283be6ea6`. PR #122 sudah MERGED oleh Firman 11:52:07 WIB; pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`, merge commit #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868` (bukan HEAD develop terkini). #124 docs-only merge, bukan deploy.

## Status terkini — 15 Desember 2026, recheck GitHub 15:48 WIB (sebelum commit snapshot kedua)

- **Develop:** exact HEAD `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`; ini merge commit PR #126 yang digabungkan Firman 15:47:07 WIB. Develop sekarang 35 commits ahead / 0 behind dari merge #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868`. Tidak ada deploy atau aktivasi yang tersirat.
- **PR #126 — Auth UI:** CLOSED / MERGED oleh Firman 15:47:07 WIB; exact PR HEAD `498b6625335d7483f8c9e70e44245821f36c59d2`; merge commit dan current develop `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`. Pada exact HEAD, Robert FREEZE, Jessica PASS scoped, Beaked AMAN scoped, Scans COCOK; check-runs **17/17 SUCCESS** dan Actions `pull_request` **12/12 SUCCESS**. Merge PR ini bukan deploy, bukan aktivasi backend/OAuth, dan bukan penutupan gate NO NOSE atau residual #118/#120.
- **PR #128 — Preview narration local-only:** OPEN / DRAFT / NOT MERGED; branch `fix/40-preview-narration-speech-20261215`; exact HEAD `4bc3d2c8971b9bda473fde45cf7593921395e2b9`. PR metadata masih mencatat base SHA lama `3756a0b6...`; current develop sudah `a3fe53d...`. Compare current develop → branch #128 **DIVERGED, 11 ahead / 9 behind**, merge-base `3756a0b6...`. Robert **FREEZE**, Jessica **PASS scoped**, Beaked **AMAN scoped**, Scans **COCOK** pada pin identik. Exact-HEAD check-runs **16/16 SUCCESS**; Actions `pull_request` **11/11 SUCCESS**; V8-5 **38/38 tests PASS**. Consent default-deny; hanya voice Indonesia dengan `localService === true`; tidak ada remote/non-local/browser-default fallback. **Jangan rebase atau merge tanpa keputusan Firman.**
- **PR #131 — pagehide consent cancellation:** OPEN / DRAFT / NOT MERGED; branch `fix/128-pagehide-cancel-speech-20261215`; exact HEAD `7500e349583e29a9a17ad91b16e4aa71140458ae`; base PR #128 exact `4bc3d2c8971b9bda473fde45cf7593921395e2b9`. Compare current develop → branch #131 **DIVERGED, 14 ahead / 9 behind**, merge-base `3756a0b6...`. Robert **FREEZE**, Jessica **PASS scoped (39/39 tests)**, Beaked **AMAN scoped**, Scans **COCOK** pada pin identik. Exact-HEAD check-run **1/1 SUCCESS**; Actions `push` **1/1 SUCCESS** (run `49487204943`); Actions `pull_request` **0** — jangan menyebut push run sebagai PR-event. **Jangan rebase atau merge tanpa keputusan Firman.**
- **PR #127 — panduan ini (baseline tepat sebelum sinkronisasi):** OPEN / DRAFT / NOT MERGED; branch `docs/v10-install-current-state-20261215`; exact HEAD `55f61066cb81e596f28ded9c349cf2b953cc3325`. PR base metadata `develop@3756a0b6ba09b05bba88e320c8e5fed283be6ea6`, sedangkan live develop saat pre-check adalah `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`. Compare develop → branch #127 **DIVERGED, 10 ahead / 9 behind**, merge-base `3756a0b6ba09b05bba88e320c8e5fed283be6ea6`. Scope hanya `docs/v10-installation.md`. Pembaruan ini menyinkronkan branch ke develop tersebut dan memperjelas gate NO NOSE; exact HEAD hasil sinkronisasi dan CI wajib diverifikasi ulang dari PR/Actions setelah commit. Status tetap **DRAFT/HOLD**; tidak mark-ready atau merge tanpa keputusan Firman.
- **PR #133 — child dokumentasi di atas #127:** OPEN / DRAFT / NOT MERGED; child HEAD `a5bec4ce529285268a651971731b026b41139a9a`; PR base metadata masih `b16f4247...`, sementara parent branch #127 saat pemeriksaan divergence berada di `d8bf44744cd6b2da4b2387a819e2679c708f0390`. Compare parent branch → child **DIVERGED; last recheck on parent HEAD `d8bf44744cd6b2da4b2387a819e2679c708f0390` showed 3 ahead / 5 behind before this metadata-only follow-up; recompute against live refs after final #127 freeze**, merge-base `4ab5f5a8e1d4d74713230a6bc2ec5aad28a49ff2`, GitHub `mergeable=false / dirty`. Isi `docs/v10-installation.md` dan workflow #133 masih mengunci pin parent lama `4ab5f5a...`; CI child sebelumnya **1/1 SUCCESS** pada Actions `push` run `49492831177`, tetapi menguji assertion pin lama. **Jangan restack #133 sekarang**; tunggu #127 FREEZE + exact-HEAD re-gate, lalu re-pin, sinkronkan isi/workflow child, dan jalankan CI/review baru. Snapshot kedua ini akan memajukan parent lagi; hitung ulang divergence dari live GitHub sebelum restack.
- **Situs live:** laporan Firman menyebut domain dapat dibuka dan judul tab masih `V5 RC.6.6`; pemeriksaan Scans sebelumnya tidak dapat membuka origin melalui web fetch. HTTPS/TLS, judul, dan fingerprint build yang benar-benar terpasang belum diverifikasi independen. Kegagalan fetch bukan bukti situs down.
- **Fingerprint repo (bukan bukti live):** pada develop `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`, `dist/index.html` berjudul `Framecraft`, blob SHA `67b248b0ae6790a3580e2dbb922c7e4444603739`; berisi Account UI #119 dan perubahan #126. Ini fingerprint repo, bukan bukti file tersebut sudah dipasang.
- **Gate produksi:** pada develop `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`, `server/v9/provider-config.php` menetapkan Backend, Paid API, Provider, dan Google OAuth `false` / OFF. Payment tetap OFF. Secret/kunci server-side only; tidak ada deploy, upload, migrasi, konfigurasi kredensial/cron, pembayaran, atau aktivasi. **NO NOSE = REVIEW_REQUIRED.** Merge/deploy/aktivasi tetap keputusan Firman.

## Ringkasan cepat

- **Develop:** `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`, merge commit #126 oleh Firman 15:47 WIB; bukan deploy/aktivasi.
- **Auth UI #126:** CLOSED/MERGED oleh Firman pada exact HEAD `498b662`; 17/17 check-runs + 12/12 Actions pull_request SUCCESS.
- **Voice stack:** #128 `4bc3d2c` OPEN/DRAFT/FREEZE (16/16 checks, 11/11 PR Actions); #131 `7500e349` OPEN/DRAFT/FREEZE (1/1 check, 1/1 push Actions, 0 PR Actions). Keduanya behind current develop; jangan rebase/merge tanpa keputusan Firman.
- **Dokumentasi:** #127 sebelum snapshot kedua `39ce22d`, branch berbasis merge-base develop lama `3756a0b`, compare current develop 6 ahead / 9 behind. Snapshot ini mencatat merge #126 dan memperbarui fingerprint. #133 `a5bec4c` masih child diverged 3 ahead / 2 behind dari parent branch; isi/workflow masih pin lama. Jangan restack sebelum #127 freeze + re-gate.
- **Situs:** laporan Firman menyebut situs statis terbuka dengan judul tab `V5 RC.6.6`; HTTPS/TLS dan fingerprint build live belum diverifikasi independen.
- **Paket:** develop `dist/index.html` berjudul `Framecraft`, blob SHA `67b248b0ae6790a3580e2dbb922c7e4444603739`; fingerprint repo, bukan bukti live. Manifest #114 masih baseline lama.
- **OAuth:** #122 dan #126 sudah MERGED; Backend, Paid API, Provider, Payment, Google OAuth tetap OFF. Jangan jalankan migrasi, email nyata, cron, deploy, atau pembayaran.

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
- PR #126 — MERGED oleh Firman 15:47:07 WIB; exact PR HEAD `498b6625335d7483f8c9e70e44245821f36c59d2`; merge commit/current develop `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`; merge kode bukan deploy atau aktivasi.

**Status pemasangan di situs:**
- **Suara #123:** sudah MERGED ke repositori, tetapi menurut laporan Firman belum dipasang/diunggah ulang ke hosting setelah merge. Karena itu fallback bahasa Indonesia dari #123 belum boleh diklaim aktif di situs live.
- **Kandidat suara #128/#131:** consent eksplisit + local-only dan pembatalan `pagehide` sudah ada pada branch draft, tetapi kedua PR belum merge/deploy. Jangan klaim perilaku ini aktif di situs live; #128/#131 tetap FREEZE dan menunggu keputusan Firman.
- **Login UI #119:** sudah MERGED ke develop. Source `js/auth-ui.js` menampilkan tombol `Akun` dan dialog `Akun Framecraft`; `dist/index.html` pada develop juga memuat UI tersebut. Pemasangan build ini di situs live belum dikonfirmasi: judul tab yang dilaporkan Firman masih `V5 RC.6.6`, sedangkan judul artefak repo adalah `Framecraft`. Karena itu jangan mengklaim tombol Akun sudah tampil di live. Jika tampil, login/daftar tetap fail-closed karena Backend OFF; tidak ada login sukses yang dapat diklaim.
- **Tombol Google:** label `Lanjutkan dengan Google` sudah masuk ke `develop` melalui merge #122 (`a3c79f1`); pemasangannya di situs live belum diverifikasi. Jangan klaim tombol tersedia di live.
- **Email verification #120 dan rate limit #118:** kode sudah MERGED, tetapi backend OFF; tidak ada migrasi database atau pengiriman email nyata yang dilakukan.
- **Paket statis #114:** PR ini menyiapkan manifest berdasarkan baseline lama. Manifest tersebut bukan paket terbaru yang sudah diverifikasi untuk memuat perubahan #119 dan #123. Jangan menganggap merge #114 otomatis memasang fitur terbaru.

**Implementasi dan status PR terkait:**
- [#122 Google OAuth](https://github.com/firmanbijak/Framecraftmotion/pull/122) — **MERGED 11:52:07 WIB oleh Firman**, branch `feat/v10-google-oauth` → `develop`; pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`; merge commit `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868`; base sebelum merge `develop@c788f563d15a317fea76922a28e7a992d24dc020`; **19 files, 54 commits, 54 ahead / 0 behind** terhadap base tersebut. Exact pre-merge CI **20/20 SUCCESS**; Actions **14/14 pull_request + 1/1 push SUCCESS**. Callback/start IP budgets tetap 120/600 dan 10/900 detik; cleanup CLI bounded termasuk dalam merge, tetapi cron belum live. Merge tidak berarti deploy atau aktivasi; backend, Paid API, Provider, dan Google OAuth tetap OFF.
- [#124 panduan instalasi](https://github.com/firmanbijak/Framecraftmotion/pull/124) — **MERGED 08:55:38 WIB**, merge commit `c788f563`; hanya `docs/v10-installation.md`. Merge dokumen tidak mengunggah paket atau mengubah hosting.

- [#126 Auth UI](https://github.com/firmanbijak/Framecraftmotion/pull/126) — CLOSED/MERGED oleh Firman 15:47:07 WIB; exact HEAD `498b6625335d7483f8c9e70e44245821f36c59d2`; merge commit `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`; exact-HEAD check-runs 17/17 + Actions pull_request 12/12 SUCCESS. Merge tidak melakukan deploy/aktivasi; NO NOSE dan gate backend/auth tetap terpisah.
- [#128 Preview narration](https://github.com/firmanbijak/Framecraftmotion/pull/128) — OPEN/DRAFT, exact HEAD `4bc3d2c8971b9bda473fde45cf7593921395e2b9`; Robert FREEZE, Jessica PASS scoped, Beaked AMAN scoped, Scans COCOK; check-runs 16/16 + Actions pull_request 11/11 SUCCESS; V8-5 38/38 tests PASS. Consent default-deny, local Indonesian voice only, no remote fallback.
- [#131 Pagehide privacy](https://github.com/firmanbijak/Framecraftmotion/pull/131) — OPEN/DRAFT, exact HEAD `7500e349583e29a9a17ad91b16e4aa71140458ae`, base #128 exact `4bc3d2c...`; Robert FREEZE, Jessica PASS scoped (39/39), Beaked AMAN scoped, Scans COCOK; check-run 1/1 + Actions push 1/1 SUCCESS, Actions pull_request 0. No merge/deploy.
- [#127 install guide](https://github.com/firmanbijak/Framecraftmotion/pull/127) — OPEN/DRAFT, branch `docs/v10-install-current-state-20261215`; current develop `a3fe53d...`, PR base metadata still `3756a0b6...`; before this snapshot update HEAD `39ce22d...`, compare 6 ahead / 9 behind. Snapshot commit advances #127; exact resulting HEAD/CI are recorded in the live PR/checkpoint.
- [#133 docs child](https://github.com/firmanbijak/Framecraftmotion/pull/133) — OPEN/DRAFT, child HEAD `a5bec4ce529285268a651971731b026b41139a9a`, stacked on #127 branch. Parent pin changed since child content/workflow was authored; its old pin assertions remain stale. Do not restack before #127 freezes and re-gates.

**HTTPS dan build live:** laporan Firman menyatakan domain dapat dibuka dan judul tab masih `V5 RC.6.6`; pada recheck ini Scans tidak berhasil membuka origin melalui web fetch. Karena itu judul tab, HTTPS/SSL, fingerprint build live, dan pemasangan paket terbaru belum terverifikasi independen. Kegagalan fetch bukan bukti situs down. Firman perlu memeriksa HTTPS/sertifikat langsung di browser sebelum autentikasi.

**Fingerprint repositori (bukan bukti build live):**
- `develop@a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5` `dist/index.html`: judul `Framecraft`, blob SHA `67b248b0ae6790a3580e2dbb922c7e4444603739`; berisi Account UI #119 dan perubahan #126. Ini fingerprint repo, bukan bukti build live.
- `v8/voice-provider-status.js`: blob SHA `8b2d067cd7beab8058d6b1a752eb3130b854b9b0`, berisi fallback #123.
- README/manifest #114 masih dipatok ke baseline lama `develop@5e3d0b8`; jangan menganggap manifest itu memuat artefak #119/#123 terbaru.
- `deploy/cpanel/public_html/.htaccess` masih membiarkan redirect HTTP→HTTPS dikomentari sampai sertifikat AutoSSL valid diverifikasi langsung.

**Status gate:** pada current `develop@a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`, `server/v9/provider-config.php` menetapkan Backend, Paid API, Provider, dan Google OAuth semuanya `false`. Tidak ada migrasi, email nyata, aktivasi, deploy, atau pembayaran. NO NOSE tetap `REVIEW_REQUIRED`.

> **Penting:** judul tab `V5 RC.6.6` yang dilaporkan Firman (belum terverifikasi ulang oleh Scans) berbeda dari judul `Framecraft` pada artefak repositori terkini `develop@a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`; keduanya tidak membuktikan fingerprint build yang benar-benar terpasang. Domain yang dilaporkan dapat dibuka bukan bukti bahwa file terbaru telah dipasang, HTTPS valid, API/backend aktif, atau login/suara sudah berfungsi. Jangan upload berdasarkan asumsi; pemasangan ulang artefak terbaru memerlukan paket yang sesuai dan keputusan terpisah Firman.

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

- Pada current `develop@a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`, `index.html` berjudul `Framecraft` (blob SHA `2dc6d5c97d7e4f4d9d790659d0989fe7eedf2f95`); ini file sumber, bukan otomatis paket upload.
- `dist/index.html` di current `develop@a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5` berjudul `Framecraft`, blob SHA `67b248b0ae6790a3580e2dbb922c7e4444603739`; isinya mencakup UI Akun #119 dan perubahan #126, memakai referensi relatif ke aset. Ini fingerprint repo, bukan identitas build live.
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
6. Residual keamanan #118/#120 harus ditutup dengan perbaikan dan review exact-HEAD. Risk acceptance tertulis Firman, jika dipertimbangkan untuk residual terpisah ini, hanya mencatat disposisi risiko residual dan **tidak dapat melewati, menggantikan, atau menurunkan gate NO NOSE = REVIEW_REQUIRED**: limiter #118 belum punya batas agregat IP-only/global; resend #120 hanya cooldown 5 menit per akun, belum memakai limiter IP/global; urutan lock resend/verify berlawanan dan belum ada bukti MySQL concurrency resend/verify.
7. Jessica dan Beaked meninjau bukti perbaikan/risk disposition pada exact HEAD.
8. Firman memberi keputusan eksplisit untuk mempertimbangkan aktivasi backend.
9. **Hanya setelah semua langkah di atas lulus dan ada persetujuan Firman**, aktivasi backend dilakukan melalui perubahan source terpisah yang ditinjau dan disetujui. Perubahan itu hanya boleh mengubah `FRAMECRAFT_V9_BACKEND_ENABLED` menjadi `true`.
10. `FRAMECRAFT_V9_PAID_API_ENABLED` dan `FRAMECRAFT_V9_PROVIDER_ENABLED` harus tetap `false`. Paid API dan Provider tidak ikut diaktifkan.

Checklist gate backend:

- [ ] Database dan seluruh tabel terverifikasi.
- [ ] Environment variable dan koneksi database terverifikasi.
- [ ] HTTPS/SSL, versi PHP, PDO MySQL, routing API, dan perlindungan `server/v9/` terverifikasi.
- [ ] `FC_EMAIL_FROM` dan mail transport terbukti berfungsi melalui tes yang disetujui.
- [ ] Residual #118/#120 ditutup dan ditinjau Jessica/Beaked; risk acceptance residual tidak dapat melewati NO NOSE atau mengubah status REVIEW_REQUIRED.
- [ ] Ada keputusan eksplisit Firman.
- [ ] Perubahan aktivasi ditinjau dan disetujui secara terpisah.
- [ ] Backend tetap OFF sampai seluruh syarat di atas terpenuhi.
- [ ] Paid API tetap OFF (`false`).
- [ ] Provider tetap OFF (`false`).

Panduan ini tidak mengubah konstanta, tidak menyalakan backend, dan tidak melakukan deploy. Saat backend masih OFF, respons API `BACKEND_DISABLED` adalah tanda bahwa gate masih menutup akses, bukan instruksi untuk melewatinya. Residual keamanan #118/#120 di atas adalah blocker tambahan; CI hijau untuk fitur lain tidak menutupnya.

## 5. Preview suara dan status provider

**PR #117 — MERGED 06:26:23 WIB** (merge `71efea1`): preview menggunakan `window.speechSynthesis` dan `SpeechSynthesisUtterance` setelah klik pengguna.

**PR #123 — MERGED 08:15:56 WIB** (merge `22094ea`, sudah ada di develop) adalah riwayat implementasi fallback bahasa Indonesia. Perilaku pemilihan browser-default/non-local dari PR tersebut **bukan kebijakan yang berlaku sekarang dan tidak boleh direkomendasikan** karena browser dapat menggunakan layanan jaringan untuk voice non-lokal.

**Kebijakan suara saat ini — PR #128 + #131 (local-only, fail-closed):**
- Preview hanya boleh berbicara setelah pengguna memberi consent eksplisit. Checkbox consent **tidak dicentang secara default**; mute atau klik Play saja bukan consent.
- Pilih hanya voice bahasa Indonesia yang memenuhi `localService === true`; prioritaskan `id-ID` di antara kandidat lokal yang memenuhi syarat.
- Tolak voice dengan `localService !== true`, nilai tidak diketahui/undefined, remote, non-local, atau browser-default. Jangan melakukan fallback diam-diam.
- Jika tidak ada voice lokal Indonesia yang memenuhi syarat, jangan berbicara; tampilkan status tidak tersedia dan biarkan preview senyap.
- Saat halaman memasuki `pagehide`, cabut consent dan batalkan speech yang masih berjalan. Pengguna harus memberi consent lagi sebelum playback berikutnya.
- Jalur ini menggunakan Web Speech API browser dengan batas local-only tersebut; bukan Framecraft Provider, Paid API, atau pengiriman narasi ke provider Framecraft. Jangan menambahkan kunci di browser.

**Status pemasangan live:** menurut laporan Firman, perubahan #123 belum dipasang/diunggah ulang ke hosting setelah merge. Karena itu, meskipun `64.saiba.id` dapat dibuka, jangan mengklaim perilaku suara terbaru tersedia di situs live atau audio sudah terdengar. File repo adalah fingerprint repositori, bukan bukti file telah terpasang di hosting.

Status provider `Suara: unavailable/not connected` atau `disabled/not_connected` berbeda dari preview browser-native. Provider Framecraft tetap hard-disabled. Tes mock/CI bukan bukti audio akustik nyata atau verifikasi perangkat/browser nyata. NO NOSE tetap `REVIEW_REQUIRED`.

Jika preview tidak bersuara setelah artefak yang sesuai benar-benar dipasang dan disetujui:
1. Pastikan browser mendukung `speechSynthesis` dan `SpeechSynthesisUtterance`.
2. Tunggu daftar voice termuat (`voiceschanged` bila diperlukan).
3. Pastikan tersedia voice Indonesia dengan `localService === true`; jika tidak ada, preview memang harus tetap senyap—jangan pilih voice default/non-local.
4. Pastikan consent eksplisit sudah diberikan dan preview dimulai melalui klik/tap pengguna; jangan mengandalkan autoplay.
5. Periksa volume tab, perangkat, dan output audio.

Provider Framecraft tetap hard-disabled: `v8/voice-provider.js` mengembalikan status `disabled / not_connected` dan `audio: null`. Backend, Paid API, dan Provider tetap `false`. Jangan mengaktifkan provider berbayar sebagai jalan pintas.

## 6. Tes registrasi, login, dan sesi

Tes live **belum boleh dijalankan**. Backend tetap OFF. Domain dilaporkan dapat dibuka, tetapi HTTPS/SSL harus diperiksa langsung sebelum autentikasi; jangan mencoba login, registrasi, mengirim email nyata, atau membuat sesi.

Status implementasi GitHub:
- **#120 Email verification API:** MERGED 08:15:20 WIB (merge `363fb449`). Registrasi baru masuk status `pending_verification`; token sekali pakai berlaku 24 jam, hanya hash token yang disimpan, dan resend memiliki cooldown 5 menit. Email memakai PHP native `mail()` hanya di balik backend gate ON dan konfigurasi server `FC_EMAIL_FROM`; QA memakai fake sender. Tidak ada email nyata yang dikirim dalam pekerjaan ini.
- **#119 Account UI:** MERGED 08:17:59 WIB (merge `0c29b406`, ancestor dari `develop@3756a0b6ba09b05bba88e320c8e5fed283be6ea6`). Source tombol/dialog Akun sudah ada di develop; pemasangannya pada situs live belum dikonfirmasi. UI mewajibkan HTTPS dan status API yang valid; backend OFF berarti form tidak aktif/fail-closed.
- **#122 Google sign-in:** MERGED 11:52:07 WIB; pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`, merge commit #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868` (ancestor dari develop saat recheck ini `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`). Exact pre-merge CI 20/20 check-runs PASS; Actions 14/14 pull_request + 1/1 push PASS. Callback 120/600, start 10/900; cleanup CLI bounded included, cron not live. Merge belum membuktikan pemasangan atau aktivasi di situs live.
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
11. **Google sign-in:** MERGED 11:52:07 WIB; pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`, merge commit #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868`; develop saat recheck ini `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5` adalah 35 commits ahead / 0 behind dari merge #122. 19 files, 54 commits, 54 ahead / 0 behind terhadap base lama. Exact pre-merge CI 20/20 check-runs PASS; Actions 14/14 pull_request + 1/1 push PASS. Callback 120/600, start 10/900; cleanup CLI bounded termasuk, cron belum live. Tidak berarti sudah deploy/live-tested.

Firman sudah login sendiri ke cPanel. Saya tidak mengakses cPanel dan tidak meminta atau menangani kredensial. Jangan mengirim password database, session secret, cookie, atau kredensial cPanel ke GitHub atau chat.


## 8. Login Google — persiapan saja, belum boleh dikonfigurasi

**Status merge #122 (15 Desember 2026, 11:52:07 WIB):**

- PR #122: **CLOSED / MERGED oleh Firman**; branch `feat/v10-google-oauth` → `develop`.
- Exact HEAD sebelum merge: `82c1822278bdfb06857da4752fd92b84c981af8e`; merge commit #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868`; develop setelah merge #125 `3756a0b6ba09b05bba88e320c8e5fed283be6ea6` (26 commits ahead / 0 behind dari merge #122 pada saat itu); setelah #126 merge, current develop `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5` menjadi 35 commits ahead / 0 behind dari merge #122. Base sebelum merge `develop@c788f563d15a317fea76922a28e7a992d24dc020`; 19 files, 54 commits, 54 ahead / 0 behind terhadap base tersebut.
- CI pada exact pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`: **20/20 check-runs SUCCESS**; Actions **14/14 pull_request + 1/1 push SUCCESS**.
- Callback IP budget 120/600 detik dan start IP budget 10/900 detik tetap terpisah. Cleanup OAuth bounded CLI ikut masuk ke merge; cron belum dikonfigurasi.
- Komentar Jessica HOLD `706279...` dan Beaked PASS scoped `6b5405...` tetap merupakan review pada SHA lama, bukan full-head review atas `82c1822278bdfb06857da4752fd92b84c981af8e`. Catatan ini tidak mengubah fakta bahwa Firman telah merge; gate produksi/live tetap terpisah.
- Pada current `develop@a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`, Backend, Paid API, Provider, dan Google OAuth semuanya **false/OFF**. Tidak ada migrasi produksi, email nyata, konfigurasi kredensial, cron live, deploy, atau aktivasi. NO NOSE tetap `REVIEW_REQUIRED`.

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

1. **PR #126** sudah CLOSED / MERGED oleh Firman pada 15:47:07 WIB; exact PR HEAD `498b6625335d7483f8c9e70e44245821f36c59d2`, merge commit/current develop `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`. Exact-head CI 17/17 check-runs dan 12/12 Actions `pull_request` SUCCESS. Merge ini tidak mengaktifkan backend/OAuth, tidak deploy, dan tidak menutup NO NOSE atau residual #118/#120.
2. **PR #128** tetap OPEN / DRAFT / NOT MERGED, exact HEAD `4bc3d2c8971b9bda473fde45cf7593921395e2b9`; Robert FREEZE, Jessica PASS scoped, Beaked AMAN scoped, Scans COCOK. Exact-head CI 16/16 check-runs dan 11/11 Actions `pull_request` SUCCESS; V8-5 38/38 tests PASS. PR base metadata masih `3756a0b...`; current develop `a3fe53d...`; compare 11 ahead / 9 behind. Consent default-deny + local-only voice tetap candidate branch, belum live. Jangan rebase/merge tanpa keputusan Firman.
3. **PR #131** tetap OPEN / DRAFT / NOT MERGED, exact HEAD `7500e349583e29a9a17ad91b16e4aa71140458ae`, base #128 exact `4bc3d2c...`; Robert FREEZE, Jessica PASS scoped (39/39), Beaked AMAN scoped, Scans COCOK. Exact check-run 1/1 dan Actions `push` 1/1 SUCCESS; Actions `pull_request` 0. Compare current develop 14 ahead / 9 behind. Pagehide test memakai mocked speech synthesis, bukan sertifikasi perangkat nyata. Jangan rebase/merge tanpa keputusan Firman.
4. **PR #127** adalah parent dokumentasi. Sebelum snapshot kedua ini HEAD `39ce22d179ca81563e5dc91551ef1be22139780b`; current develop `a3fe53d...`; compare 6 ahead / 9 behind, merge-base `3756a0b...`. Snapshot ini mencatat merge #126 dan fingerprint develop terbaru. PR tetap OPEN/DRAFT; setelah commit ini exact-HEAD CI dan reviewer re-pin harus diverifikasi, lalu FREEZE pada SHA baru. Base drift tetap blocker untuk merge; jangan rebase/merge tanpa keputusan Firman.
5. **PR #133** adalah child dokumentasi di atas branch #127. Child HEAD `a5bec4ce529285268a651971731b026b41139a9a`; PR base metadata `b16f4247...`, parent branch sebelum snapshot kedua `39ce22d...`; branch names DIVERGED; exact ahead/behind is intentionally not frozen in this snapshot and must be recomputed from live refs before any restack, mergeable false/dirty. Isi dokumen dan workflow child masih menguji parent pin `4ab5f5a...`; existing push CI 1/1 hanya memvalidasi assertion lama. **Jangan restack #133 sebelum #127 FREEZE + re-gate**; setelah itu re-pin base/diff, sync pin parent di file dan workflow, jalankan exact-HEAD CI dan reviewer re-review. Parent snapshot commit ini akan memajukan branch #127 lagi, jadi hitung ulang divergence sebelum restack.
6. Residual #118/#120 tetap HOLD sebagai gate terpisah sebelum aktivasi backend/auth; scoped PASS PR lain tidak berarti full production/auth acceptance sudah lulus. Positive Google-link success hanya boleh dinyatakan berdasarkan konfirmasi server-authoritative.
7. CI hijau dan QA scoped PASS bukan izin merge/mark-ready. Keputusan merge setiap PR tetap milik Firman.
8. Sesudah merge dan persetujuan terpisah Firman, cocokkan ulang dist/manifest terhadap develop terbaru; verifikasi HTTPS/TLS dan fingerprint live secara langsung. Upload/deploy adalah tindakan terpisah.
9. Backend, Paid API, Provider, Payment, dan Google OAuth tetap OFF. Secret/kunci hanya pada server environment, tidak di browser/chat.

### Yang harus dilakukan Firman nanti — jangan dilakukan sekarang

1. PR #126 sudah MERGED oleh Firman 15:47:07 WIB pada exact HEAD `498b6625335d7483f8c9e70e44245821f36c59d2` (merge/current develop `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`). Merge bukan deploy/aktivasi. NO NOSE tetap REVIEW_REQUIRED dan residual #118/#120 tetap gate terpisah; jangan menyalakan Backend/OAuth.
2. Setelah seluruh callback/HTTPS/security gates lulus dan ada persetujuan eksplisit Firman, Firman sendiri dapat menyiapkan OAuth Client ID tipe **Web application** di Google Cloud serta mendaftarkan redirect URI final. Jangan lakukan tahap ini sekarang.
3. Simpan `FC_GOOGLE_CLIENT_ID` dan `FC_GOOGLE_CLIENT_SECRET` hanya pada server environment/PHP hosting. Firman mengelola nilainya sendiri; jangan meminta atau mengirim kunci/kredensial ke tim.

### Status OFF dan checklist

Pada current `develop@a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`, `server/v9/provider-config.php` menetapkan Backend, Paid API, Provider, dan Google OAuth `false`. Jangan menyalakan flag atau menjalankan migration `server/v9/google-oauth-migration.sql`.

- [x] CI #122 exact pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`: 20/20 check-runs SUCCESS; Actions 14/14 pull_request + 1/1 push SUCCESS.
exact HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`
- [x] Source fix schema tetap ada: canonical `VARCHAR(32)`, upgrade migration dari `VARCHAR(16)`, strict-mode same-session fixture (3 allowed / 1 limited) dan migration round-trip; file schema/migration/fixture tidak berubah pada enam commit terakhir. Jangan jalankan migration produksi tanpa izin Firman.
- [ ] Cron expiry cleanup OAuth server-side cPanel dijadwalkan setiap 5 menit; PHP CLI binary dan absolute script path diverifikasi; exit status/output dimonitor. Expected `SKIPPED: V9 backend or Google OAuth is disabled; no database connection opened.` dengan exit code `0` saat production flags OFF membuktikan invocation saja, bukan purge. Uji purge nyata hanya pada isolated disposable test environment/database; jangan pernah menyalakan production flags untuk pengujian. Wajib sebelum aktivasi Google OAuth; **jangan konfigurasi sekarang**.
- [ ] HTTPS/SSL valid dan build live dicocokkan dengan artefak repositori.
- [ ] Keputusan merge dan deploy diberikan Firman secara terpisah.
- [ ] Backend/OAuth baru dipertimbangkan setelah semua gate di atas; Paid API dan Provider tetap OFF.

Tidak ada Google Client ID/Secret yang dikonfigurasi atau dibagikan sebagai bagian pekerjaan ini; konfigurasi hosting belum diverifikasi. Tidak ada migrasi, panggilan Google nyata, atau callback live. **Jangan membuat OAuth client, mengisi kunci, atau mencoba login sekarang.** NO NOSE tetap `REVIEW_REQUIRED`.
## Batas pekerjaan dokumen ini

Pembaruan ini hanya menyentuh PR draft #127 pada satu file, `docs/v10-installation.md`. Pre-check live: PR #127 OPEN/DRAFT, HEAD `55f61066cb81e596f28ded9c349cf2b953cc3325`; base branch `develop` metadata `3756a0b6ba09b05bba88e320c8e5fed283be6ea6`; develop live `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`. Branch sebelum sinkronisasi diverged **10 ahead / 9 behind** dari develop, merge-base `3756a0b...`. Commit sinkronisasi menggabungkan develop live sebagai parent pertama dan mempertahankan perubahan dokumen #127; tidak ada file source/runtime atau file PR lain yang diubah.

Teks gate menegaskan NO NOSE = **REVIEW_REQUIRED**, fail-closed, dan tidak dapat di-waive atau dilewati dengan risk acceptance. Risk acceptance residual #118/#120 tidak mengubah gate NO NOSE. PR #133 dan PR lain tidak disentuh; tidak ada perubahan pada branch, body, atau metadata PR lain.

Pembaruan ini tidak mengubah aplikasi, backend, konfigurasi hosting, database, secret, upload, deploy, pembayaran, atau aktivasi. Backend, Paid API, Provider, Payment, dan Google OAuth tetap OFF; secret/kunci server-side only. PR #127 tetap OPEN/DRAFT/HOLD; exact HEAD hasil sinkronisasi dan CI harus diverifikasi dari GitHub setelah commit. Tidak mark-ready atau merge; merge/deploy/aktivasi tetap keputusan Firman.