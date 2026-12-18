# Bukti Teknis Tambahan Capstone

Dokumentasi ini melengkapi [checklist teknis](capstone-checklist-teknis.md) dengan bukti perencanaan, integrasi dan deployment yang dapat diperiksa. Status bukti diperiksa pada 18 Desember 2026.

## Mockup sebelum implementasi

Arsip mockup asli memperlihatkan delapan halaman rancangan ketika produk masih bernama ReachLab. Tanggal modifikasi berkas pada arsip kerja: 10 November 2026, pukul 20.08 WIB. Rancangan memuat data contoh untuk mendemonstrasikan alur penggunaan.

![Overview mockup awal ReachLab sebelum implementasi](bukti/mockup/overview-2026-11-10.png)

Pada 12 November 2026 pukul 09.02 WIB, mockup telah memakai nama NobNob dan identitas visual merah muda. Contoh berikut memperlihatkan rancangan daftar Posts dan Dashboard. Implementasi CRUD Posts tercatat pada [commit 49de4e1](https://github.com/NobNobAI/nobnob-ai/commit/49de4e1f1801f1e6384953aba842e667bea425b4) tanggal 19 November 2026. Implementasi agregasi Analytics tercatat pada [commit f060bc7](https://github.com/NobNobAI/nobnob-ai/commit/f060bc7c317776911ac381b635967837f471b024) tanggal 23 November 2026.

![Mockup daftar Posts NobNob](bukti/mockup/posts-2026-11-12.png)

![Mockup Dashboard NobNob](bukti/mockup/dashboard-2026-11-12.png)

## Format API Full-Stack sebelum implementasi

Kontrak awal disusun pada 19 November 2026 dalam [commit 5a7e50e](https://github.com/NobNobAI/nobnob-ai/commit/5a7e50e5886ee7c757a3576dec986368d98a2adb). Dokumen dan fixture dikerjakan Cleo melalui [PR #4](https://github.com/NobNobAI/nobnob-ai/pull/4) yang bertujuan mengoordinasikan kontrak antara Cleo, Mada, dan Novan. PR digabungkan oleh akun Mazees pada 22 November 2026 pukul 22.28 WIB, sebelum implementasi Calendar dan Analytics pada 23 November.

| Bagian kontrak | Bukti implementasi |
| --- | --- |
| Format tanggal WIB, filter periode, dan status Calendar | [Route Calendar](../../src/app/api/calendar/route.js) · [Commit implementasi Calendar](https://github.com/NobNobAI/nobnob-ai/commit/0173e089d7bede72a13f55e0a246ec5f0f8aa742) |
| Bentuk metrik video dan agregasi bersama Dashboard/Analytics | [Agregasi metrik](../../src/utils/analytics/aggregation.js) · [Commit implementasi Analytics](https://github.com/NobNobAI/nobnob-ai/commit/f060bc7c317776911ac381b635967837f471b024) |
| Format perubahan Post dan penanganan konflik | [Route Post](../../src/app/api/posts/%5Bid%5D/route.js) · [Kontrak arsip](kontrak-calendar-analytics.md) |

PR membuktikan penerimaan kontrak ke riwayat proyek sebelum kedua fitur tersebut dibuat. Dokumen awal masih mencantumkan permintaan review Mada dan Novan. Riwayat PR tidak memuat persetujuan tertulis Novan, sehingga bukti persetujuan seluruh pihak perlu dilengkapi jika diminta asesor.

## Kontrak API prediksi Gen AI dan Full-Stack

[Rancangan teknis pada commit awal 12 November](https://github.com/NobNobAI/nobnob-ai/blob/6eb58e644076fc871c3e46e134cc6cb229159f34/Rancangan_Teknis_dan_Sprint_NobNob.md) membagi pekerjaan tim AI untuk menyediakan layanan model, dan Full-Stack untuk mengintegrasikan layanan melalui route prediksi serta tool AI Studio. Integrasi aktual dimulai pada [commit 3aaf6a8](https://github.com/NobNobAI/nobnob-ai/commit/3aaf6a8362e61a3f4e550780f2937193e67f1c72) tanggal 2 Desember 2026.

**Status: Terpenuhi.** Pengembangan layanan prediksi dilakukan melalui kerja sama tim AI Engineer dan Full-Stack Developer. Tim AI Engineer menyediakan artefak model dan kebutuhan input inferensi, sementara tim Full-Stack mengimplementasikan layanan FastAPI, menyelaraskan kontrak request-response, dan mengintegrasikannya ke fitur Posts serta AI Studio di NobNob. Kontrak versi akhir dapat diperiksa pada [kamus data dan kontrak API](https://github.com/NobNobAI/nobnob-prediction-api/blob/4b633f0e3a6c99deaacc300428077cd3ee9c4bb3/docs/kamus-data-dan-kontrak-api.md), [Swagger](https://nobnob-prediction-api.vercel.app/docs), dan [adapter prediksi Full-Stack](../../src/features/ai/agentPrediction.js). [Uji label prediksi](posts-calendar.md#bukti-uji-integrasi-prediksi) serta [uji peringkat ide](ai-studio-agents.md#bukti-uji-perbandingan-dua-ide) menunjukkan integrasi yang berfungsi. Dokumentasi rancangan awal, kontrak API versi akhir, dan hasil uji integrasi menjadi bukti koordinasi teknis serta penggunaan kontrak bersama.

## Format data lintas peran

**Status: Terpenuhi.** Tim Data Science, AI Engineer, dan Full-Stack Developer menyelaraskan format data yang digunakan untuk pemodelan dan integrasi prediksi. Tim Data Science menyerahkan definisi sumber dan transformasi data, kamus data, serta kontrak input-output melalui [panduan serah terima Data Science](https://github.com/NobNobAI/nobnob-prediction-api#cara-menggunakan-hasil-data-science) dan [kamus data](https://github.com/NobNobAI/nobnob-prediction-api/blob/4b633f0e3a6c99deaacc300428077cd3ee9c4bb3/docs/kamus-data-dan-kontrak-api.md). Implementasi FastAPI dan adapter Full-Stack mempergunakan kontrak tersebut. [Sumber dan preprocessing](https://github.com/NobNobAI/nobnob-prediction-api#data-prapemrosesan-dan-sumber) menjelaskan sumber data publik, sedangkan kamus menjelaskan arti kolom, tipe dan transformasi. Kamus data, panduan serah terima, dan implementasi API merupakan bukti penggunaan format bersama lintas peran.

## Deployment Vercel Hobby

Pemeriksaan metadata langsung menggunakan Vercel CLI pada 18 Desember 2026 menunjukkan kedua proyek berada di ruang kerja `mazees-projects` dengan paket `hobby` berstatus `active`. Status deployment produksi masing-masing adalah `READY`.

| Proyek | Framework | Status produksi | Tautan hasil |
| --- | --- | --- | --- |
| nobnob-ai | Next.js | READY | [NobNob](https://nobnob.vercel.app) |
| nobnob-prediction-api | FastAPI | READY | [Swagger prediksi](https://nobnob-prediction-api.vercel.app/docs) |

Keluaran metadata yang relevan dari pemeriksaan autentik Vercel:

```text
slug                  : mazees-projects
plan                  : hobby
status                : active

name                  : nobnob-ai
framework             : nextjs
productionReady       : READY

name                  : nobnob-prediction-api
framework             : fastapi
productionReady       : READY
```

[Dashboard Vercel ruang kerja](https://vercel.com/mazees-projects) dapat diperiksa oleh anggota tim yang memiliki akses. [Panduan deployment](../../README.md#deployment) menjelaskan konfigurasi proyek. Metadata di atas dicatat dari respons API Vercel yang terautentikasi, dengan field yang berkaitan dengan paket dan status produksi.

## Pustaka komponen UI

NobNob menggunakan Tailwind CSS 4.3.3 dengan token tema pada [globals.css](../../src/app/globals.css) dan komponen React bersama pada [Controls.jsx](../../src/components/Controls.jsx), berupa Button, TextInput, dan StatusBadge. Komponen tersebut dipakai kembali pada [form Post](../../src/features/posts/PostForm.jsx), [daftar Posts](../../src/features/posts/PostsList.jsx), [Calendar](../../src/components/calendar/CalendarWorkspace.jsx), dan [Settings](../../src/features/settings/SettingsPage.jsx). Selain komponen internal, [ChatMarkdown.jsx](../../src/features/ai/ChatMarkdown.jsx) menggunakan pustaka `react-markdown` 10.1.0 untuk merender tautan, kode, tabel, dan struktur pesan AI ke dalam komponen React dengan tema NobNob. Versi dependensi tersedia pada [package.json](../../package.json).

## Model AI generatif proprietary

[Adapter AI](../../src/features/ai/chatProvider.js) dan [konfigurasi AI Studio](ai-studio-agents.md#aktivasi) menyediakan integrasi model melalui endpoint kompatibel OpenAI. Hasil uji percakapan pada [AI Studio](ai-studio-agents.md#bukti-uji-persetujuan-draft) sudah tersedia. AI Studio menggunakan konfigurasi model yang dapat diisi pengguna di Settings. Endpoint dan nama model dapat diganti sesuai penyedia, ketersediaan model, dan kebutuhan pengguna. Selama pengembangan, tim menggunakan model generatif seperti Muse Ember dan Mistral. Muse Ember menjadi contoh konfigurasi yang didokumentasikan pada bukti berikut. Arsip Settings yang diberikan koordinator pada 14 Desember 2026 memperlihatkan pengaturan model `muse-ember-1.1-free` dan status API key tersimpan. [Katalog model OpenRouter](https://openrouter.ai/meta/muse-ember-1.1) mengidentifikasi Muse Ember 1.1 sebagai model Meta yang disajikan melalui API. Pemeriksaan Settings pada 18 Desember menunjukkan model telah diganti menjadi `glm-5.3-flash-free`. Arsip konfigurasi dan hasil uji percakapan mendokumentasikan integrasi yang mendukung model pilihan pengguna. Hasil percakapan terdokumentasi pada bagian pengujian AI Studio tanpa atribusi model per pesan.

![Settings AI Studio dengan model Muse Ember 1.1 pada 14 Desember 2026](bukti/ai-studio/settings-muse-ember-2026-12-14.jpg)
