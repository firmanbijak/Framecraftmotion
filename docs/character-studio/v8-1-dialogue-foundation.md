# V8-1 — Fondasi data dialog dua karakter

Status: fondasi data saja, mengikuti Jarit Prep V8 Issue #40 komentar 7666259958 (V8-01).

## Scope

- Kontrak framecraft.dialogue schema v1 sebagai properti proyek opsional.
- Tepat dua peserta yang merujuk ke Character DNA ID + assetVersion yang sudah dipin di proyek.
- Voice profile terpisah per karakter: source, provider/voice/model identifier bila relevan, language, settingsRevision.
- Baris dialog memiliki stable ID, scene ID, urutan, speaker, teks kanonis, bahasa, pauseBeforeMs.
- Order per scene dimulai dari 1 dan kontigu; speaker bergantian pada baris berturutan dalam scene; kedua karakter wajib berbicara.
- M02 load/save memvalidasi dan mempertahankan dialog; proyek lama tanpa dialog tetap kompatibel.

## Fail-closed dan kompatibilitas

- Kedua participant harus cocok persis dengan ID/version dalam project.characterRefs. M20 structural validation bukan authorization.
- assertCharacterAuthority menolak kecuali M20 mengembalikan allowed=true. Resolver M20 pada develop sekarang unavailable, sehingga eksekusi dialog DENIED. Tidak ada authority, owner, license, atau entitlement yang dikarang.
- NO NOSE tetap REVIEW_REQUIRED; fondasi ini tidak mengubah atau menilai DNA visual.
- Duplicate/prototype keys, field salah, referensi/versi/scene asing, line ID duplikat, order tidak kontigu, speaker berturut-turut sama, voice identity duplikat, dan pause di luar durasi scene ditolak.
- Project format tetap v4. Proyek lama tanpa dialog tidak dimutasi. Bila dialog hadir tetapi Character refs/scene context tidak valid, load/save ditolak, bukan dibuang diam-diam.

## Di luar V8-1

Tidak ada UI/editor, playback, audio asset/blob, IndexedDB, recorder/mic, subtitle/VSM/EVAL, queue/cache/retry, mixing, renderer/audio timeline, mux/export, provider/API invocation, backend, payment, deployment, model download, atau secret storage. Tidak ada API key di browser dan tidak ada akses network/audio/storage baru. M20 tetap deny-all; merge tetap keputusan Firman.
