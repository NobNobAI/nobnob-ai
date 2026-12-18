# Dokumentasi Fitur NobNob

| Keperluan | Mulai dari |
| --- | --- |
| Bab 3 Project Brief · Status akhir dan perubahan | [Hasil kerja Capstone](capstone-status-akhir.md) |
| Bab 4 Project Brief · Checklist teknis dan bukti | [Bukti teknis per learning path](capstone-checklist-teknis.md) |
| Bukti teknis tambahan | [Mockup, kontrak lintas peran, dan deployment](capstone-bukti-teknis-tambahan.md) |
| Hasil pengujian Capstone | [Bukti dan hasil aktual](capstone-pengujian.md) |
| Menjalankan dan memakai NobNob | [README proyek](../../README.md#alur-penggunaan) |

## Implementasi per fitur

| Fitur | Dokumentasi | Kode utama |
| --- | --- | --- |
| Login dan profil usaha | [Login, onboarding, dan profil usaha](login-profil-usaha.md) | [Login](../../src/app/api/auth/login/route.js) · [Onboarding](../../src/app/api/onboarding/route.js) |
| Posts dan Calendar | [Aturan Posts, Calendar, dan Penautan](../../Rancangan_Teknis_dan_Sprint_NobNob.md#53-posts-calendar-dan-penautan) · [Calendar](posts-calendar.md) | [Posts](../../src/features/posts/postsService.js) · [Calendar](../../src/utils/calendar/service.js) |
| Accounts TikTok | [Penerapan dan histori](accounts-tiktok-history.md) | [Accounts](../../src/features/accounts/accountsService.js) · [Penautan video](../../src/app/api/posts/%5Bid%5D/link-video/route.js) |
| Dashboard dan Analytics | [Dashboard](dashboard.md) · [Analytics](analytics.md) | [Dashboard](../../src/features/dashboard/dashboardService.js) · [Analytics](../../src/utils/analytics/service.js) |
| AI Studio dan prediksi | [Aktivasi dan perilaku](ai-studio-agents.md) · [Repo model, evaluasi artefak](https://github.com/NobNobAI/nobnob-prediction-api#evaluasi-artefak-terkini) | [Tool AI](../../src/features/ai/agentTools.js) · [Integrasi model](../../src/features/ai/agentPrediction.js) |
| Pengingat unggah | [Penerapan dan pengiriman ulang](upload-reminders.md) | [Workflow](../../src/features/reminders/uploadReminder.js) |

## Riwayat teknis dan data simulasi

- [Draf kontrak Calendar dan Analytics S1-07](kontrak-calendar-analytics.md). Dokumen mencatat status review. [Fixture Analytics](../../src/utils/analytics/fixtures/analytics-simulation.json) berisi data simulasi.
- [Vault TikTok dan riwayat kontraknya](vault-tiktok.md). Untuk alur Accounts terkini, ikuti [panduan penerapan dan histori](accounts-tiktok-history.md).
