# FC-025/026 — exact-version upstream source evidence (partial)

Source tag v12.15 resolves to upstream commit 71aa99d37c02a7b4c435275ca9ef50e612f6efa1. Retrieved tagged files through GitHub on 2026-12-09; source-level evidence only, not authenticated binary provenance.

| File | Git blob | Evidence |
|---|---|---|
| [LICENSE](https://github.com/ffmpegwasm/ffmpeg.wasm/blob/71aa99d37c02a7b4c435275ca9ef50e612f6efa1/LICENSE) | 3032c67441859d69c3b02d150c5abdfbdef2a919 | MIT, copyright 2019 Jerome Wu |
| [Wrapper metadata](https://github.com/ffmpegwasm/ffmpeg.wasm/blob/71aa99d37c02a7b4c435275ca9ef50e612f6efa1/packages/ffmpeg/package.json) | bf68fe14988392448223edbc5494599a512ba2d1 | @ffmpeg/ffmpeg 0.12.15, MIT, dependency @ffmpeg/types ^0.12.4 |
| [Core metadata](https://github.com/ffmpegwasm/ffmpeg.wasm/blob/71aa99d37c02a7b4c435275ca9ef50e612f6efa1/packages/core/package.json) | 96ad5a9cf7a2c1a02d72f54d8c80c9ee84f1fa94 | @ffmpeg/core 0.12.10, GPL-2.0-or-later, single-thread |
| [Dockerfile](https://github.com/ffmpegwasm/ffmpeg.wasm/blob/71aa99d37c02a7b4c435275ca9ef50e612f6efa1/Dockerfile) | 51275c46464831a9d8460ece519f83cdc4d42db4 | Emscripten 3.1.40, FFmpeg n5.1.4, GPL enabled |
| [Configure script](https://github.com/ffmpegwasm/ffmpeg.wasm/blob/71aa99d37c02a7b4c435275ca9ef50e612f6efa1/build/ffmpeg.sh) | da89c451aea5e09e36222fb069728d282661559d | cross compilation and single-thread build flags |

## Recipe dependency leads
The tagged Dockerfile names x264 (4-cores), x265 (3.4), libvpx (v1.13.1), LAME (master), Ogg (v1.3.4), Theora (v1.1.1), Opus (v1.3.1), Vorbis (v1.3.3), zlib (v1.2.11), libwebp (v1.3.2), FreeType (VER-2-10-4), FriBidi (v1.0.9), HarfBuzz (5.2.0), libass (0.15.0), zimg (release-3.0.5). This is recipe-level inventory, not actual binary codec enumeration. Branch references including master require exact historical resolution; no independent binary rebuild or matching attestation obtained. Root MIT notice is not the core's complete GPL/dependency notice bundle. FFmpeg legal guidance: https://ffmpeg.org/legal.html.

## Observed QA inventory
Raw CI job https://github.com/firmanbijak/Framecraftmotion/actions/runs/48292876118/job/148264630071, tested merge 275cdf254c003d395231038ca67ff556939f0920. Eight vendor entries, no standalone notice. All digests below are OBSERVED, not approved pins.

| File | Bytes | SHA256 |
|---|---:|---|
| 814.ffmpeg.js | 3177 | 976f4174ae7da80c0d4f9523ee6dde3ecbce7dc2ee392b2a5322049abb9b8627 |
| 814.ffmpeg.js.map | 13661 | f34fb9c964fb2d9ad2faa474b897f5fba5a9b64844d86affe3b2daaf5ecc9c82 |
| core-package.json | 943 | 2d55b1f6df4c62955f286ae41b7ca6b27bb4165136ca7572d4101abe147695e0 |
| ffmpeg-core.js | 112059 | b266ab5b952555881dd6310663986994a182acb2b7ff25cf10a25f7a37ac2b21 |
| ffmpeg-core.wasm | 32232419 | 9f57947a5bd530d8f00c5b3f2cb2a3492faa7e5d823315342d6a8656d0a6b7b7 |
| ffmpeg-package.json | 1615 | 7683753da6b5362d8ed172bf404842d740e3c24f83c0a36e7d89ef0372ad6995 |
| ffmpeg.js | 4420 | ad4cfe957589995dea03fc8de1fd5e9f5cb4558a7282913172203082a65bbfaa |
| ffmpeg.js.map | 22121 | b32ef2b9d2e45050e6d7ae46dc0b8e9f2704b8128def0df280d58200896d0671 |

Next: obtain exact dependency revisions and notices, actual compiled codec inventory, corresponding source delivery and build evidence, independent approved tarball hashes/signatures or attestations, legal review. Whole ZIP byte reproducibility NOT VERIFIED. FC-025/026 FAIL. No distribution or approved lock.

## Final link and signature limitations

[Final linker script](https://github.com/ffmpegwasm/ffmpeg.wasm/blob/71aa99d37c02a7b4c435275ca9ef50e612f6efa1/build/ffmpeg-wasm.sh), Git blob d36b1742995e1cb91771626f451e9db19992f8ff, retrieved at exact commit. It links FFmpeg libraries, SDL2 Emscripten port and workerfs, includes src/bind/ffmpeg/{export.js,export-runtime.js,bind.js} and src/fftools C sources including ffprobe. These source trees, toolchain/port revisions and patches must be included in corresponding-source review. GPT-3 reported upstream commit signature verification false (unsigned); this is not evidence of compromise or an authenticated source-to-binary link. Exact dependency commits and image digests still missing. Registry archive/attestation retrieval remains blocked in GPT-3 environment; no approved hash inferred.
