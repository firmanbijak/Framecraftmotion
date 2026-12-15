# Panduan instalasi Framecraft — rilis V10

**Status dokumen:** panduan langkah demi langkah untuk Firman. Dokumen ini bukan persetujuan deploy atau aktivasi dan tidak mengubah konfigurasi produksi.

## Gate NO NOSE — wajib dan tidak dapat di-waive

- **NO NOSE = REVIEW_REQUIRED.** Gate ini bersifat wajib dan fail-closed; selama belum dinyatakan lulus melalui proses review yang sah, status kandidat tetap REVIEW_REQUIRED / HOLD.
- **Risk acceptance tidak dapat melewati NO NOSE.** Tidak ada risk acceptance, termasuk persetujuan tertulis Firman untuk risiko lain, yang dapat menghapus, menurunkan, mengesampingkan, atau mem-bypass status NO NOSE = REVIEW_REQUIRED.
- Risk acceptance untuk residual keamanan lain (misalnya #118/#120) hanya dapat mencatat disposisi residual tersebut; itu bukan pengganti penutupan NO NOSE dan bukan izin mark-ready, merge, deploy, atau aktivasi.


**Snapshot historis sebelum merge #125 (bukan status terkini):** PR #125 saat itu OPEN/DRAFT, HEAD `1446b5c36d28409f611d194dec1542df74d56965`, satu file `docs/v10-installation.md`, exact-HEAD CI **1/1 SUCCESS**. PR #125 kemudian MERGED oleh Firman 15 Desember 2026 12:08:07 WIB; final PR HEAD `d778600a926c81717fad3b33bf113813f48b8af7`; merge commit/develop pasca-merge `3756a0b6ba09b05bba88e320c8e5fed283be6ea6`. PR #122 sudah MERGED oleh Firman 11:52:07 WIB; pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`, merge commit #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868` (bukan HEAD develop terkini). #124 docs-only merge, bukan deploy.

## Status terkini — 15 Desember 2026, setelah merge #131

- **Develop live:** `9f7c1bf1081ec8f67f5a266ead37a653533ab140`, merge commit PR #131. Commit memiliki parent develop sebelumnya `71b2cf37316cd9e38a967cb9e5573647214b194e` dan exact PR #131 HEAD `e2c12791bb7d1a292b70767e7253c6b2892a7d08`. Status #131 sekarang CLOSED / MERGED (20:41:51 WIB); jangan lagi mencatat #131 sebagai OPEN/READY. Merge dilakukan oleh Firman, bukan Scans.
- **PR #126:** CLOSED / MERGED; exact PR HEAD `498b6625335d7483f8c9e70e44245821f36c59d2`, merge commit `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`.
- **PR #128:** CLOSED / MERGED; exact PR HEAD `095a28b92132a679a3b6b908bbe60431ee013fd9`, merge commit `71b2cf37316cd9e38a967cb9e5573647214b194e`. Ini snapshot historis sebelum merge #131, bukan develop terkini.
- **PR #131 — pagehide / consent lifecycle:** exact PR HEAD `e2c1279...` kini MERGED melalui `9f7c1bf...`. Implementasi pagehide cancellation sudah berada di develop: `v8/voice-provider-status.js` mencabut consent, membatalkan speech aktif, melepas listener, dan meminta consent baru setelah BFCache pageshow. `js/storage.js` juga flush autosave pada pagehide dan memasang kembali listener saat persisted pageshow. Ini bukti kode di repo, bukan bukti deploy atau audio live.
- **PR #127 — panduan ini:** OPEN / DRAFT / NOT MERGED; this registry commit is the current branch tip (exact SHA is recorded in PR body and Issue #40 to avoid a self-referential pin); prior verified HEAD was `a895a732...`. Base ref `develop` (live tip `9f7c1bf1081ec8f67f5a266ead37a653533ab140`); compare is ahead-only from live develop; exact ahead count and effective path are maintained in PR body/Issue #40 because this self-referential registry commit itself advances the branch. PR API `base.sha=3756a0b6...` and `changed_files=18` remain stale/discrepant. Prior exact-head run `49565118355` was 1/1 SUCCESS on prior HEAD `a895a732...`; current commit requires its own exact-head CI and docs/security acceptance. Beaked HOLD on prior HEAD; Jessica exact-head verdict not found; James audit pending; formal PR reviews 0. Keep DRAFT/HOLD.
- **PR #134 — Auth UI fail-closed:** OPEN / DRAFT; previous pins `2a38490...` and `c461453...` are superseded. Live exact HEAD = branch tip `585d8b9af4107837521fc68fcf9a5b042d1ad3d9`; base `develop@9f7c1bf`; compare **11 ahead / 0 behind**, five paths. Exact check-runs **36 = 18 SUCCESS / 18 FAILURE**, all on this HEAD. Focused Auth Membership `49562264673`, Google OAuth `49562264536`, and V8-5 `49562264615` all SUCCESS on exact HEAD. Source-pack length fix and canonical dist parity are present. Overall CI remains not green; HOLD.
- **PR #133 — docs child:** OPEN / DRAFT; exact HEAD `a5bec4ce529285268a651971731b026b41139a9a`; base branch is #127 branch at this document commit (exact parent SHA is in PR body/Issue #40), while PR API base SHA `b16f424...` is stale. Compare #127 → #133 is **DIVERGED**, merge-base `4ab5f5a...`; exact live ahead/behind count is maintained in PR body/Issue #40 because the parent is this document commit. Compare #134 → #133 **DIVERGED 7 ahead / 72 behind**, merge-base `3756a0b...`; mergeable=false. Exact check-run 1/1 SUCCESS, push run 1/1 SUCCESS, PR-event runs 0. Docs/workflow/body still stale; park until predecessors final.
### Registry live — seluruh 20 PR OPEN per recheck (15 Desember 2026)

Semua 20 PR telah dicek melalui PR API dan branch ref: exact `head_sha` PR sama dengan tip branch. Semua check-run yang tercantum memiliki `head_sha` identik dengan pin PR masing-masing. Base ref tips: `develop=9f7c1bf1081ec8f67f5a266ead37a653533ab140`; branch #127 is this document commit (exact SHA in PR body/Issue #40); branch #66=`27f81c5b47ae94b6a800ba842e8e424db655a2b0`. Kolom API base SHA menampilkan prefix metadata PR; #127 dan #133 berbeda dari tip branch target yang live.

| PR | Exact HEAD (40-char) | State | Base ref @ live tip | API base SHA | Exact-HEAD check-runs |
|---:|---|---|---|---|---:|
| #137 | `ca03f54e518fe132618bd1527c02b0fc78729e8b` | OPEN/DRAFT | develop@9f7c1bf | 9f7c1bf | 35: 15 PASS / 20 FAIL |
| #136 | `36f2c59dfa4d042f999484112b04b8b4ef3f7be4` | OPEN/DRAFT | develop@9f7c1bf | 9f7c1bf | 35: 17 PASS / 18 FAIL |
| #127 | this document commit (exact SHA in PR body/Issue #40) | OPEN/DRAFT | develop@9f7c1bf | 3756a0b (stale) | current exact-head CI is tracked in PR body/Issue #40 |
| #134 | `585d8b9af4107837521fc68fcf9a5b042d1ad3d9` | OPEN/DRAFT | develop@9f7c1bf | 9f7c1bf | 36: 18 PASS / 18 FAIL |
| #133 | `a5bec4ce529285268a651971b026b41139a9a` | OPEN/DRAFT | #127@this-doc-commit | b16f424 (stale) | 1: 1 PASS |
| #135 | `b47f5fca841d84fc392240bf9ec1de4256016093` | OPEN/DRAFT | #66@27f81c5 | 27f81c5 | 0 |
| #88 | `fd9bd56eac673c7602c624608aa43a3eb44b61c1` | OPEN/DRAFT | develop@9f7c1bf | c1dec05 | 5: 5 PASS |
| #86 | `ff1db7300cc4b6b8ec5f918ed66223f1b1a09615` | OPEN/DRAFT | develop@9f7c1bf | a43d853 | 2: 2 PASS |
| #87 | `5ddc3db5c4a25f95728147b012545e36e4a0029d` | OPEN/DRAFT | develop@9f7c1bf | c1dec05 | 2: 2 PASS |
| #85 | `479789d2e02f7c7f965e1c7658d3bfce2c5ffeb8` | OPEN/DRAFT | develop@9f7c1bf | a43d853 | 2: 2 PASS |
| #66 | `27f81c5b47ae94b6a800ba842e8e424db655a2b0` | OPEN/DRAFT | develop@9f7c1bf | bcd9bdf | 0 |
| #54 | `96b39152bc4952a1f12ad31cdcea5c3b77e6a2ef` | OPEN/DRAFT | develop@9f7c1bf | 8b76989 | 17: 17 PASS |
| #53 | `4f048a2c18ff9dc4fd239e579f7450529b7404f1` | OPEN/DRAFT | develop@9f7c1bf | 1d6a2b7 | 3: 1 PASS / 2 FAIL |
| #43 | `4783c2c9b0e5f834fdaaf0f9700104bfbd5c2a62` | OPEN/DRAFT | develop@9f7c1bf | 97e1246 | 1: 1 FAIL |
| #42 | `14e0c02484e3cea67f5f49a57ede732a9f899c83` | OPEN/DRAFT | develop@9f7c1bf | 97e1246 | 0 |
| #41 | `c1fc75afdccb6884e6b2614f54665fd84388df6d` | OPEN/DRAFT | develop@9f7c1bf | 97e1246 | 3: 2 PASS / 1 FAIL |
| #28 | `2be0f2d8a36ca4e2274507631700bf976ba2c65c` | OPEN/DRAFT | develop@9f7c1bf | 97e1246 | 3: 3 PASS |
| #27 | `ce9adbea9c2cc4e0c161c1540e96579fa592fe90` | OPEN/DRAFT | develop@9f7c1bf | 37b1252 | 0 |
| #26 | `8daf6ad6bc523d575455058f46d4f5d7c27e863f` | OPEN/DRAFT | develop@9f7c1bf | 0290819 | 1: 1 FAIL |
| #15 | `5c2b2073d834627b9b88d0607c5b4fdde46caa9e` | OPEN / non-draft (ready for review, not merge-ready) | develop@9f7c1bf | fc69a03 | 5: 5 PASS |

**Gate reading:** green check-runs alone do not establish merge readiness. #15 is the only open non-draft PR and is not mergeable at this snapshot. #131 is CLOSED/MERGED, not active.

- **Situs 64.saiba.id:** laporan Firman sebelumnya menyatakan situs statis live, title masih `V5 RC.6.6`, dan tampilan login perlu dibereskan. Scans belum memverifikasi origin, HTTPS/TLS, file yang dilayani, atau UI live. Jangan menyamakan repo develop dengan hosting.
- **Fingerprint develop pasca-#131:** root `index.html` blob `91b0bfe3944b13785b50dafdc6ba40b7db9239da`, title `Framecraft`, Account UI shell ada; `dist/index.html` blob `2100c60b5fb85672f8b87aba88bab2f78abc0de2`, title `Framecraft`, Account UI shell ada. Ini fingerprint repo, bukan bukti hosting.
- **Gate produksi:** `server/v9/provider-config.php` blob `49c923f30091856ee2985ca9c61379bc0d967a67` menetapkan Backend, Paid API, Provider, dan Google OAuth `false` / OFF. Payment tetap OFF. Secret/kunci server-side only. NO NOSE tetap `REVIEW_REQUIRED`, wajib dan tidak dapat di-waive.

## Ringkasan cepat

- Current develop: `9f7c1bf1081ec8f67f5a266ead37a653533ab140`; #131 MERGED. No further #131 work/push.
- Live open PR count: **20**. Exact HEAD + branch-tip + check-run evidence is recorded in the registry table above.
- Latest Jarit serial disposition in Issue #40: **#136 Style Studio voice → #127 install guide → #134 Auth UI → #133 docs child**. #135 is a separate V6-hosting child of #66, not part of V10 serial.
- #137: OPEN/DRAFT at `ca03f54...`; base develop@9f7c1bf, compare 1 ahead / 0 behind, four paths; exact checks 35 = 15 PASS / 20 FAIL. Separate legacy QA-global bridge candidate; no serial slot assigned. Do not assume it clears other PR failures without its own owner review and exact-head disposition.
- #136: OPEN/DRAFT at `36f2c59...`; 35 exact-head checks = 17 PASS / 18 FAIL; focused V8-5 run 49559855048 PASS (43/43 focused tests + parity). Beaked AMAN scoped per Jarit checkpoint; Jessica real-audio QA is in progress per handoff, final result not yet in PR API. HOLD.
- #127: OPEN/DRAFT; exact current SHA and CI are in PR body/Issue #40; prior HEAD `a895a73...` passed 1/1 generic Character Studio Draft QA. Base metadata/changed-files discrepancy persists; Beaked HOLD on prior HEAD, Jessica exact-head verdict not found, James audit pending. HOLD.
- #134: OPEN/DRAFT at `585d8b9...`; exact checks 18 PASS / 18 FAIL; focused auth/OAuth/V8-5 runs PASS; aggregate not green. HOLD.
- #133: OPEN/DRAFT at `a5bec4c...`; exact check 1/1 PASS but parent topology diverged; park.
- #135: OPEN/DRAFT at `b47f5fc...`; separate #66 stack, zero exact-head checks; HOLD with #66.
- NO NOSE = `REVIEW_REQUIRED`, mandatory/non-waivable/fail-closed. Backend/Paid API/Provider/Payment/Google OAuth remain OFF.

**Merge/deploy/aktivasi hanya dengan keputusan Firman.**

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

**Status pemasangan di situs (laporan Firman 20:23 WIB; bukan verifikasi independen Scans):**
- **Situs statis:** `64.saiba.id` dilaporkan live/dapat dibuka; judul tab dilaporkan masih **V5 RC.6.6**. Repo `develop@9f7c1bf` has title `Framecraft`; this is a repository/site mismatch, not proof of which file is served. Scans has not independently verified origin, HTTPS/TLS, served file, or live login.
- **Login / Account UI:** Firman melaporkan tampilan/entry login di hosting masih perlu dibereskan; pemeriksaan Scans belum dapat memverifikasi halaman live. Pada develop pasca-#131, root dan dist sama-sama memuat Account UI shell (blob root `91b0bfe...`, dist `2100c60...`); `js/auth-ui.js` tetap menonaktifkan login/registrasi saat Backend OFF. Manifest cPanel #114 bukan bukti file yang benar-benar dilayani. Jangan klaim login aktif di live.
- **Suara:** #128 dan #131 sudah MERGED. Develop memuat consent default-deny/local-only dari #128 serta pagehide cancellation + consent revocation dari #131. Ini status kode repositori; belum membuktikan perilaku suara telah terpasang di hosting atau lolos uji akustik live.
- **Tombol Google:** kode #122 sudah MERGED ke develop; pemasangannya pada situs live belum diverifikasi. Jangan klaim tombol atau OAuth tersedia/aktif di live.
- **Email verification #120 dan rate limit #118:** kode sudah MERGED, tetapi backend OFF; tidak ada migrasi database atau email nyata yang dilakukan.
- **Paket statis #114:** manifest baseline lama bukan bukti paket terkini atau file yang sedang dilayani. Jangan upload ulang atau mengganti file live tanpa paket yang cocok, verifikasi document root, dan keputusan terpisah Firman.

**Implementasi dan status PR terkait:**
- [#122 Google OAuth](https://github.com/firmanbijak/Framecraftmotion/pull/122) — **MERGED 11:52:07 WIB oleh Firman**, branch `feat/v10-google-oauth` → `develop`; pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`; merge commit `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868`; base sebelum merge `develop@c788f563d15a317fea76922a28e7a992d24dc020`; **19 files, 54 commits, 54 ahead / 0 behind** terhadap base tersebut. Exact pre-merge CI **20/20 SUCCESS**; Actions **14/14 pull_request + 1/1 push SUCCESS**. Callback/start IP budgets tetap 120/600 dan 10/900 detik; cleanup CLI bounded termasuk dalam merge, tetapi cron belum live. Merge tidak berarti deploy atau aktivasi; backend, Paid API, Provider, dan Google OAuth tetap OFF.
- [#124 panduan instalasi](https://github.com/firmanbijak/Framecraftmotion/pull/124) — **MERGED 08:55:38 WIB**, merge commit `c788f563`; hanya `docs/v10-installation.md`. Merge dokumen tidak mengunggah paket atau mengubah hosting.

- [#126 Auth UI](https://github.com/firmanbijak/Framecraftmotion/pull/126) — CLOSED/MERGED oleh Firman 15:47:07 WIB; exact HEAD `498b6625335d7483f8c9e70e44245821f36c59d2`; merge commit `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5` (ancestor dari current develop@9f7c1bf); exact-HEAD check-runs 17/17 + Actions pull_request 12/12 SUCCESS. Merge tidak melakukan deploy/aktivasi; NO NOSE dan gate backend/auth tetap terpisah.
- [#128 Preview narration](https://github.com/firmanbijak/Framecraftmotion/pull/128) — CLOSED / MERGED by Firman; exact HEAD `095a28b92132a679a3b6b908bbe60431ee013fd9`; base at merge `develop@a3fe53d...`; merge commit #128 `71b2cf3` (historical; current develop later advanced to `9f7c1bf` via #131); exact-HEAD CI 16/16 checks + 11/11 Actions pull_request SUCCESS. Consent default-deny, local Indonesian voice only, no remote fallback. Merge is not deploy/activation.
- [#131 Pagehide privacy](https://github.com/firmanbijak/Framecraftmotion/pull/131) — CLOSED / MERGED; exact PR HEAD `e2c12791bb7d1a292b70767e7253c6b2892a7d08`, merge commit/current develop `9f7c1bf1081ec8f67f5a266ead37a653533ab140`. Exact pre-merge CI 36 check-runs = 18 SUCCESS / 18 FAILURE; merge tidak mengubah hasil historis itu menjadi hijau. Implementasi pagehide cancellation/consent revoke sekarang ada di develop; jangan catat sebagai kandidat OPEN/READY.
- [#127 install guide](https://github.com/firmanbijak/Framecraftmotion/pull/127) — OPEN/DRAFT; branch di-sync ke latest develop@9f7c1bf dengan net diff satu file `docs/v10-installation.md`; exact new HEAD, base, dan CI dicatat pada PR body + Issue #40.
- [#134 Auth UI fail-closed](https://github.com/firmanbijak/Framecraftmotion/pull/134) — OPEN/DRAFT, exact HEAD `585d8b9af4107837521fc68fcf9a5b042d1ad3d9`; base `develop@9f7c1bf`; 36 exact-head checks = 18 SUCCESS / 18 FAILURE; focused Auth/OAuth/V8-5 runs all SUCCESS. Overall HOLD.
- [#133 docs child](https://github.com/firmanbijak/Framecraftmotion/pull/133) — OPEN/DRAFT, exact HEAD `a5bec4ce529285268a651971731b026b41139a9a`; base branch #127 masih pin lama `b16f424...`; docs/workflow/body stale, dirty; exact current parent comparison dicatat di Issue #40. Serial third after #127/#134; owner must align actual base to intended stack.

**HTTPS, title, dan build live:** Firman melaporkan pada 20:23 WIB bahwa situs statis `64.saiba.id` live/dapat dibuka, tetapi title tab masih `V5 RC.6.6` dan tampilan/entry login masih perlu dibereskan. Scans tidak berhasil mengambil origin melalui HTTP/HTTPS; karena itu HTTPS/TLS, response/header, title live, UI login live, dan fingerprint file yang dilayani belum diverifikasi independen. Perbedaan title live yang dilaporkan dengan title `Framecraft` di repo menunjukkan hal yang perlu dicocokkan, bukan bukti pasti file mana yang terpasang.

**Fingerprint repositori (bukan bukti build live):**
- Develop@9f7c1bf root `index.html`: title `Framecraft`, blob `91b0bfe3944b13785b50dafdc6ba40b7db9239da`; Account UI shell ada.
- Develop@9f7c1bf `dist/index.html`: title `Framecraft`, blob `2100c60b5fb85672f8b87aba88bab2f78abc0de2`; Account UI shell ada.
- Merged PR #131 e2c1279: root blob `91b0bfe3944b13785b50dafdc6ba40b7db9239da` dan dist blob `2100c60b5fb85672f8b87aba88bab2f78abc0de2`; keduanya ada di develop pasca-merge. Ini fingerprint repo, bukan bukti build live.
- README/manifest #114 masih mematok dist baseline lama SHA `ba01fd4ad86663df256fa62a564569c8a7f5f776`; jangan menganggap manifest itu sudah memuat paket terbaru.
- `deploy/cpanel/public_html/.htaccess` masih membiarkan redirect HTTP→HTTPS dikomentari sampai sertifikat AutoSSL valid diverifikasi langsung.

**Status gate:** current `develop@9f7c1bf1081ec8f67f5a266ead37a653533ab140` keeps Backend, Paid API, Provider and Google OAuth `false`. NO NOSE = `REVIEW_REQUIRED` is mandatory and non-waivable; backend must remain OFF until an authorized reviewer formally clears NO NOSE on the exact final candidate SHA. Risk acceptance #118/#120 cannot replace or bypass this clearance. No migration, email nyata, activation, deploy, or payment.

> **Penting:** situs statis yang dapat dibuka tidak membuktikan title/build terbaru, Auth UI tampil, HTTPS valid, API/backend aktif, atau login/suara berfungsi. #131 sudah CLOSED/MERGED pada develop@9f7c1bf; STOP seluruh pekerjaan, review, dan push #131. Jangan memperbaiki title/login dengan edit langsung di hosting atau upload berdasarkan asumsi. Firman memutuskan merge PR lain; sesudah merge, cocokkan artefak `dist/index.html`, title, dan Auth UI dengan file yang benar-benar dilayani; upload/deploy tetap tindakan terpisah yang memerlukan keputusan Firman.

## 0. Yang sudah diketahui dan yang perlu dicek

**Sudah diketahui:**

- Domain aplikasi: `64.saiba.id`.
- Situs statis `64.saiba.id` dilaporkan Firman sudah live/dapat dibuka; pada laporan 20:23 WIB title tab masih `V5 RC.6.6` dan tampilan/entry login masih perlu dibereskan. Ini laporan pemilik, bukan verifikasi HTTP independen Scans.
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


**Status: situs statis live, title/login masih perlu koreksi.** Firman melaporkan `64.saiba.id` sudah dapat dibuka; title tab masih `V5 RC.6.6` dan tampilan/entry login belum sesuai. Jangan mengulang upload hanya untuk mengikuti panduan ini atau mengedit file langsung di hosting. Cocokkan artefak yang disetujui dengan document root terlebih dahulu; upload memerlukan keputusan terpisah Firman.

**Paket statis cPanel — PR #114 MERGED 07:51:51 WIB** (merge commit `49c64f2`). Merge hanya memasukkan manifest dan QA; tidak mengunggah atau men-deploy apa pun. Manifest paket statis yang disiapkan PR #114 terdiri dari empat berkas:
- `dist/index.html` → `<DOCROOT>/index.html`
- `v8/voice-provider.js` → `<DOCROOT>/v8/voice-provider.js`
- `v8/voice-provider-status.js` → `<DOCROOT>/v8/voice-provider-status.js`
- `deploy/cpanel/public_html/.htaccess` → `<DOCROOT>/.htaccess`

Jangan unggah `config.env.example`, PHP/backend, folder API/server, database, secret, atau berkas QA sebagai bagian paket statis. Document root dan protokol HTTPS tetap harus diperiksa Firman sendiri. Laporan bahwa situs sudah terbuka tidak membuktikan bahwa manifest PR #114 inilah yang sedang live.

Checklist:

- [x] Situs statis `64.saiba.id` dilaporkan live/dapat dibuka oleh Firman.
- [ ] Cocokkan title yang dilayani (laporan: `V5 RC.6.6`) dengan title artefak `Framecraft`; pastikan file `index.html` di document root berasal dari paket yang disetujui.
- [ ] Verifikasi tampilan/entry Account UI pada halaman live; jangan melakukan login/registrasi karena Backend tetap OFF.
- [ ] Firman memastikan document root dan record DNS mengarah ke hosting yang dimaksud.
- [ ] Firman memeriksa HTTPS/SSL secara langsung; domain dapat dibuka tidak membuktikan protokol atau sertifikat valid.
- [ ] Paket backend/API dan manifest V10 dipastikan benar sebelum upload backend tambahan; tidak ada upload/deploy dalam tugas dokumen ini.

Catatan struktur repositori:

- Pada current `develop@9f7c1bf1081ec8f67f5a266ead37a653533ab140`, `index.html` berjudul `Framecraft`, blob SHA `91b0bfe3944b13785b50dafdc6ba40b7db9239da`; Account UI shell sudah ada pada root.
- `dist/index.html` pada develop@9f7c1bf berjudul `Framecraft`, blob SHA `2100c60b5fb85672f8b87aba88bab2f78abc0de2`; paket distribusi memuat Auth UI. Ini fingerprint repo, bukan identitas build live.
- Merged PR #131 membuat root dan dist sama-sama memuat Account UI shell (root blob `91b0bfe...`, dist `2100c60...`); kedua file kini berada di develop pasca-merge.
- Manifest #114 masih mematok dist lama SHA `ba01fd4ad86663df256fa62a564569c8a7f5f776`; jangan menganggap manifest empat file #114 sudah membawa paket terbaru.
- Laporan Firman 20:23 menyatakan title live masih `V5 RC.6.6` dan tampilan/entry login masih perlu dibereskan; Scans belum bisa mencocokkan file live dengan fingerprint repo.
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
2. Database dan pengguna database dibuat; tiga skema dijalankan dengan urutan benar; semua tabel wajib terlihat.
3. Environment variable tersedia bagi proses PHP; koneksi DB dan hak akses diverifikasi aman.
4. Firman memastikan HTTPS/SSL, PHP 8.1+, PDO MySQL, routing API dan perlindungan akses `server/v9/`.
5. `FC_EMAIL_FROM` valid dan mail transport PHP terbukti menerima email uji; HTTP 202 bukan bukti email terkirim.
6. **NO NOSE harus secara formal CLEARED oleh reviewer berwenang pada exact final candidate SHA.** Selama status `REVIEW_REQUIRED`, backend tetap OFF. Gate wajib/non-waivable; risk acceptance #118/#120 tidak dapat melewati, menggantikan, atau menurunkan NO NOSE.
7. Residual keamanan #118/#120 ditutup dengan perbaikan dan review exact-HEAD; risk acceptance, jika dipertimbangkan, hanya mendisposisikan residual tersebut.
8. Jessica dan Beaked meninjau bukti perbaikan/risk disposition pada exact HEAD.
9. Firman memberi keputusan eksplisit untuk mempertimbangkan aktivasi backend.
10. Hanya setelah seluruh langkah lulus dan persetujuan Firman, aktivasi dilakukan melalui perubahan source terpisah yang ditinjau dan disetujui; hanya Backend flag yang boleh berubah `true`.
11. Paid API dan Provider harus tetap `false`.

Checklist gate backend:

- [ ] Database dan seluruh tabel terverifikasi.
- [ ] Environment variable dan koneksi database terverifikasi.
- [ ] HTTPS/SSL, versi PHP, PDO MySQL, routing API, dan perlindungan `server/v9/` terverifikasi.
- [ ] `FC_EMAIL_FROM` dan mail transport terbukti berfungsi melalui tes yang disetujui.
- [ ] **NO NOSE formal clearance** tercatat oleh reviewer berwenang pada exact final candidate SHA; selama `REVIEW_REQUIRED`, backend tetap OFF.
- [ ] Residual #118/#120 ditutup dan ditinjau Jessica/Beaked; risk acceptance residual tidak dapat melewati NO NOSE.
- [ ] Ada keputusan eksplisit Firman.
- [ ] Perubahan aktivasi ditinjau dan disetujui secara terpisah.
- [ ] Backend tetap OFF sampai seluruh syarat di atas terpenuhi.
- [ ] Paid API tetap OFF (`false`).
- [ ] Provider tetap OFF (`false`).



Panduan ini tidak mengubah konstanta, tidak menyalakan backend, dan tidak melakukan deploy. Saat backend masih OFF, respons API `BACKEND_DISABLED` adalah tanda bahwa gate masih menutup akses, bukan instruksi untuk melewatinya. Residual keamanan #118/#120 di atas adalah blocker tambahan; CI hijau untuk fitur lain tidak menutupnya.

## 5. Preview suara dan status provider

**PR #117 — MERGED 06:26:23 WIB** (merge `71efea1`): preview menggunakan `window.speechSynthesis` dan `SpeechSynthesisUtterance` setelah klik pengguna.

**PR #123 — MERGED 08:15:56 WIB** (merge `22094ea`, sudah ada di develop) adalah riwayat implementasi fallback bahasa Indonesia. Perilaku pemilihan browser-default/non-local dari PR tersebut **bukan kebijakan yang berlaku sekarang dan tidak boleh direkomendasikan** karena browser dapat menggunakan layanan jaringan untuk voice non-lokal.

**Kebijakan suara utama — narasi proyek PR #128 + #131 (local-only, explicit consent):**
- Berlaku untuk narasi proyek privat, bukan seluruh speech di aplikasi. Playback hanya setelah consent eksplisit; checkbox tidak dicentang default; mute/Play saja bukan consent.
- Pilih hanya voice bahasa Indonesia dengan `localService === true`; tolak remote/non-local/unknown/browser-default. Jika tidak ada voice lokal yang memenuhi syarat, jangan berbicara.
- Pada `pagehide`, cabut consent dan batalkan speech; pengguna harus consent lagi sebelum playback berikutnya.

**Jalur terpisah — Style Studio catalog preview PR #136:**
- Hanya setelah klik Play eksplisit; tidak ada autoplay atau speech saat style dipilih.
- Browser SpeechSynthesis membacakan nama style bawaan dan deskripsi katalog yang ditampilkan (konten publik), bukan narasi proyek privat dan bukan audio track/SFX video.
- Prioritaskan voice Indonesia; jika tidak tersedia, browser fallback boleh dipakai dengan `id-ID` diminta. UI mengungkapkan bahwa browser speech service dapat memproses kata katalog publik secara online.
- Pause, mute, native media pause/volume change, pergantian style, tutup gallery, visibility/pagehide, dan export menghentikan utterance.
- Beaked AMAN scoped pada exact #136 HEAD `36f2c59...` menurut checkpoint Jarit; Jessica real-audio QA in progress per handoff, belum ada verdict final di PR API. Focused V8-5 run `49559855048` SUCCESS; keseluruhan CI #136 tetap 17 PASS / 18 FAIL. SFX tetap INCOMPLETE.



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
- **#119 Account UI:** MERGED 08:17:59 WIB (merge `0c29b406`). Develop pasca-#131 memuat Account UI shell pada root dan dist; `js/auth-ui.js` menonaktifkan form ketika Backend OFF. Tampilan hosting belum diverifikasi dan login tidak boleh dianggap aktif.
- **#122 Google sign-in:** MERGED 11:52:07 WIB; pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`, merge commit #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868` (ancestor dari current develop@9f7c1bf). Exact pre-merge CI 20/20 check-runs PASS; Actions 14/14 pull_request + 1/1 push PASS. Callback 120/600, start 10/900; cleanup CLI bounded included, cron not live. Merge belum membuktikan pemasangan atau aktivasi di situs live.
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
9. **Aktivasi dan login:** backend masih OFF; registrasi, login, `/api/v9/me`, dan Google callback belum diuji live. Firman melaporkan tampilan/entry login masih perlu dibereskan.
10. **UI Akun:** #119 sudah MERGED; develop pasca-#131 memuat Account UI shell di root dan dist. `js/auth-ui.js` tetap fail-closed dan menonaktifkan form ketika Backend OFF. Pemasangan pada situs live belum dikonfirmasi.
11. **Google sign-in:** MERGED 11:52:07 WIB; pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`, merge commit #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868`; develop terkini `9f7c1bf1081ec8f67f5a266ead37a653533ab140` (merge #131). Exact pre-merge CI 20/20 check-runs PASS; Actions 14/14 pull_request + 1/1 push PASS. Callback 120/600, start 10/900; cleanup CLI bounded termasuk, cron belum live. Tidak berarti sudah deploy/live-tested.

Firman sudah login sendiri ke cPanel. Saya tidak mengakses cPanel dan tidak meminta atau menangani kredensial. Jangan mengirim password database, session secret, cookie, atau kredensial cPanel ke GitHub atau chat.


## 8. Login Google — persiapan saja, belum boleh dikonfigurasi

**Status merge #122 (15 Desember 2026, 11:52:07 WIB):**

- PR #122: **CLOSED / MERGED oleh Firman**; branch `feat/v10-google-oauth` → `develop`.
- Snapshot historis saat itu: exact HEAD sebelum merge `82c1822278bdfb06857da4752fd92b84c981af8e`; merge commit #122 `a3c79f1d3b27f1d9a08da8e1f9cd31d9f2530868`; develop setelah merge #125 `3756a0b6ba09b05bba88e320c8e5fed283be6ea6` (26 commits ahead / 0 behind dari merge #122 pada saat itu); setelah #126 merge, develop pada recheck historis tersebut `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5` menjadi 35 commits ahead / 0 behind dari merge #122. Base sebelum merge `develop@c788f563d15a317fea76922a28e7a992d24dc020`; 19 files, 54 commits, 54 ahead / 0 behind terhadap base tersebut.
- CI pada exact pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`: **20/20 check-runs SUCCESS**; Actions **14/14 pull_request + 1/1 push SUCCESS**.
- Callback IP budget 120/600 detik dan start IP budget 10/900 detik tetap terpisah. Cleanup OAuth bounded CLI ikut masuk ke merge; cron belum dikonfigurasi.
- Komentar Jessica HOLD `706279...` dan Beaked PASS scoped `6b5405...` tetap merupakan review pada SHA lama, bukan full-head review atas `82c1822278bdfb06857da4752fd92b84c981af8e`. Catatan ini tidak mengubah fakta bahwa Firman telah merge; gate produksi/live tetap terpisah.
- Pada current `develop@9f7c1bf1081ec8f67f5a266ead37a653533ab140`, Backend, Paid API, Provider, dan Google OAuth semuanya **false/OFF**. Tidak ada migrasi produksi, email nyata, konfigurasi kredensial, cron live, deploy, atau aktivasi. NO NOSE tetap `REVIEW_REQUIRED`.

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

### Urutan serial dan jalur terpisah — live control terbaru

1. **#136 Style Studio voice-fix — slot aktif pertama:** OPEN/DRAFT, exact HEAD `36f2c59dfa4d042f999484112b04b8b4ef3f7be4`, base develop@9f7c1bf, 1 ahead / 0 behind, five files. Exact checks 35 = 17 PASS / 18 FAIL. Focused V8-5 run 49559855048 PASS (43/43 tests + root/dist parity). Beaked AMAN scoped per Jarit; Jessica real-audio QA in progress per handoff, final evidence not yet posted to PR API. Firman decides whether wider CI failures block #136. Scans does not edit #136.
2. **#127 install guide — this PR / next serial slot:** OPEN/DRAFT; this document commit is the current HEAD (exact SHA in PR body/Issue #40), prior HEAD `a895a732...` had 1/1 generic Character Studio QA SUCCESS. Base develop@9f7c1bf; compare is ahead-only from develop; exact count is maintained in PR body/Issue #40 because this document commit advances the parent. PR API base.sha `3756a0b...` and changed_files=18 remain inconsistent with live compare. Current commit's exact-head CI is recorded in PR body/Issue #40; generic Character Studio QA is not docs acceptance. Beaked HOLD on prior HEAD; Jessica exact-head verdict not found; James audit pending; formal PR reviews 0. Keep DRAFT/HOLD.
3. **#134 Auth UI — after #127 / Firman disposition:** OPEN/DRAFT, live exact HEAD `585d8b9af4107837521fc68fcf9a5b042d1ad3d9`, base develop@9f7c1bf, compare 11 ahead / 0 behind, five paths. Exact check-runs 36 = 18 PASS / 18 FAIL. Auth Membership `49562264673`, Google OAuth `49562264536`, V8-5 `49562264615` all SUCCESS on exact HEAD. Source-pack fix `AUTH_UI_SOURCE=23450` and canonical dist parity are present. Overall CI not green; fresh reviewer gates still required. Old pins `2a38490...` and `c461453...` are superseded.
4. **#133 docs child — after #134 final:** OPEN/DRAFT, exact HEAD `a5bec4ce529285268a651971731b026b41139a9a`; base branch #127 is this document commit (exact SHA in PR body/Issue #40), PR API base.sha `b16f424...` stale. Compare #127→#133 DIVERGED (merge-base `4ab5f5a...`; exact live ahead/behind count is maintained in PR body/Issue #40 because #127 is this document commit); #134→#133 DIVERGED 7 ahead / 72 behind (merge-base `3756a0b...`). Exact check 1/1 PASS, push run 1/1 PASS, PR-event runs 0; mergeable=false. Child owner must restack only after authorized parent final, then sync docs/workflow/body and rerun PR-event CI. Scans does not edit #133.
5. **#135 / #66 — separate V6 hosting track:** #135 OPEN/DRAFT at `b47f5fca841d84fc392240bf9ec1de4256016093`, base #66 branch tip `27f81c5...`, 4 ahead / 0 behind, four HTML files, exact checks 0. Parent #66 remains OPEN/DRAFT with 19-script-order/behavior-parity blocker. Do not place #135 in V10 serial or retarget it to #134.
6. **#131 already MERGED** by Firman; exact PR HEAD `e2c12791bb7d1a292b70767e7253c6b2892a7d08`, merge/current develop `9f7c1bf1081ec8f67f5a266ead37a653533ab140`. Pagehide cancellation/consent revoke are in develop. STOP all #131 work/review/push.
7. #126 and #128 are also MERGED; do not duplicate their changes.
8. All remaining open PRs and exact HEAD/base/check-run status are listed in the 19-PR live registry table above. CI PASS is not merge approval; legacy PRs with zero/failing checks remain HOLD.
9. NO NOSE = REVIEW_REQUIRED, mandatory/non-waivable/fail-closed. Backend/Paid API/Provider/Payment/Google OAuth remain OFF. Merge/deploy/activation remain Firman's decision.

### Yang harus dilakukan Firman nanti — jangan dilakukan sekarang

1. PR #126 sudah MERGED oleh Firman 15:47:07 WIB pada exact HEAD `498b6625335d7483f8c9e70e44245821f36c59d2` (merge commit `a3fe53d6d71fedc21ba0b73fbbc7c9dcceecd7f5`, ancestor dari develop@9f7c1bf). Merge bukan deploy/aktivasi. NO NOSE tetap REVIEW_REQUIRED dan residual #118/#120 tetap gate terpisah; jangan menyalakan Backend/OAuth.
2. Setelah seluruh callback/HTTPS/security gates lulus dan ada persetujuan eksplisit Firman, Firman sendiri dapat menyiapkan OAuth Client ID tipe **Web application** di Google Cloud serta mendaftarkan redirect URI final. Jangan lakukan tahap ini sekarang.
3. Simpan `FC_GOOGLE_CLIENT_ID` dan `FC_GOOGLE_CLIENT_SECRET` hanya pada server environment/PHP hosting. Firman mengelola nilainya sendiri; jangan meminta atau mengirim kunci/kredensial ke tim.

### Status OFF dan checklist

Pada current `develop@9f7c1bf1081ec8f67f5a266ead37a653533ab140`, `server/v9/provider-config.php` menetapkan Backend, Paid API, Provider, dan Google OAuth `false`. Jangan menyalakan flag atau menjalankan migration `server/v9/google-oauth-migration.sql`.

- [x] CI #122 exact pre-merge HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`: 20/20 check-runs SUCCESS; Actions 14/14 pull_request + 1/1 push SUCCESS.
exact HEAD `82c1822278bdfb06857da4752fd92b84c981af8e`
- [x] Source fix schema tetap ada: canonical `VARCHAR(32)`, upgrade migration dari `VARCHAR(16)`, strict-mode same-session fixture (3 allowed / 1 limited) dan migration round-trip; file schema/migration/fixture tidak berubah pada enam commit terakhir. Jangan jalankan migration produksi tanpa izin Firman.
- [ ] Cron expiry cleanup OAuth server-side cPanel dijadwalkan setiap 5 menit; PHP CLI binary dan absolute script path diverifikasi; exit status/output dimonitor. Expected `SKIPPED: V9 backend or Google OAuth is disabled; no database connection opened.` dengan exit code `0` saat production flags OFF membuktikan invocation saja, bukan purge. Uji purge nyata hanya pada isolated disposable test environment/database; jangan pernah menyalakan production flags untuk pengujian. Wajib sebelum aktivasi Google OAuth; **jangan konfigurasi sekarang**.
- [ ] HTTPS/SSL valid dan build live dicocokkan dengan artefak repositori.
- [ ] Keputusan merge dan deploy diberikan Firman secara terpisah.
- [ ] Backend/OAuth baru dipertimbangkan setelah semua gate di atas; Paid API dan Provider tetap OFF.

Tidak ada Google Client ID/Secret yang dikonfigurasi atau dibagikan sebagai bagian pekerjaan ini; konfigurasi hosting belum diverifikasi. Tidak ada migrasi, panggilan Google nyata, atau callback live. **Jangan membuat OAuth client, mengisi kunci, atau mencoba login sekarang.** NO NOSE tetap `REVIEW_REQUIRED`.
## Batas pekerjaan dokumen ini

Pembaruan ini hanya mengubah `docs/v10-installation.md` pada branch PR #127 yang sudah ada; tidak membuat PR baru. Refresh registry mencatat semua 20 PR OPEN, termasuk #137 `ca03f54...` (legacy QA bridge), memperbarui #134 ke live HEAD `585d8b9...`, #136 `36f2c59...`, #133 parent divergence (angka live dipelihara di PR body/Issue #40 karena #127 adalah self-referential parent), serta #135 sebagai jalur terpisah child #66. #131 tetap MERGED. Tidak ada perubahan source/runtime/auth implementation dan tidak ada edit PR lain. Perubahan dokumentasi ini menggerakkan HEAD #127 sehingga CI/reviewer verdict wajib re-pin pada SHA baru. PR #127 tetap DRAFT/HOLD.

Tidak ada perubahan aplikasi/source/runtime, backend, konfigurasi produksi, database, secret, workflow, upload, deploy, pembayaran, migrasi, cron, atau aktivasi. Backend, Paid API, Provider, Payment, dan Google OAuth tetap OFF; secret/kunci server-side only. NO NOSE = REVIEW_REQUIRED tetap wajib fail-closed dan tidak dapat di-waive. Situs statis yang live bukan bukti bahwa login aktif. Merge/deploy/aktivasi tetap keputusan Firman.
