# Checklist Teknis dan Bukti

[Peta dokumentasi](README.md) · [Skenario verifikasi](../../README.md#skenario-verifikasi-capstone)

Nomor mengikuti 51 item dalam Bab 4 Project Brief saat pemetaan. Gunakan [Checklist Tech Stack Dicoding](https://docs.google.com/spreadsheets/d/1KQt5pzkzQ_lr2u2i9nrtfvtklh4ODeONp8RpAHE0Ea4/edit?gid=1025982235#gid=1025982235) untuk mencocokkan redaksi dan cakupan resmi. Tautan kode dan notebook menunjukkan implementasi atau artefak yang bisa diperiksa. Kolom terakhir menunjukkan bukti tambahan yang diperlukan untuk mendukung klaim hasil.

## Full-Stack Main Quest

| No. | Item | Lokasi implementasi atau artefak | Bukti atau batas klaim |
| --- | --- | --- | --- |
| 1 | Masalah UMKM dan sasaran pengguna | [Keputusan produk](../../Rancangan_Teknis_dan_Sprint_NobNob.md#1-keputusan-produk-dan-tanggung-jawab) | Project Plan dan hasil wawancara Capstone untuk temuan spesifik mitra. |
| 2 | Minimal dua fitur utama | [Layanan Posts](../../src/features/posts/postsService.js) · [Panduan Calendar](posts-calendar.md) · [Service Calendar](../../src/utils/calendar/service.js) | Demo simpan Draft dan lihat agenda. |
| 3 | Aksi sesuai input | [Skema Post](../../src/features/posts/postSchema.js) · [Layanan Posts](../../src/features/posts/postsService.js) | Uji input valid dan jadwal yang ditolak. |
| 4 | Umpan balik berhasil, gagal, dan memuat | [Dialog penautan](../../src/features/posts/LinkVideoForm.jsx) · [Skeleton](../../src/app/dashboard/posts/loading.jsx) | Perlihatkan ketiga kondisi di UI. |
| 5 | Panduan pengguna | [Alur Penggunaan](../../README.md#alur-penggunaan) | Panduan README sudah mencakup langkah inti. Bukti tambahan berupa video panduan Capstone jika tersedia. |
| 6 | Dapat dipakai di browser dan ponsel | [Deployment](../../README.md#deployment) · [Shell responsif](../../src/components/WorkspaceShell.jsx) | Tautan aplikasi dan bukti alur pada perangkat HP. |

## Gen AI Main Quest

| No. | Item | Lokasi implementasi atau artefak | Bukti atau batas klaim |
| --- | --- | --- | --- |
| 7 | README menjelaskan masalah, sasaran, dan proses sebelumnya | [Pembuka README](../../README.md#nobnob) · [Keputusan produk](../../Rancangan_Teknis_dan_Sprint_NobNob.md#1-keputusan-produk-dan-tanggung-jawab) | Catatan wawancara untuk alur aktual mitra. |
| 8 | Melatih model dari data DS | [Evaluasi artefak](https://github.com/NobNobAI/nobnob-prediction-api#evaluasi-artefak-terkini) · [Notebook Main](https://colab.research.google.com/drive/1smflvUi_gjWZrKN4WRc9vKvmxUTT0PNX) · [Notebook Side](https://colab.research.google.com/drive/1_SE2CIh955EIbsHjHlUhnVf50S8KNKvm) | Gunakan keluaran notebook dan metadata model. |
| 9 | Prapemrosesan | [Sumber dan preprocessing](https://github.com/NobNobAI/nobnob-prediction-api#data-prapemrosesan-dan-sumber) · [Notebook filtering](https://colab.research.google.com/drive/1lJAC5Bs7RApeO0P5_l1EY1uxZITcE03L#scrollTo=42adb36a) | Gunakan keluaran filtering dan transformasi notebook. |
| 10 | Sumber dataset, API, dan pustaka di README | [Sumber dan preprocessing](https://github.com/NobNobAI/nobnob-prediction-api#data-prapemrosesan-dan-sumber) · [requirements.txt](https://github.com/NobNobAI/nobnob-prediction-api/blob/61523dbb700753b36403cbe6660d85a28d630c88/requirements.txt) | Rujuk daftar sumber dan dependensi. |
| 11 | Fitur generatif lewat model proprietary | [AI Studio](ai-studio-agents.md) · [Adapter AI](../../src/features/ai/chatProvider.js) | [Bukti model generatif](capstone-bukti-teknis-tambahan.md#model-ai-generatif-proprietary). Model dapat dikonfigurasi pengguna. Arsip Settings 14 Desember mengonfirmasi Muse Ember 1.1, dan pengujian percakapan tersedia di dokumentasi AI Studio. |
| 12 | Evaluasi minimal dua konfigurasi dengan metrik yang sama | [Eksperimen model](https://github.com/NobNobAI/nobnob-prediction-api#eksperimen-pemilihan-model) | Gunakan tabel validasi dan test sesuai eksperimen. |
| 13 | FastAPI daring digunakan backend | [app.py](https://github.com/NobNobAI/nobnob-prediction-api/blob/61523dbb700753b36403cbe6660d85a28d630c88/app.py) · [Integrasi prediksi](../../src/features/ai/agentPrediction.js) · [Swagger](https://nobnob-prediction-api.vercel.app/docs) | Uji satu panggilan model dari web. |

## Data Science Main Quest

| No. | Item | Lokasi implementasi atau artefak | Bukti atau batas klaim |
| --- | --- | --- | --- |
| 14 | Masalah UMKM dan peran data | [Keputusan produk](../../Rancangan_Teknis_dan_Sprint_NobNob.md#1-keputusan-produk-dan-tanggung-jawab) · [Sumber dan preprocessing](https://github.com/NobNobAI/nobnob-prediction-api#data-prapemrosesan-dan-sumber) | Project Plan atau hasil wawancara Capstone. |
| 15 | Pertanyaan bisnis | [Notebook Main](https://colab.research.google.com/drive/1smflvUi_gjWZrKN4WRc9vKvmxUTT0PNX) · [Notebook Side](https://colab.research.google.com/drive/1_SE2CIh955EIbsHjHlUhnVf50S8KNKvm) | Rujuk bagian pembuka notebook. |
| 16 | Pengumpulan, penilaian, dan pembersihan | [Sumber dan preprocessing](https://github.com/NobNobAI/nobnob-prediction-api#data-prapemrosesan-dan-sumber) · [Notebook filtering](https://colab.research.google.com/drive/1lJAC5Bs7RApeO0P5_l1EY1uxZITcE03L#scrollTo=42adb36a) | Tunjukkan keluaran jumlah data sebelum dan sesudah. |
| 17 | Analisis untuk menjawab pertanyaan bisnis | [Notebook Main](https://colab.research.google.com/drive/1smflvUi_gjWZrKN4WRc9vKvmxUTT0PNX) · [Notebook Side](https://colab.research.google.com/drive/1_SE2CIh955EIbsHjHlUhnVf50S8KNKvm) · [Eksperimen model](https://github.com/NobNobAI/nobnob-prediction-api#eksperimen-pemilihan-model) | Rujuk feature engineering dan hasil evaluasi. |
| 18 | Temuan dan rekomendasi | [Evaluasi artefak](https://github.com/NobNobAI/nobnob-prediction-api#evaluasi-artefak-terkini) · [Panduan serah terima](https://github.com/NobNobAI/nobnob-prediction-api#cara-menggunakan-hasil-data-science) | Hubungkan temuan dan keterbatasan dengan keputusan label relatif atau peringkat ide. |
| 19 | Serah terima data atau hasil analisis | [Panduan serah terima](https://github.com/NobNobAI/nobnob-prediction-api#cara-menggunakan-hasil-data-science) | [Kamus data dan contoh kontrak API](https://github.com/NobNobAI/nobnob-prediction-api/blob/4b633f0e3a6c99deaacc300428077cd3ee9c4bb3/docs/kamus-data-dan-kontrak-api.md). Panduan serah terima memuat cara menggunakan artefak dan contoh input-output. |
| 20 | Pemeriksaan ketepatan data dan hasil | [Sumber dan preprocessing](https://github.com/NobNobAI/nobnob-prediction-api#data-prapemrosesan-dan-sumber) · [Notebook Main](https://colab.research.google.com/drive/1smflvUi_gjWZrKN4WRc9vKvmxUTT0PNX) | Rujuk pemeriksaan batas split dan batas proksi histori. |

## Full-Stack Side Quest

| No. | Item | Lokasi implementasi atau artefak | Bukti atau batas klaim |
| --- | --- | --- | --- |
| 21 | Frontend dan backend terhubung dengan Fetch | [Klien Posts](../../src/features/posts/postsApi.js) · [Route Posts](../../src/app/api/posts/route.js) | UI dan API web satu deployment Next.js. FastAPI terpisah. |
| 22 | Module bundler | [Dependensi dan skrip](../../package.json) · [Konfigurasi Next.js](../../next.config.mjs) | Gunakan log build untuk membuktikan bundler yang digunakan. |
| 23 | CSS framework dan pustaka komponen | [Dependensi dan skrip](../../package.json) · [Kontrol React](../../src/components/Controls.jsx) | [Bukti pustaka UI](capstone-bukti-teknis-tambahan.md#pustaka-komponen-ui). Tailwind CSS, komponen React bersama, serta komponen eksternal react-markdown digunakan pada fitur nyata. |
| 24 | Penyimpanan persisten | [Skema dan RLS](../../sql/nobnob_bootstrap.sql) · [Layanan Posts](../../src/features/posts/postsService.js) | Uji buka ulang Post yang disimpan. |
| 25 | Riwayat hasil inferensi | [Penyimpanan AI](../../src/features/ai/agentRepository.js) · [Skema dan RLS](../../sql/nobnob_bootstrap.sql) | Riwayat chat tersedia. Arsip lengkap keluaran setiap tool masih terbatas. |
| 26 | Model diakses melalui backend | [Integrasi prediksi](../../src/features/ai/agentPrediction.js) · [Route prediksi](../../src/app/api/predictions/route.js) · [Hasil uji Chrome](posts-calendar.md#bukti-uji-integrasi-prediksi) | Route Next.js memanggil FastAPI lokal. Histori 10 video menghasilkan label dan histori 9 video menampilkan pesan belum cukup. |
| 27 | Hasil DS tampil di web | [Panel prediksi](../../src/features/posts/PostPrediction.jsx) · [Analytics](analytics.md) | Tampilkan hasil prediksi dan Analytics yang terisi. |
| 28 | Schema validation | [Skema Post](../../src/features/posts/postSchema.js) | Uji input yang tidak memenuhi aturan. |
| 29 | Penanganan kegagalan aplikasi, AI, dan DS | [Dialog penautan](../../src/features/posts/LinkVideoForm.jsx) · [Adapter AI](../../src/features/ai/chatProvider.js) · [Integrasi prediksi](../../src/features/ai/agentPrediction.js) | Uji pesan gagal, retry penyedia, dan histori kurang. |
| 30 | Mockup sebelum implementasi | [Sprint 1](../../Rancangan_Teknis_dan_Sprint_NobNob.md#sprint-1--fondasi-publik-dan-isolasi-pengguna) | [Arsip mockup asli 10–12 November](capstone-bukti-teknis-tambahan.md#mockup-sebelum-implementasi). |
| 31 | Responsif pada HP, tablet, dan desktop | [Shell responsif](../../src/components/WorkspaceShell.jsx) · [Kontrol React](../../src/components/Controls.jsx) | Sertakan bukti tiga ukuran layar. |
| 32 | Riwayat perubahan Git dan GitHub | [Kontribusi](../../README.md#pengujian-dan-kontribusi) · [Riwayat GitHub](https://github.com/NobNobAI/nobnob-ai/commits/main/) | Rujuk commit atau PR yang relevan. |
| 33 | Kesepakatan format API sebelum pengembangan | [Draf kontrak S1-07](kontrak-calendar-analytics.md) | [PR #4 dan riwayat implementasi](capstone-bukti-teknis-tambahan.md#format-api-full-stack-sebelum-implementasi). Kontrak digabung sebelum Calendar dan Analytics dibuat. |
| 34 | Deployment pada layanan gratis | [Deployment](../../README.md#deployment) · [Aplikasi live](https://nobnob.vercel.app) | [Bukti paket Hobby aktif dan dua deployment READY](capstone-bukti-teknis-tambahan.md#deployment-vercel-hobby). |

## Gen AI Side Quest

| No. | Item | Lokasi implementasi atau artefak | Bukti atau batas klaim |
| --- | --- | --- | --- |
| 35 | Ketidakseimbangan kelas | [Eksperimen model](https://github.com/NobNobAI/nobnob-prediction-api#eksperimen-pemilihan-model) · [Notebook Side](https://colab.research.google.com/drive/1_SE2CIh955EIbsHjHlUhnVf50S8KNKvm) | Rujuk distribusi label dan pembobotan. |
| 36 | Penyetelan hyperparameter dan dampaknya | [Eksperimen model](https://github.com/NobNobAI/nobnob-prediction-api#eksperimen-pemilihan-model) | Gunakan metrik validasi dan test. Peningkatan validasi pada eksperimen awal diikuti penurunan PR-AUC test. |
| 37 | Data uji terpisah dan metrik sesuai | [Evaluasi artefak](https://github.com/NobNobAI/nobnob-prediction-api#evaluasi-artefak-terkini) · [model_potensi_metadata.json](https://github.com/NobNobAI/nobnob-prediction-api/blob/61523dbb700753b36403cbe6660d85a28d630c88/model_potensi_metadata.json) | Sebutkan versi artefak dan jumlah sampel uji. |
| 38 | Model tambahan | [Kode classifier](https://github.com/NobNobAI/nobnob-prediction-api/blob/61523dbb700753b36403cbe6660d85a28d630c88/high_views.py) · [Bukti perbandingan dua ide](ai-studio-agents.md#bukti-uji-perbandingan-dua-ide) | Kedua ide mendapat peringkat lewat AI Studio pada deployment dengan acuan data latih. |
| 39 | Prompt sesuai konteks usaha | [Layanan AI](../../src/features/ai/aiService.js) · [Tool AI](../../src/features/ai/agentTools.js) | Tampilkan contoh respons untuk profil usaha yang diketahui. |
| 39a | Membatasi chatbot agar menolak pertanyaan di luar konteks usaha dengan sopan dan mengujinya menggunakan minimal 10 pertanyaan | [System prompt](../../src/features/ai/agentRun.js) · [README pengujian](../../README.md#pengujian-pembatasan-konteks-ai-studio) | **Terpenuhi dengan catatan.** Pembatasan berbasis prompt diterapkan dan sepuluh pertanyaan diuji. Hasil meningkat dari 1/10 menjadi 8/10; kontrol riset bahan konten lulus. Dua pertanyaan umum masih dijawab langsung. [Matriks uji dan bukti](ai-studio-agents.md#pengujian-ulang-setelah-perubahan-system-prompt). |
| 40 | Kontrak API bersama Full-Stack | [AI Studio dan prediksi](../../Rancangan_Teknis_dan_Sprint_NobNob.md#55-ai-studio-dan-prediksi) · [Swagger](https://nobnob-prediction-api.vercel.app/docs) | [Rancangan awal dan kontrak aktual](capstone-bukti-teknis-tambahan.md#kontrak-api-prediksi-gen-ai-dan-full-stack). **Terpenuhi.** Kerja sama AI Engineer dan Full-Stack dalam penyediaan model, kontrak request-response, implementasi FastAPI, dan integrasi web. |
| 41 | Input tidak valid dan kegagalan AI | [prediction_inputs.py](https://github.com/NobNobAI/nobnob-prediction-api/blob/61523dbb700753b36403cbe6660d85a28d630c88/prediction_inputs.py) · [Adapter AI](../../src/features/ai/chatProvider.js) | Uji input invalid dan respons penyedia yang gagal. |
| 42 | Dokumentasi API interaktif | [Swagger](https://nobnob-prediction-api.vercel.app/docs) · [app.py](https://github.com/NobNobAI/nobnob-prediction-api/blob/61523dbb700753b36403cbe6660d85a28d630c88/app.py) | Swagger menjadi bukti endpoint dan skema. |
| 43 | Tes otomatis endpoint | [test_api.py](https://github.com/NobNobAI/nobnob-prediction-api/blob/61523dbb700753b36403cbe6660d85a28d630c88/test_api.py) · [Notebook Side](https://colab.research.google.com/drive/1_SE2CIh955EIbsHjHlUhnVf50S8KNKvm) | [Hasil 13 tes FastAPI lulus](capstone-pengujian.md#hasil-yang-diperiksa). |

## Data Science Side Quest

| No. | Item | Lokasi implementasi atau artefak | Bukti atau batas klaim |
| --- | --- | --- | --- |
| 44 | Dasbor interaktif, indikator, dan filter | [Dashboard](dashboard.md#rujukan-implementasi) · [Uji filter Analytics di deployment](analytics.md#bukti-uji-analytics-pada-deployment) | Rentang khusus memunculkan satu video tertaut dengan empat metrik lengkap dan peringkat konten. |
| 45 | Pembaruan data dan integrasi dasbor | [Layanan Analytics](../../src/utils/analytics/service.js) · [Bukti Analytics pada deployment](analytics.md#bukti-uji-analytics-pada-deployment) | Metrik terkini berasal dari video tertaut pada akun TikTok penguji. Penggunaan akun mitra masih merupakan uji tersendiri. |
| 46 | Format data lintas peran dan pelabelan sumber publik | [Sumber dan preprocessing](https://github.com/NobNobAI/nobnob-prediction-api#data-prapemrosesan-dan-sumber) · [Panduan serah terima](https://github.com/NobNobAI/nobnob-prediction-api#cara-menggunakan-hasil-data-science) | [Kamus data dan serah terima](capstone-bukti-teknis-tambahan.md#format-data-lintas-peran). **Terpenuhi.** Kamus data, panduan serah terima, sumber publik, dan penggunaan format yang sama pada layanan prediksi mendokumentasikan koordinasi lintas peran. |
| 47 | Pelabelan, rekayasa fitur, dan keseimbangan kelas | [Notebook Side](https://colab.research.google.com/drive/1_SE2CIh955EIbsHjHlUhnVf50S8KNKvm) · [model_potensi_metadata.json](https://github.com/NobNobAI/nobnob-prediction-api/blob/61523dbb700753b36403cbe6660d85a28d630c88/model_potensi_metadata.json) | Rujuk sel pelabelan, transformasi, dan distribusi. |
| 48 | Pembagian data dan kamus data | [Sumber dan preprocessing](https://github.com/NobNobAI/nobnob-prediction-api#data-prapemrosesan-dan-sumber) · [Notebook Main](https://colab.research.google.com/drive/1smflvUi_gjWZrKN4WRc9vKvmxUTT0PNX) · [Notebook Side](https://colab.research.google.com/drive/1_SE2CIh955EIbsHjHlUhnVf50S8KNKvm) | [Kamus data lengkap](https://github.com/NobNobAI/nobnob-prediction-api/blob/4b633f0e3a6c99deaacc300428077cd3ee9c4bb3/docs/kamus-data-dan-kontrak-api.md). **Terpenuhi.** Split kronologis, definisi kolom, dan transformasi terdokumentasi. |
| 49 | Regresi, klasifikasi, dan pengaruh rekayasa fitur | [Eksperimen model](https://github.com/NobNobAI/nobnob-prediction-api#eksperimen-pemilihan-model) · [Notebook Main](https://colab.research.google.com/drive/1smflvUi_gjWZrKN4WRc9vKvmxUTT0PNX) · [Notebook Side](https://colab.research.google.com/drive/1_SE2CIh955EIbsHjHlUhnVf50S8KNKvm) | Bedakan eksperimen dan artefak final ketika menyebut metrik. |
| 50 | Uji terpisah, tuning, dan keterbatasan | [Eksperimen model](https://github.com/NobNobAI/nobnob-prediction-api#eksperimen-pemilihan-model) · [Evaluasi artefak](https://github.com/NobNobAI/nobnob-prediction-api#evaluasi-artefak-terkini) | Rujuk metrik sesuai konfigurasi dan versi. |
| 51 | Integrasi prediksi dengan Full-Stack | [Panel prediksi](../../src/features/posts/PostPrediction.jsx) · [Integrasi prediksi](../../src/features/ai/agentPrediction.js) · [Uji label draf](posts-calendar.md#bukti-uji-integrasi-prediksi) · [Uji peringkat ide](ai-studio-agents.md#bukti-uji-perbandingan-dua-ide) | Label draf dan penanganan histori kurang terverifikasi dengan fixture dan FastAPI lokal. Peringkat ide terverifikasi di deployment dengan acuan data latih. |

## Rekap checklist resmi Dicoding

Acuan resmi mencakup 20 Main Quest dan 42 Side Quest. Sebagian item Data Science pada pemetaan Project Brief di atas dikelompokkan ke dalam satu baris dengan tema terkait; pengujian otomatis endpoint merupakan bukti tambahan. Rekap berikut mengikuti jumlah checkbox pada checklist resmi.

| Learning path | Main Quest terpenuhi | Side Quest terpenuhi | Side Quest belum diimplementasikan |
| --- | ---: | ---: | ---: |
| Full-Stack | 6/6 | 14/16 | 2 |
| Gen AI | 7/7 | 9/12 | 3 |
| Data Science | 7/7 | 14/14 | 0 |
| **Total** | **20/20** | **37/42** | **5** |

Total pemenuhan yang diusulkan adalah 57/62 (91,9%). Perhitungan ini menempatkan pemisahan frontend dan backend melalui networking call dalam arsitektur Next.js sebagai terpenuhi, serta memasukkan Side Quest pembatasan konteks AI karena mekanisme dan sepuluh skenario pengujian telah dikerjakan (8/10 lulus). Apabila asesor mensyaratkan frontend dan backend dideploy independen atau seluruh kasus penolakan lulus, status item terkait perlu dinilai kembali.

| Side Quest yang belum dikerjakan | Implementasi saat ini |
| --- | --- |
| Full-Stack — backend Express | Backend web menggunakan Next.js Route Handlers. |
| Full-Stack — networking Axios | Klien memakai Fetch API. |
| Gen AI — RAG dengan embedding dan vector database | AI Studio memakai tool riset web dan layanan aplikasi. |
| Gen AI — model klasifikasi minimal empat intent | AI Studio memilih tool melalui model generatif; tidak ada classifier intent empat kelas. |
| Gen AI — integrasi Telegram atau WhatsApp | Solusi tersedia pada aplikasi web NobNob. |
