# Panduan instalasi Framecraft — rilis V10 (DRAFT)

**Status dokumen:** panduan langkah-langkah untuk Firman. Dokumen ini bukan persetujuan deploy atau aktivasi dan tidak mengubah konfigurasi produksi.

**Status pembaruan (15 Desember 2026, sekitar 08:18 WIB):** `develop` = `0c29b4068a039ba2a45eac37ed0336d59a145176` (merge #119).

**Merge terkonfirmasi oleh Firman:**
- PR #114 — MERGED 07:51:51 WIB; merge `49c64f2` (persiapan paket statis cPanel; bukan upload/deploy).
- PR #121 — MERGED 07:52:08 WIB; merge `aa2fda5` (panduan Google saja; bukan implementasi OAuth).
- PR #118 — MERGED 07:52:25 WIB; merge `9dd077d` (rate limit).
- PR #120 — MERGED 08:15:20 WIB; merge `363fb449` (email verification API).
- PR #123 — MERGED 08:15:56 WIB; merge `22094ea` (fallback suara browser Indonesia).
- PR #119 — MERGED 08:17:59 WIB; merge / develop HEAD `0c29b406` (Account UI).

Merge bukan bukti deploy.

**PR implementasi yang masih terbuka:**
- [#122 Google OAuth](https://github.com/firmanbijak/Framecraftmotion/pull/122) — OPEN / READY (`draft=false`), HEAD `92e3ff58b0ad8a4adbfca9a5ef88deb86778c9b5`, base `develop@0c29b406`, 13 file, exact-HEAD checks **2/2 SUCCESS**, tetapi GitHub `mergeable=false / dirty`. Ada konflik yang harus diselesaikan dan diverifikasi ulang; jangan merge berdasarkan CI hijau saja.

**PR panduan ini:**
- [#124 — Sync installation guide with latest merge state](https://github.com/firmanbijak/Framecraftmotion/pull/124) tetap OPEN / DRAFT; branch `docs/v10-install-guide-merge-sync-20261215`, HEAD `f48a9250d61caadae796c36e0b733de543c604b0`, base ref `develop` dengan pin awal `9dd077d`, satu file `docs/v10-installation.md`, exact-HEAD CI **1/1 SUCCESS**, GitHub mergeable clean.
- Perbandingan terhadap develop terbaru `0c29b406`: branch #124 **2 ahead / 30 behind**. Tetap draft; sinkronisasi dan recheck diperlukan sebelum keputusan merge.

PR #120, #123, dan #119 sudah selesai sesuai urutan kerja yang berjalan. #122 masih tersisa, tetapi status dirty/conflict mencegah merge. Tidak ada merge oleh Scans.

**Laporan live terakhir dari Firman (sekitar 07:27 WIB):** HTTP `64.saiba.id` dilaporkan terbuka sebagai situs statis berlabel Framecraft Studio V5 RC.6.6; status suara `Suara: status unavailable · not connected`; HTTPS belum berhasil dimuat.

**Pemeriksaan ulang Scans (setelah 08:06 WIB):** dicoba membuka `http://64.saiba.id/` dan `https://64.saiba.id/`; keduanya tidak berhasil diambil. `curl` gagal resolusi DNS untuk domain itu dan juga domain kontrol `example.com`. Ini membuktikan keterbatasan resolver/jaringan lingkungan pemeriksaan, **bukan** bahwa domain pasti down atau DNS/SSL rusak. Tidak ada HTTP status, redirect, header, body, TLS handshake, atau sertifikat live yang berhasil dibaca. HTTPS/SSL dan build aktual di hosting tetap **UNVERIFIED**.

**Fingerprint repositori saat ini (bukan bukti build live):**
- `develop@0c29b406` `dist/index.html`: judul `Framecraft`, 1.084.138 byte, blob SHA `2f35fb6652fc7c0f189828c6f8910ac0513e0118`; berisi UI tombol Akun dari #119 dan belum berisi tombol Google dari #122.
- `v8/voice-provider-status.js`: blob SHA `8b2d067cd7beab8058d6b1a752eb3130b854b9b0`, berisi fallback #123.
- `deploy/cpanel/public_html/.htaccess`: blob SHA `4809099bf59116dfda3299ff24b157b5c9ee0aea`; redirect HTTP→HTTPS masih dikomentari sampai sertifikat AutoSSL valid diverifikasi melalui browser nyata.
- README/manifest #114 masih dipatok ke baseline lama `develop@5e3d0b8`; baseline `dist/index.html` SHA `ba01fd4ad86663df256fa62a564569c8a7f5f776` dan voice status SHA `7257c24a18089c56102850c5a9dbe13d47ca7932` sudah berbeda dari artefak develop sekarang. Manifest #114 **bukan paket terbaru yang sudah diverifikasi** setelah #119/#123. Jangan menganggapnya sudah memuat UI Akun atau fallback Indonesia terbaru; tidak ada upload/deploy.

**Status gate:** `server/v9/provider-config.php` pada develop menetapkan Backend, Paid API, dan Provider semuanya `false`. Tidak ada migrasi, email nyata, aktivasi, deploy, atau pembayaran. NO NOSE tetap `REVIEW_REQUIRED`.

**Basis pemeriksaan repositori:** branch `develop` HEAD `9dd077d1dc636ffef29684f3a62ffb45729c823a` (15 Desember 2026).

> **Penting:** pada develop terbaru, `dist/index.html` sudah berubah setelah merge #119 dan `v8/voice-provider-status.js` berubah setelah merge #123. README/manifest #114 masih mematok baseline lama `develop@5e3d0b8`, sehingga tidak boleh dianggap paket statis terbaru. Manifest itu juga bukan paket backend V10, persetujuan rilis penuh, atau bukti upload/deploy. Jangan upload berdasarkan asumsi; paket statis terbaru perlu manifest yang disegarkan dan persetujuan terpisah Firman. Redirect HTTPS di `.htaccess` tetap dikomentari sampai SSL valid dibuktikan. Halaman `dist/` memakai aset relatif, bukan HTML mandiri.

## 0. Yang sudah diketahui dan yang perlu dicek

**Sudah diketahui:**

- Domain aplikasi: `64.saiba.id`.
- Situs statis sudah diunggah dan dapat dibuka — berdasarkan laporan Firman.
- Firman sudah login sendiri ke cPanel. Panduan ini tidak meminta atau menangani kredensial dan tidak mengakses cPanel.

**Belum diverifikasi; Firman periksa sendiri melalui cPanel atau alat hosting terkait:**

- Detail penyedia/paket hosting, jenis web server, dan fitur hosting selain fakta bahwa akses cPanel tersedia.
- Document root untuk `64.saiba.id`.
- Record DNS dan target hosting yang dituju. Situs dapat dibuka, tetapi record/target DNS belum diperiksa.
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
- [ ] Firman memeriksa dan menguji HTTPS/SSL secara langsung. Pada pemeriksaan Firman, HTTPS belum berhasil dimuat; jangan menganggap SSL aktif.
- [ ] Paket backend/API dan manifest berkas produksi V10 dipastikan benar sebelum ada upload backend tambahan.

Catatan struktur repositori:

- Pada `develop@9dd077d`, `index.html` berjudul `Framecraft` (blob SHA `2dc6d5c97d7e4f4d9d790659d0989fe7eedf2f95`); ini file sumber, bukan otomatis paket upload.
- `dist/index.html` di develop terbaru berjudul `Framecraft`, 1.084.138 byte, blob SHA `2f35fb6652fc7c0f189828c6f8910ac0513e0118`; isinya mencakup UI Akun #119 dan memakai referensi relatif ke aset. Ini fingerprint repo, bukan identitas build live.
- Manifest #114 masih mematok dist lama SHA `ba01fd4ad86663df256fa62a564569c8a7f5f776`; file voice status di manifest baseline juga berbeda dari develop sesudah #123. Jangan menganggap manifest empat file #114 sudah membawa UI Akun/fallback Indonesia terbaru.
- Laporan live Firman yang menyebut V5 RC.6.6 belum dapat dicocokkan dengan fingerprint develop karena isi situs live tidak berhasil diambil saat recheck.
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

**PR #123 — MERGED 08:15:56 WIB** (merge `22094ea`, sekarang ada di develop): fallback bahasa Indonesia memilih voice lokal `id-ID` terlebih dahulu, lalu voice `id-ID` lain, lalu voice Indonesia lain. Jika tidak tersedia, browser menentukan voice default dengan bahasa yang diminta `id-ID`. Voice non-lokal/default mungkin memakai layanan jaringan yang dikelola browser. Ini bukan panggilan Framecraft Provider, bukan Paid API, dan tidak memakai kunci provider Framecraft. Blob file terbaru `v8/voice-provider-status.js` adalah `8b2d067cd7beab8058d6b1a752eb3130b854b9b0`.

**Batas live:** laporan Firman sekitar 07:27 WIB masih menunjukkan `Suara: status unavailable · not connected`. Recheck Scans tidak berhasil mengambil halaman live, sehingga tidak ada bukti build #123 sudah terunggah atau preview benar-benar bersuara di domain. Merge #123 bukan bukti deploy. CI browser/mock bukan bukti audio akustik nyata. NO NOSE tetap `REVIEW_REQUIRED`.

Jika preview tidak bersuara, periksa:
1. Browser mendukung `speechSynthesis` dan `SpeechSynthesisUtterance`.
2. Daftar voice browser sudah termuat; tunggu `voiceschanged` bila daftar awal kosong.
3. Bahasa narasi dan voice yang dipilih sesuai. Fallback non-lokal/default dapat memakai layanan jaringan yang dikelola browser.
4. Volume tab, volume perangkat, dan output audio.
5. Preview dimulai melalui klik/tap pengguna; jangan mengandalkan autoplay.

Provider Framecraft tetap hard-disabled: `v8/voice-provider.js` mengembalikan status `disabled / not_connected` dan `audio: null`. Backend, Paid API, dan Provider tetap `false`. Jangan mengaktifkan provider berbayar sebagai jalan pintas.

## 6. Tes registrasi, login, dan sesi

Tes live **belum boleh dijalankan**. Backend tetap OFF dan HTTPS belum terverifikasi. Jangan mencoba login, registrasi, mengirim email nyata, atau membuat sesi.

Status implementasi GitHub:
- **#120 Email verification API:** MERGED 08:15:20 WIB (merge `363fb449`). Registrasi baru masuk status `pending_verification`; token sekali pakai berlaku 24 jam, hanya hash token yang disimpan, dan resend memiliki cooldown 5 menit. Email memakai PHP native `mail()` hanya di balik backend gate ON dan konfigurasi server `FC_EMAIL_FROM`; QA memakai fake sender. Tidak ada email nyata yang dikirim dalam pekerjaan ini.
- **#119 Account UI:** MERGED 08:17:59 WIB (merge/develop `0c29b406`). Tombol/dialog Akun sudah ada di develop, tetapi belum terbukti di situs live.
- **#122 Google sign-in:** OPEN / READY (`draft=false`), HEAD `92e3ff58b0ad8a4adbfca9a5ef88deb86778c9b5`, base `develop@0c29b406`, 13 file, checks **2/2 SUCCESS**, tetapi GitHub menyatakan `mergeable=false / dirty`. Belum merged/deployed; konflik harus diselesaikan dan diuji ulang.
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
4. Google sign-in belum boleh diuji: PR #122 belum merged dan status mergeability masih dirty.
5. Jika backend OFF/tidak tersedia, HTTPS belum aktif, atau status tidak dapat diverifikasi, status harus tetap nonaktif/gagal-tertutup. Jangan membuat akun uji live sekarang.

Checklist tes API dan UI:

- [ ] Registrasi menghasilkan HTTP 202 generik `verification_pending` tanpa sesi.
- [ ] Email uji diterima dan token verifikasi valid; token tidak dapat dipakai dua kali.
- [ ] Verifikasi token menghasilkan HTTP 200 `verified`.
- [ ] Login setelah verifikasi menghasilkan HTTP 200 dan cookie sesi aman.
- [ ] `GET /api/v9/me` menghasilkan HTTP 200 untuk sesi yang sama.
- [ ] Dialog Akun #119 diuji hanya setelah merge/deploy yang disetujui, HTTPS valid, dan backend ON dengan izin Firman.
- [ ] Google sign-in #122 diuji hanya setelah konflik diselesaikan, PR di-merge, deploy disetujui, HTTPS valid, dan backend/OAuth dikonfigurasi oleh Firman.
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

Perintah berikut tetap merupakan tes **endpoint API** memakai `curl`, terpisah dari tes dialog. Jalankan hanya setelah gate backend/HTTPS di atas disetujui dan terpenuhi.

Gunakan akun uji. Registrasi menerima tepat dua field JSON: `email` dan `password`. Password harus 12–72 byte.

**A. Registrasi**

```sh
curl -i -H 'Content-Type: application/json' -H 'Origin: https://64.saiba.id' --data '{"email":"[EMAIL]","password":"[PASSWORD]"}' 'https://64.saiba.id/api/v9/register'
```

Berhasil jika respons HTTP `201` dan JSON berisi `"ok": true`, data user, serta membership tier `free`.

**B. Login dan simpan cookie sesi**

```sh
curl -i -c cookies.txt -H 'Content-Type: application/json' -H 'Origin: https://64.saiba.id' --data '{"email":"[EMAIL]","password":"[PASSWORD]"}' 'https://64.saiba.id/api/v9/login'
```

Berhasil jika respons HTTP `200`, JSON berisi `"ok": true`, user, membership, `csrfToken`, dan cookie `__Host-fc_session`. Cookie harus memiliki atribut Secure, HttpOnly, SameSite=Strict, dan Path=/.

**C. Periksa sesi login**

```sh
curl -i -b cookies.txt 'https://64.saiba.id/api/v9/me'
```

Berhasil jika respons HTTP `200` dan JSON berisi `"ok": true`, user yang sama, serta membership. Jika cookie tidak ada atau sesi kedaluwarsa, hasil yang diharapkan adalah `UNAUTHENTICATED`.

**D. Uji dialog Akun (hanya setelah syarat merge/deploy/HTTPS/backend ON di atas terpenuhi)**

1. Buka tombol **Akun** pada halaman yang sudah memakai artefak hasil merge PR #119.
2. Pilih **Daftar**, isi email uji dan kata sandi sesuai syarat, lalu kirim. Dialog hanya boleh menyatakan pendaftaran berhasil jika API benar-benar mengembalikan respons sukses yang diharapkan.
3. Pilih **Masuk**, gunakan akun uji, lalu pastikan sesi hanya ditampilkan aktif setelah respons API valid; uji **Keluar** dan pastikan sesi dicabut.
4. Jika backend OFF/tidak tersedia, HTTPS belum aktif, atau status tidak dapat diverifikasi, status harus tetap nonaktif/gagal-tertutup. Jangan membuat akun uji live sekarang.

Checklist tes API dan UI:

- [ ] Registrasi endpoint API menghasilkan HTTP 201.
- [ ] Login endpoint API menghasilkan HTTP 200 dan cookie sesi aman.
- [ ] `GET /api/v9/me` menghasilkan HTTP 200 untuk sesi yang sama.
- [ ] Dialog email/password PR #119 dan tombol Google PR #122 diuji hanya setelah merge/deploy yang disetujui, HTTPS valid, dan backend ON dengan izin Firman.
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
| HTTP 409 `EMAIL_UNAVAILABLE` | Email akun uji sudah terdaftar; gunakan email uji lain. |
| HTTP 401 `INVALID_CREDENTIALS` | Email atau password login salah, atau akun tidak aktif. |
| HTTP 401 `UNAUTHENTICATED` | Cookie sesi tidak ada, tidak valid, atau sudah kedaluwarsa. |
| HTTP 503 `SESSION_COOKIE_UNAVAILABLE` | Server gagal memasang cookie sesi; periksa dukungan cookie HTTPS pada hosting. |
| HTTP 404 / `NOT_FOUND` | Route API tidak ditemukan. Periksa aturan rewrite untuk `api/v9/` dan lokasi berkas API. |

## 7. Yang masih belum diketahui / perlu diverifikasi Firman

1. **Hosting:** penyedia, paket, jenis web server, dan fitur selain akses cPanel.
2. **Document root:** lokasi folder web untuk `64.saiba.id`.
3. **DNS:** record dan target yang dipakai. Situs statis sudah dapat dibuka, tetapi record/target DNS belum diperiksa.
4. **HTTPS/SSL:** sertifikat dan HTTPS benar-benar aktif dan valid atau belum.
5. **Runtime:** PHP 8.1+, PDO MySQL, MySQL/InnoDB, environment variable PHP, rewrite API, dan aturan deny untuk `server/v9/`.
6. **Database:** `[DB_HOST]`, `[DB_NAME]`, `[DB_USER]`, database/tabel, dan hak akses pengguna belum diverifikasi.
7. **Environment:** kelima variabel sudah diatur dan terbaca PHP atau belum; koneksi database belum diuji.
8. **Backend di hosting:** keberadaan dan kelengkapan seluruh berkas backend/API V9 di hosting belum diverifikasi. Situs statis yang terbuka bukan bukti backend terpasang.
9. **Aktivasi dan login:** backend masih OFF; registrasi, login, `/api/v9/me`, dan Google callback belum diuji live.
10. **UI login:** PR #119 (email/password) dan PR #122 (Google sign-in) masih DRAFT, belum merged/deployed. Keberadaan dan hasil uji keduanya pada situs live belum terverifikasi; tes API `curl` bukan pengujian UI.

Firman sudah login sendiri ke cPanel. Saya tidak mengakses cPanel dan tidak meminta atau menangani kredensial. Jangan mengirim password database, session secret, cookie, atau kredensial cPanel ke GitHub atau chat.


## 8. Login Google — Firman membuat kunci sendiri

**Status saat diperiksa (15 Desember 2026, 08:00 WIB):** PR #121 yang menambahkan panduan Google sudah MERGED 07:52:08 WIB (merge commit `aa2fda5`), tetapi isinya dokumentasi saja. Implementasi OAuth berada di PR #122 yang masih OPEN / DRAFT / NOT MERGED / NOT DEPLOYED; exact HEAD `92e3ff58b0ad8a4adbfca9a5ef88deb86778c9b5`, base `feat/v10-auth-ui` pada HEAD #119 `665490e`, 13 file, 2/2 check-runs SUCCESS. Ini bukti CI draft, bukan bukti Google login tersedia atau sudah diuji live.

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

Catatan perilaku: identitas Google baru yang terverifikasi akan mendapat akun Free. Akun password yang sudah ada tidak otomatis ditautkan hanya karena email sama; kode mengembalikan kondisi `GOOGLE_ACCOUNT_LINK_REQUIRED` tanpa membuat sesi.

### Checklist singkat

- [ ] HTTPS/SSL `https://64.saiba.id` diverifikasi valid sebelum OAuth diuji.
- [ ] Google Cloud Web application client disiapkan dengan callback URI yang persis.
- [ ] Environment variable disimpan di server saja; Client Secret tidak pernah masuk browser/chat/GitHub.
- [ ] PR #122 mendapat review dan keputusan merge Firman, lalu artefak disetujui untuk deploy.
- [ ] Backend diaktifkan hanya melalui keputusan terpisah Firman; Paid API dan Provider tetap OFF.
- [ ] Uji callback nyata baru dilakukan setelah seluruh syarat di atas terpenuhi.

## Batas pekerjaan dokumen ini

Pembaruan ini docs-only pada PR draft #124 yang sudah ada; tidak ada PR baru, perubahan source, upload, deploy, akses cPanel, database migration, aktivasi, pembayaran, atau merge. Recheck HTTP/HTTPS setelah 08:06 WIB tidak berhasil karena resolusi DNS gagal di lingkungan pemeriksaan termasuk domain kontrol; ini bukan bukti domain live down. Laporan Firman sekitar 07:27 WIB tetap satu-satunya pengamatan live yang tersedia. Fingerprint `dist/index.html`, voice status JS, dan `.htaccess` adalah bukti repositori saja, bukan bukti build yang sedang live. #114/#117/#118/#120/#121/#123/#119 sudah merged; #122 masih OPEN / READY tetapi mergeability dirty. PR #124 tetap DRAFT dan 30 commit di belakang develop terbaru pada perbandingan terakhir; sinkronisasi/recheck diperlukan sebelum keputusan merge. Backend, Paid API, dan Provider tetap OFF (`false`). Tidak ada kunci atau kredensial yang diminta atau ditangani; NO NOSE tetap `REVIEW_REQUIRED`.
