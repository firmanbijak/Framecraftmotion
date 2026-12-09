# Native V5 — operating overlay (PRD v1.6.27; Issue #35)

**Current candidate procedure takes precedence over the historical RC.6.6 hybrid instructions below.** FFmpeg.wasm is deferred from V5 distribution; no vendor installation, automatic WASM fallback or download. Historical license/provenance FAIL remains recorded. No user installation, no server encoding. Internal isolated QA only: `python setup-native.py --qa-only` produces `framecraft-v5-native-qa-only.zip` (three allowlisted files, no dependencies, distribution_approved=false); default invocation refuses. Never deploy/distribute this or an old QA ZIP. Public release packaging is not approved.

Auto selects a supported native WebCodecs candidate; explicit MP4/WebM must not silently change format. Quick Export (MediaRecorder) requires explicit selection, supported MIME and matching reported container; display browser-reported codec or unknown, never infer from container, and measured realtime timing (not frame-exact). Codec disclosure correction is tracked by Issue #36; do not claim it passed before verification. Native H.264 MP4 and VP8 WebM have scoped CI evidence; VP9 remains untested. Use only authorized isolated QA or approved trusted HTTPS staging; actual hosting certification is pending. Local/offline execution behavior remains unchanged; security policy approval separate.

Video > Uji ekspor perangkat: native WebCodecs MP4/WebM, synthetic 480x854/24fps/1s decode and seek .9s. Save JSON manually; no project data or automatic upload. Explicit Quick Export is tested separately via actual Video export, not this precise diagnostic. Unsupported, cancellation, retry, long/high-resolution, physical devices, real AI, privacy/hosting and creative acceptance require evidence. Keep backup JSON and existing mobile presets/guardrails; no silent downgrade. See DEVICE-CHECKLIST native overlay. All material below is retained historical reference, not current native setup instruction.

---

# Framecraft RC.6.6 — Hybrid Export (experimental)

Paket ini **belum berisi binary FFmpeg.wasm**. Akses npm diblokir di lingkungan build. WebCodecs tetap tersedia pada browser yang mendukung. FFmpeg.wasm membutuhkan pemasangan vendor satu kali oleh administrator, bukan oleh pengguna aplikasi. Tidak ada encoding server maupun API AI.

## Internal QA saja — distribusi diblokir
1. Gunakan checkout terisolasi, tanpa data pengguna. Jalankan `python setup-ffmpeg.py --qa-only` untuk membuat fixture internal `framecraft-v5-rc.6.6-qa-only.zip`.
2. Perintah default tanpa flag berhenti sebelum download atau output release. Lock belum disetujui dan verifier release belum diimplementasikan. Jangan unggah ZIP QA atau ZIP lama ke cPanel; jangan gunakan pemasangan manual sebagai jalan pintas.
3. Pengujian encoder dilakukan pada origin HTTPS terisolasi. Bukti exact-version notice, corresponding source, build dan codec inventory, independent digest approval serta review lisensi diperlukan sebelum distribusi. Paket QA bukan bukti pemenuhan kewajiban lisensi.

Mode Otomatis: WebCodecs lalu FFmpeg.wasm; MediaRecorder harus dipilih eksplisit (timing realtime dapat meleset). Jika vendor gagal dimuat, tampil pesan dan tidak ada fallback realtime. Tidak ada CDN saat aplikasi berjalan; file video tetap lokal. WASM single-thread tidak memerlukan SharedArrayBuffer. Batas percobaan 1800 frame, 1920×1080 piksel, 64 MiB PNG per segmen target satu detik dan 96 MiB hasil terkompresi pada profil standar; perangkat mobile atau RAM terdeteksi <=4 GiB menggunakan 16 MiB PNG, segmen target 0,5 detik, dan 48 MiB hasil terkompresi; ini guard, bukan jaminan RAM. CFR target ceil(durasi × FPS)/FPS, beda maksimal satu frame pada durasi pecahan.

Referensi: https://ffmpegwasm.netlify.app/docs/getting-started/usage/ dan https://ffmpegwasm.netlify.app/docs/api/ffmpeg/classes/ffmpeg/ . Sebelum distribusi eksternal apa pun, periksa kewajiban lisensi core GPL-2.0-or-later dan komponen codec, serta lisensi wrapper MIT; pemasang mempertahankan file lisensi paket bila tersedia. Jangan menganggap lisensi wrapper berlaku untuk core. Pengujian WASM terisolasi tersedia dalam CI; bukan sertifikasi perangkat atau hosting.

## Mobile RC.6.6
User tidak perlu instalasi. Default perangkat mobile 480p/24 FPS; preset Seimbang 720p/30, Tinggi 1080p/30, atau pengaturan manual. Cek dukungan encoder hanya memeriksa konfigurasi, bukan jaminan keberhasilan. Ekspor dibatalkan jika dokumen menjadi hidden, tidak ada file parsial; buka lagi dan ulangi ekspor. Wake Lock diminta jika browser mendukung, tetapi tidak menjamin layar tetap aktif. Autosave lokal tetap terbatas kuota browser; simpan backup JSON. Pembatasan buffer mengurangi risiko, bukan ukuran RAM aktual. Tidak ada resume checkpoint atau rendering background.

## RC.6.6 — Uji ekspor perangkat
Sesudah deploy HTTPS, buka langkah Video, bagian Uji ekspor perangkat (RC.6.6). Pilih WebCodecs atau FFmpeg.wasm secara eksplisit, MP4 atau WebM, lalu Jalankan uji ekspor. Uji sintetis lokal 1 detik/24 FPS/480×854 memeriksa pipeline frame, encoding, metadata decode dan seek 0,9 detik tanpa mengganti proyek atau pengaturan video. Unduh laporan JSON; ulangi untuk kombinasi lain. Tidak ada pengiriman laporan otomatis. Uji pendek tidak memvalidasi ekspor panjang atau RAM/suhu. Jika vendor belum dipasang, uji WASM gagal dengan pesan kesalahan; tidak ada fallback realtime. Lihat checklist perangkat nyata sebelum produksi.
