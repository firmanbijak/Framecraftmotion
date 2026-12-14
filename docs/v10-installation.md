# Panduan instalasi Framecraft — rilis V10 (DRAFT)

**Status dokumen:** panduan langkah-langkah untuk Firman. Dokumen ini bukan persetujuan deploy atau aktivasi dan tidak mengubah konfigurasi produksi.

**Status pembaruan (15 Desember 2026, sekitar 06:20 WIB):** basis `develop` yang diperiksa adalah `78ae2b829464d69eeb374535e24ce74c69662190`. PR #112 panduan instalasi telah MERGED ke `develop`. PR #117–#120 yang relevan untuk suara dan autentikasi masih OPEN / DRAFT / NOT MERGED pada pemeriksaan ini. Penambahan panduan Google di bawah ini adalah dokumentasi persiapan, bukan bukti bahwa login Google sudah diimplementasikan atau tersedia di situs live.

**Status situs live (15 Desember 2026, laporan Firman):** situs statis terbuka melalui HTTP di `http://64.saiba.id/` dan menampilkan Framecraft Studio V5 RC.6.6. Pada pemeriksaan Firman, HTTPS belum berhasil dimuat. Baris status suara yang terlihat: `Suara: status unavailable · not connected`. Backend dan Paid API tetap OFF. Pengamatan ini bukan bukti bahwa backend/API, database, konfigurasi PHP, atau SSL sudah siap.

**Basis pemeriksaan repositori:** branch `develop`, merge PR #110 `4f6b3088e1c82110cce7d745a7775ea7150a4f33` (15 Desember 2026).

> **Penting:** file `README.md`, `docs/SETUP.md`, `index.html`, dan `dist/index.html` yang diperiksa masih berlabel V5 RC.6.6. Belum ada manifest paket produksi V10 yang disahkan. Situs statis yang sudah terbuka tidak membuktikan bahwa seluruh paket backend V10 sudah terpasang. Jangan menganggap folder `dist/` atau ZIP QA sebagai paket produksi.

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

Checklist:

- [x] Situs statis sudah diunggah dan dapat dibuka — berdasarkan laporan Firman.
- [ ] Firman memastikan document root yang digunakan untuk `64.saiba.id`.
- [ ] Firman memastikan record DNS mengarah ke hosting yang dimaksud.
- [ ] Firman memeriksa dan menguji HTTPS/SSL secara langsung. Pada pemeriksaan Firman, HTTPS belum berhasil dimuat; jangan menganggap SSL aktif.
- [ ] Paket backend/API dan manifest berkas produksi V10 dipastikan benar sebelum ada upload backend tambahan.

Catatan struktur repositori:

- `index.html` pada basis repositori masih berjudul **Framecraft Studio — V5 RC.6.6 Device Audit** dan memakai berkas relatif di `js/` serta `v8/`. Jangan menganggap satu file HTML itu sebagai paket lengkap.
- `dist/index.html` juga masih berlabel V5 RC.6.6 dan memiliki referensi relatif. Jangan memindahkannya ke root atau menganggapnya paket mandiri.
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
5. Pastikan pengguna database aplikasi dapat mengakses database tersebut. Jangan menaruh password database di GitHub, HTML, JavaScript, atau chat.

Checklist database:

- [ ] Database dibuat; nilai `[DB_HOST]` dan `[DB_NAME]` dicatat secara privat.
- [ ] Pengguna dibuat; nilai `[DB_USER]` dicatat secara privat.
- [ ] Hak pengguna dibatasi ke database aplikasi.
- [ ] Ketiga skema dijalankan sesuai urutan di atas.
- [ ] Kelima tabel terlihat.
- [ ] Akses pengguna database diperiksa tanpa membagikan password.
- [ ] Tidak ada migrasi data lama yang dijalankan.

**Jika database sudah berisi data:** berhenti. Jangan menjalankan skema atau migrasi secara otomatis. Minta pemeriksaan khusus terlebih dahulu. Migrasi `backend/v9/migrations/20261215-persistence-user-fk.sql` hanya boleh dipertimbangkan setelah preflight bersih dan persetujuan operator.

### Tambahan rate limit login/registrasi — PR #118 (DRAFT)

PR #118 masih OPEN / DRAFT / NOT MERGED. Perubahan ini menambahkan tabel `fc_v9_auth_rate_limits` ke versi baru `server/v9/schema.sql` dan menyediakan migrasi manual `server/v9/auth-rate-limits-migration.sql` untuk database yang sudah memakai skema lama.

- **Database baru:** setelah PR #118 disetujui dan masuk ke paket rilis yang benar, jalankan urutan skema yang sama seperti di atas. Versi baru `server/v9/schema.sql` sudah membuat tabel rate limit, jadi file itu tetap dijalankan pertama; tidak perlu menjalankan migrasi manual terpisah untuk instalasi baru.
- **Database yang sudah ada:** jangan jalankan ulang skema pada database berisi data. Setelah seluruh skema lama yang diperlukan sudah diterapkan dan ada backup/preflight, migrasi `server/v9/auth-rate-limits-migration.sql` menjadi langkah skema tambahan paling akhir — hanya setelah PR #118 disetujui, di-merge, artefak terkait di-deploy, dan Firman menyetujui tindakan migrasi secara terpisah.
- File migrasi membuat tabel InnoDB dengan `CREATE TABLE IF NOT EXISTS`. **Jangan jalankan sekarang**: PR #118 masih draft dan tidak ada migrasi database/hosting yang dilakukan dalam pekerjaan ini.

Kebijakan yang ditambahkan PR #118 (masih usulan, menunggu persetujuan Firman):

- Login: maksimal **5 percobaan gagal dalam 15 menit** per bucket HMAC dari IP dan email yang dinormalisasi; login berhasil menghapus hitungan bucket itu.
- Registrasi: maksimal **5 percobaan dalam 60 menit** per bucket HMAC dari IP dan email yang dinormalisasi.
- Setelah batas tercapai: HTTP `429`, kode umum `RATE_LIMITED`, dan header `Retry-After` berisi sisa waktu tunggu. Respons tidak mengungkap status akun/email.
- IP diambil hanya dari PHP `REMOTE_ADDR`; `X-Forwarded-For` tidak dibaca atau dipercaya. Kunci bucket memakai HMAC-SHA256 dengan `FC_SESSION_SECRET`; IP/email mentah tidak disimpan.
- Jika tabel tidak ada, driver tidak didukung, `REMOTE_ADDR` tidak valid, atau penyimpanan gagal, proses **fail-closed** dengan HTTP `503 BACKEND_UNAVAILABLE` — bukan melanjutkan autentikasi tanpa pembatasan.
- Uji konkurensi MySQL/InnoDB yang production-like masih perlu dilakukan; kebijakan 5/15 menit dan 5/60 menit belum menjadi persetujuan operasional.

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

**Preview suara browser — status PR #117:** PR #117 menambahkan tombol **Putar preview** dan **Mute** pada `v8/voice-provider-status.js`. Setelah klik pengguna, kode memakai `window.speechSynthesis` dan `SpeechSynthesisUtterance` untuk membacakan narasi scene, cuplikan cerita, atau teks cerita. Ini sudah ada di kode PR #117, tetapi PR masih OPEN / DRAFT / NOT MERGED; fitur tersebut **belum masuk ke situs live dan belum terbukti bekerja di 64.saiba.id**.

Pemilihan voice di kode PR #117 hanya menerima voice dengan `localService === true` dan mencocokkan bahasa halaman (default `id-ID`). Voice yang ditandai browser sebagai remote (`localService === false`) tidak dipilih. Jika tidak ada voice lokal yang cocok, statusnya menjadi `Suara lokal tidak tersedia`; kode tidak memakai fallback provider/jaringan. Penanda `localService` berasal dari browser, jadi ini bukan pengganti uji audio nyata.

**Bukti uji masih terbatas:** tes PR mensimulasikan Web Speech API dan kontrol Play/Mute; belum membuktikan suara benar-benar terdengar dari speaker. Runner Chromium headless juga gagal start. Uji akustik nyata pada perangkat/browser di `64.saiba.id` belum dilakukan. Karena PR #117 belum merged/deployed, jangan menyatakan preview tersedia pada build live saat ini.

Provider berbayar tidak diperlukan untuk preview dan harus tetap OFF:

- `FRAMECRAFT_V9_BACKEND_ENABLED = false`
- `FRAMECRAFT_V9_PAID_API_ENABLED = false`
- `FRAMECRAFT_V9_PROVIDER_ENABLED = false`
- `v8/voice-provider.js` adalah stub: status disabled/not connected dan `synthesize()` mengembalikan `audio: null`.
- `v8/voice-provider-status.js` menampilkan status provider dan, pada PR #117 yang masih draft, juga memuat kontrol preview browser. Teks `Suara: status unavailable · not connected` tetap merupakan status provider, bukan status hasil uji audio browser dan bukan alasan untuk mengaktifkan provider.

**Status live yang dilaporkan Firman:** `http://64.saiba.id/` terbuka sebagai situs statis Framecraft Studio V5 RC.6.6; baris suara menunjukkan `Suara: status unavailable · not connected`; backend dan Paid API OFF; HTTPS belum berhasil dimuat pada pemeriksaan Firman. Status HTTP ini tidak membuktikan HTTPS/SSL aktif atau API backend siap.

**Jika preview browser-native sudah masuk ke build yang disetujui tetapi tidak bersuara, periksa:**

1. Browser mendukung Web Speech API: `window.speechSynthesis` dan `SpeechSynthesisUtterance` tersedia.
2. Daftar voice browser/OS sudah termuat melalui `speechSynthesis.getVoices()`. Daftar dapat muncul belakangan; tunggu event `voiceschanged`, lalu pilih ulang.
3. Ada voice yang cocok dengan bahasa narasi dan ditandai `localService === true`. Voice `localService === false` tidak dipilih oleh implementasi PR #117; jika tidak ada voice lokal yang cocok, preview menyatakan tidak tersedia.
4. Volume tab dan sistem tidak mute; periksa volume perangkat serta output audio yang dipilih.
5. Mulai preview lewat klik/tap pengguna. Browser dapat membatasi pemutaran otomatis sebelum ada user gesture; jangan mengandalkan autoplay.
6. Jika API tidak didukung atau tidak ada voice lokal yang cocok, preview tidak tersedia pada browser/perangkat itu. Jangan mengaktifkan provider berbayar sebagai jalan pintas.

Checklist:

- [ ] PR #117 sudah melalui persetujuan, merge, dan deploy sebelum preview dianggap tersedia di situs.
- [ ] Preview memakai browser speech synthesis gratis; voice yang dipilih memiliki `localService === true`.
- [ ] Provider suara berbayar tetap OFF.
- [ ] Dukungan Web Speech API dan voice list diperiksa pada browser target.
- [ ] Voice/language, volume, dan user gesture diperiksa jika preview tidak bersuara.
- [ ] Uji audio nyata terdengar pada perangkat/browser target; tes simulasi saja tidak cukup.

## 6. Tes registrasi, login, dan sesi

Tes ini **belum boleh dijalankan sekarang**. Jalankan hanya setelah Firman menyetujui aktivasi backend dan backend benar-benar ON melalui proses terpisah di atas.

PR #119 sekarang memuat tombol **Akun** dan dialog login/registrasi di `js/auth-ui.js`, tetapi PR tersebut masih OPEN / DRAFT / NOT MERGED. Dialog itu **belum merged atau deployed**; jangan menganggapnya ada pada situs live sekarang.

Uji daftar/masuk melalui dialog hanya boleh dilakukan setelah PR #119 disetujui dan di-merge, artefak yang memuat UI benar-benar di-deploy, HTTPS `https://64.saiba.id` terbukti aktif, backend diaktifkan melalui persetujuan Firman yang terpisah, dan semua gate database/config/runtime lulus. Jika backend masih OFF, dialog harus menunjukkan status nonaktif dan menonaktifkan input/tombol; jangan menganggap dialog yang tampil, klik tombol, atau pesan selain respons sukses API sebagai keberhasilan akun. Pada HTTP, UI harus menolak login/registrasi karena HTTPS wajib.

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
- [ ] Dialog PR #119 diuji hanya setelah merge/deploy yang disetujui, HTTPS valid, dan backend ON dengan izin Firman.
- [ ] Dialog tidak menunjukkan sesi/akun aktif saat backend OFF atau status belum terverifikasi.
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
9. **Aktivasi dan login:** backend masih OFF; registrasi, login, dan `/api/v9/me` belum diuji live.
10. **UI login:** PR #119 memuat dialog Akun dalam status DRAFT, tetapi belum merged/deployed. Keberadaan dan hasil uji dialog pada situs live belum terverifikasi; tes API `curl` di atas bukan pengujian UI.

Firman sudah login sendiri ke cPanel. Saya tidak mengakses cPanel dan tidak meminta atau menangani kredensial. Jangan mengirim password database, session secret, cookie, atau kredensial cPanel ke GitHub atau chat.


## 7. Login Google — Firman membuat kunci sendiri

**Status implementasi saat diperiksa (15 Desember 2026, sekitar 06:20 WIB): BELUM ADA.** Pada `develop` `78ae2b829464d69eeb374535e24ce74c69662190`, jalur autentikasi yang tersedia masih email/kata sandi. `api/v9/index.php` belum memiliki route Google OAuth/callback; `server/v9/AuthMembership.php` belum menangani pertukaran token atau akun Google. Tidak ada nama environment variable Google, lokasi Client ID, atau URI redirect/callback yang ditetapkan oleh implementasi saat ini.

PR terkait yang diperiksa juga belum menambahkan Google login: PR #119 adalah dialog email/kata sandi, #118 rate limit, dan #120 verifikasi email; semuanya masih DRAFT. Karena itu, **jangan mengisi nama variabel atau URI buatan sendiri**. Placeholder di bawah menunggu konfirmasi tim dan bukan nilai yang dapat dipakai untuk login.

### A. Siapkan proyek Google

1. Firman membuka Google Cloud Console dengan akun Google miliknya sendiri.
2. Buat proyek baru atau pilih proyek yang memang akan dipakai untuk Framecraft.
3. Buka pengaturan **OAuth consent screen / Google Auth Platform**:
   - User type: **External**.
   - App name: **Framecraft**.
   - Isi **User support email** dengan alamat yang Firman kendalikan.
   - Minta scope dasar saja: `openid`, `email`, dan `profile`.
   - Jika aplikasi masih berstatus **Testing**, tambahkan akun Google Firman sendiri sebagai **Test user**.
4. Buka **Credentials → Create credentials → OAuth client ID**.
5. Pilih application type **Web application**.
6. Isi **Authorized JavaScript origins** dengan:
   - `https://64.saiba.id`
   - **HTTPS/SSL harus aktif dan valid lebih dahulu.** Google tidak menerima origin HTTP biasa untuk domain ini; pengecualian HTTP hanya untuk localhost saat pengembangan.
7. Isi **Authorized redirect URIs** hanya setelah tim mengonfirmasi callback yang benar. Saat ini implementasi belum menetapkan URI tersebut, jadi catat sebagai:
   - `[REDIRECT_URI — tunggu konfirmasi tim]`
   - Ini placeholder dokumentasi, **bukan URI sungguhan**. Jangan menyimpannya sebagai redirect URI aktif atau menebak path.
8. Setelah tim mengonfirmasi implementasi dan konfigurasi, Firman dapat menyalin **Client ID** dan **Client Secret** dari Google Cloud Console.

### B. Simpan kunci dengan aman

- **Client Secret adalah password.** Firman menyimpannya sendiri dan tidak mengirimkannya lewat chat, Issue, PR, email, atau GitHub. Jangan pernah commit ke repository.
- Firman sendiri yang memasukkan Client Secret ke environment variable di cPanel, setelah tim mengonfirmasi nama variabel yang benar.
- Nama variabel saat ini belum ada. Gunakan catatan sementara berikut, bukan nama environment variable yang diasumsikan:
  - Client ID: `[GOOGLE_CLIENT_ID_ENV — tunggu konfirmasi nama variabel]`
  - Client Secret: `[GOOGLE_CLIENT_SECRET_ENV — tunggu konfirmasi nama variabel]`
- Client ID bukan rahasia dan boleh menjadi konfigurasi publik jika implementasi nanti memang menempatkannya di sana. Namun, lokasi dan nama konfigurasi publik juga belum ditentukan; jangan menambahkan sendiri.
- Tidak seorang pun boleh meminta atau menangani password Google, Client Secret, maupun kredensial cPanel Firman. Firman mengelolanya sendiri.

### C. Kapan login boleh diuji

**Jangan menguji atau mengaktifkan login Google sekarang.** Pengujian baru boleh dilakukan setelah semua syarat ini terpenuhi:

1. HTTPS/SSL untuk `https://64.saiba.id` aktif dan valid.
2. Tim telah mengimplementasikan OAuth Google di sisi aplikasi/server, termasuk route callback, validasi token, dan nama environment variable yang tepat.
3. Perubahan implementasi telah ditinjau, disetujui, di-merge oleh Firman, dan artefak yang benar telah di-deploy dengan persetujuan Firman.
4. Backend telah dinyalakan melalui keputusan dan perubahan terpisah yang disetujui Firman.
5. Redirect URI pada Google Cloud Console sama persis dengan URI callback implementasi.

Sebelum seluruh syarat itu terpenuhi, login Google harus tetap **nonaktif dan fail-closed**. Klik tombol, tampilan akun, atau redirect tanpa verifikasi server bukan bukti login berhasil. Jangan menampilkan status sukses palsu.

**Batas layanan:** panduan Google login ini tidak menyalakan backend, tidak mengaktifkan Google OAuth, dan tidak mengubah layanan berbayar. `FRAMECRAFT_V9_PAID_API_ENABLED` dan `FRAMECRAFT_V9_PROVIDER_ENABLED` tetap `false`; Paid API dan Provider tetap OFF.

### D. Checklist Firman

- [ ] HTTPS/SSL `https://64.saiba.id` aktif dan valid.
- [ ] Proyek Google Cloud dipilih/dibuat.
- [ ] Consent screen External, nama Framecraft, support email, dan scope `openid email profile` diatur.
- [ ] Akun Firman ditambahkan sebagai test user jika aplikasi masih Testing.
- [ ] OAuth Client ID bertipe Web application dibuat.
- [ ] Authorized JavaScript origin diisi `https://64.saiba.id` setelah HTTPS aktif.
- [ ] URI callback persis dan nama environment variable telah dikonfirmasi tim; tidak ada placeholder yang dipakai sebagai nilai sungguhan.
- [ ] Client ID dan Client Secret disimpan sendiri oleh Firman; Secret tidak masuk chat, GitHub, atau commit.
- [ ] Pengujian hanya dilakukan setelah implementasi, persetujuan, deploy, HTTPS, dan backend ON disahkan secara terpisah.
- [ ] Paid API dan Provider tetap OFF.

### E. Masalah umum

| Pesan/masalah | Yang perlu diperiksa |
|---|---|
| `redirect_uri_mismatch` | URI callback di Google Console harus sama persis dengan URI yang nanti ditetapkan implementasi, termasuk skema, host, path, dan slash. Jangan menebak path. |
| `origin not allowed` / origin tidak diizinkan | Pastikan origin tepat `https://64.saiba.id`, tanpa path; pastikan HTTPS/SSL aktif. |
| Akun ditolak saat consent screen Testing | Tambahkan alamat akun Google Firman sebagai Test user, atau tunggu proses publikasi/verification yang sesuai. |
| HTTPS belum aktif atau sertifikat tidak valid | Hentikan konfigurasi/pengujian login untuk domain ini sampai HTTPS valid. Jangan menggantinya dengan HTTP. |
| Login belum tersedia / callback tidak ditemukan | Itu sesuai kondisi saat ini: implementasi Google OAuth belum ada. Tunggu route dan konfigurasi resmi dari tim; jangan menganggap login berhasil. |


## Batas pekerjaan dokumen ini

Perubahan ini hanya memperbarui panduan dokumentasi. Situs statis yang sudah live merupakan fakta yang dilaporkan Firman; tidak ada upload atau deploy yang dilakukan oleh Scans. Tidak ada database, hosting, DNS, secret, environment produksi, atau backend yang diubah. Tidak ada registrasi/login live, aktivasi, atau merge yang dilakukan. PR #112 telah MERGED ke `develop`; PR #117, #118, #119, dan #120 masih DRAFT dan belum merged/deployed pada pemeriksaan ini. Panduan Google di bagian 7 hanya dokumentasi persiapan; implementasi Google OAuth belum tersedia. Backend, Paid API, dan Provider tetap OFF (`false`).
