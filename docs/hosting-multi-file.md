# Hosting candidate — partial, not the requested 19-script runtime

Parent: S10 PR #65. The 19 JS source packs are copied unchanged from the S10 tree for traceability; do not load them individually. ORDER has 83 interleaved JS fragments; loading each module once cannot reproduce that order. The host CSS source pack contains five HTML style wrappers; distribution CSS extracts their bodies in original order. The loader uses one external classic script (js/app.js) and one CSS link. No inline host script or style blocks, no legacy.js. This fallback does not comply with the 19-script runtime requirement.

Upload contents of dist-hosting/ to an HTTPS static host preserving js/ and css/. Runtime requires index.html, js/app.js and css/host.css; the other 19 JS packs are not loaded. Browser smoke NOT TESTED: local HTTP navigation failed with ERR_BLOCKED_BY_ADMINISTRATOR. Static node syntax checks passed locally; full behavior equivalence unverified. Source pack sizes checked against S10 tree; shell and CSS compared directly. JS extracted from actual S10 assembled distribution in exact ORDER; SAMA. No application logic changes in source.

## Assembler JS fragment order (83 entries)

1. js/core.js — 537 bytes
2. js/project-model.js — 1767 bytes
3. js/demos.js — 4085 bytes
4. js/project-model.js — 555 bytes
5. js/style-gallery.js — 7821 bytes
6. js/project-model.js — 6538 bytes
7. js/project-flow.js — 1 bytes
8. js/storage.js — 1274 bytes
9. js/project-model.js — 1669 bytes
10. js/storage.js — 75 bytes
11. js/project-model.js — 904 bytes
12. js/storage.js — 2022 bytes
13. js/preview.js — 211 bytes
14. js/scenes.js — 167 bytes
15. js/core.js — 254 bytes
16. js/storage.js — 1120 bytes
17. js/core.js — 115 bytes
18. js/narration.js — 2417 bytes
19. js/scenes.js — 7992 bytes
20. js/narration.js — 5700 bytes
21. js/core.js — 308 bytes
22. js/narration.js — 473 bytes
23. js/preview.js — 10052 bytes
24. js/core.js — 346 bytes
25. js/scenes.js — 183 bytes
26. js/storage.js — 157 bytes
27. js/project-flow.js — 2753 bytes
28. js/demos.js — 3385 bytes
29. js/project-model.js — 446 bytes
30. js/scenes.js — 1243 bytes
31. js/narration.js — 6206 bytes
32. js/scenes.js — 547 bytes
33. js/demos.js — 2330 bytes
34. js/wizard.js — 5158 bytes
35. js/demos.js — 331 bytes
36. js/wizard.js — 921 bytes
37. js/clipboard.js — 207 bytes
38. js/wizard.js — 17 bytes
39. js/batch.js — 1816 bytes
40. js/wizard.js — 902 bytes
41. js/batch.js — 5828 bytes
42. js/clipboard.js — 7252 bytes
43. js/narration.js — 761 bytes
44. js/demos.js — 230 bytes
45. js/clipboard.js — 308 bytes
46. js/batch.js — 3030 bytes
47. js/runtime-sources.js — 17094 bytes
48. js/batch.js — 5983 bytes
49. js/preview.js — 515 bytes
50. js/batch.js — 1314 bytes
51. js/project-flow.js — 114 bytes
52. js/batch.js — 61 bytes
53. js/wizard.js — 35 bytes
54. js/frame-capture.js — 526 bytes
55. js/core.js — 75 bytes
56. js/frame-capture.js — 8094 bytes
57. js/video-export.js — 131 bytes
58. js/muxer.js — 4108 bytes
59. js/core.js — 755 bytes
60. js/video-export.js — 17157 bytes
61. js/narration.js — 32773 bytes
62. js/runtime-sources.js — 39934 bytes
63. js/narration.js — 10727 bytes
64. js/batch.js — 8294 bytes
65. js/narration.js — 2203 bytes
66. js/project-flow.js — 205 bytes
67. js/wizard.js — 2256 bytes
68. js/demos.js — 716 bytes
69. js/wizard.js — 1653 bytes
70. js/narration.js — 2121 bytes
71. js/batch.js — 4308 bytes
72. js/narration.js — 2285 bytes
73. js/storage.js — 3900 bytes
74. js/project-flow.js — 1178 bytes
75. js/style-gallery.js — 1 bytes
76. js/environment.js — 5388 bytes
77. js/style-gallery.js — 11973 bytes
78. js/style-media.js — 100100 bytes
79. js/style-gallery.js — 123 bytes
80. js/style-media.js — 80340 bytes
81. js/style-gallery.js — 6272 bytes
82. js/device-audit.js — 6796 bytes
83. js/project-flow.js — 8625 bytes

Loader order: js/app.js only. Its contents are the 83 original fragments in order. Individual script-tag order: BEDA / not implemented.
