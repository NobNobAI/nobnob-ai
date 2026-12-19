# Bukti Uji RAG di AI Studio

**Lingkungan uji.** NobNob pada deployment produksi di Chrome. Bukti diambil pada 19 Desember 2026 dari percakapan uji yang sudah selesai.

## Skenario

Pengguna meminta AI Studio mencari hingga tiga Post lama yang berkaitan dengan ide video tentang aplikasi kasir yang membaca pesanan dari teks. Pengguna juga meminta ringkasan isi, tautan, dan metrik TikTok yang tersedia untuk setiap Post, lalu menanyakan video mana yang paling banyak ditonton.

![Prompt uji meminta tiga Post serupa tentang aplikasi kasir beserta metriknya](bukti/rag/prompt-pencarian-histori.jpg)

## Hasil Aktual

AI Studio menampilkan dua Post dari histori akun, masing-masing dengan ringkasan video, tautan ke TikTok dan Post NobNob, serta metrik berikut.

| Post | Tayangan | Suka | Komentar | Bagikan |
| --- | ---: | ---: | ---: | ---: |
| Demo kasir AI otomatis memilih menu dari teks | 413 | 9 | 0 | 1 |
| Semangat untuk pejuang kode | 598 | 36 | 2 | 0 |

![Dua Post yang ditemukan, dengan ringkasan, tautan, dan metrik TikTok](bukti/rag/hasil-pencarian-histori.jpg)

Demo kasir merupakan hasil yang paling dekat dengan topik pengguna. AI Studio menjelaskan bahwa Post kedua berkaitan dengan pemrograman web dan memiliki tayangan lebih tinggi. Hasil ini memperlihatkan bahwa urutan kemiripan topik dapat berbeda dari urutan jumlah tayangan. Angka pada tabel mengikuti respons pada sesi yang didokumentasikan dan dapat berubah setelah metrik diperbarui.

## Rujukan Implementasi

AI Studio memakai tool pencarian histori untuk mengambil Post dari akun aktif. Layanan pencarian menggunakan embedding MiniLM dan pgvector untuk mengurutkan kemiripan topik, lalu menambahkan metrik TikTok yang tersedia untuk video tertaut. Tangkapan layar menunjukkan hasil yang diterima pengguna pada skenario ini. [Tool AI Studio](../../src/features/ai/agentTools.js) · [Layanan pencarian histori](../../src/features/posts/contentHistory.js) · [Dokumentasi AI Studio](ai-studio-agents.md#pencarian-histori-konten)
