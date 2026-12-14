# Fonts

Self-hosted WOFF2 files for generated reports. Both families are licensed under the SIL Open Font License 1.1; each folder keeps its `OFL.txt`.

| Family | Files | Source |
| --- | --- | --- |
| TikTok Sans (variable, weight + optical size) | `tiktok-sans/` latin and latin-ext | `@fontsource-variable/tiktok-sans` 5.3.1, from https://github.com/tiktok/TikTokSans |
| Lilex (variable, weight) | `lilex/` latin and latin-ext | `@fontsource-variable/lilex` 5.3.1, from https://github.com/mishamyrt/Lilex |

The `-ext` files are Latin Extended subsets; browsers fetch them only when a page uses those characters (see `unicode-range` in `src/summarize/report.css`).
