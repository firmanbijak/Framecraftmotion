# Native V5 — physical device acceptance overlay (Issue #35)

**NOT TESTED on physical devices.** This current matrix supersedes the historical WASM matrix for native V5 only; retain all historical procedure and evidence below. Use approved trusted HTTPS staging only, no QA ZIP deployment, no vendor installation. Actual model/OS/browser/version, capability, requested and actual container/codec (unknown if browser does not report), independent QA decode, measured timing and outcome must be recorded without user project/account data. Unsupported is not PASS. No silent format/timing downgrade.

| Actual device/browser | Native MP4 | Native WebM | Explicit Quick MP4 | Explicit Quick WebM | Workflow/download |
|---|---|---|---|---|---|
| Android midrange / Chrome | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| Android flagship / Chrome | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| iPhone / Safari | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| iPad / Safari | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| Windows / Chrome or Edge | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| macOS / Safari or Chrome | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |

Native precise diagnostic: explicit WebCodecs MP4/WebM 480x854/24fps/1s, decode and seek .9s, JSON report; unsupported/cancel/retry and preserved project/controls. Quick Export separately via actual Video UI, supported MIME only, reported codec or unknown and measured timing; no exact realtime guarantee. FC-034 disclosure correction pending Issue #36 verification. Native exact frame count ceil(duration × FPS), dimensions and existing tolerance; independent probe on QA computer. VP9 untested. Preserve backup/import/refresh/storage, portrait/landscape, preset, visibility/abort/no-partial and retry checks. Physical long/high-resolution (3/9/30/60/120s as supported, 480p/720p/1080p/1440p/4K), memory/thermal, real AI Classic/Cinematic, privacy/security, trusted hosting, full creative acceptance and public packaging remain open. Prior desktop CI and stacked diagnostic evidence are scoped, not physical device certification. Historical text and matrix below remain intact.

---

# Framecraft RC.6.6 — Checklist validasi perangkat nyata

**Status awal: belum diuji di perangkat fisik.** Jalankan pada staging HTTPS setelah vendor resmi terpasang. Gunakan perangkat aktual, bukan mode responsive browser. Catat model, OS, browser dan versinya secara manual; jangan memasukkan data proyek atau akun ke laporan. End user tidak menginstal software.

| Perangkat | WebCodecs MP4 | WebCodecs WebM | WASM MP4 | WASM WebM | Workflow & download |
|---|---|---|---|---|---|
| Android kelas menengah / Chrome | TBD | TBD | TBD | TBD | TBD |
| Android flagship / Chrome | TBD | TBD | TBD | TBD | TBD |
| iPhone / Safari | TBD | TBD | TBD | TBD | TBD |
| iPad / Safari | TBD | TBD | TBD | TBD | TBD |
| Windows / Chrome atau Edge | TBD | TBD | TBD | TBD | TBD |
| macOS / Safari atau Chrome | TBD | TBD | TBD | TBD | TBD |

## Langkah uji
1. Backup JSON, buka staging HTTPS, cek tampilan portrait/landscape, clipboard copy/paste, preview, penyimpanan dan impor JSON.
2. Di langkah Video, buka **Uji ekspor perangkat (RC.6.6)**. Jalankan keempat kombinasi encoder/format satu per satu. Simpan laporan JSON masing-masing. Jika unsupported, tandai unsupported dengan alasan; jangan dianggap lulus. Untuk perangkat target harus ada sekurangnya satu jalur presisi yang bekerja untuk format yang dijanjikan.
3. Impor proyek Classic dan Cinematic yang valid; ekspor 3 dan 9 detik pada 480p/24. Ulangi 720p/30 dan 1080p/30 jika perangkat mampu, tanpa downgrade diam-diam. Uji download dan putar hasil di pemutar perangkat. Verifikasi jumlah frame, dimensi, dan durasi dengan FFprobe di komputer QA (bukan syarat end user). Toleransi durasi maksimal satu frame + 5 ms; frame count harus tepat ceil(durasi × FPS), resolusi tepat sesuai pengaturan.
4. Lanjutkan 30 dan 60 detik dengan batas frame/ukuran yang didukung. Uji 120 detik, 1440p, 4K hanya pada jalur/perangkat yang mendukung; WASM beta saat ini dibatasi 1800 frame dan 1080p piksel. Catat waktu proses, peak memory bila alat OS tersedia, suhu/battery secara terukur bila memungkinkan; jika tidak tersedia tulis N/A. Jangan memaksakan perangkat terlalu panas.
5. Batalkan ekspor, pindah tab, kunci layar (jika aman), buka kembali; pastikan tidak ada download parsial dan proyek masih tersedia. Uji refresh, gagal load vendor, storage penuh, dan retry. Catat bahwa resume checkpoint belum ada.
6. Uji hasil AI eksternal nyata untuk Classic/Cinematic, style lock lintas batch, sandbox dan keamanan produksi; review lisensi vendor dan konfigurasi hosting.

## Gate Stable
Tidak boleh mengklaim lulus hanya dari emulasi. Jalur presisi dan format yang dijanjikan harus lolos pada perangkat target, download dapat digunakan, tidak ada korupsi proyek atau downgrade tersembunyi, pengujian durasi panjang serta kualitas kreatif dan keamanan selesai. Catat batas perangkat yang tidak mampu.
