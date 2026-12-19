# Pengujian dan Bukti Capstone NobNob

Bukti berikut menghubungkan skenario Capstone dengan hasil aktual, lingkungan uji, dan rujukan yang dapat diperiksa. Pengujian web lokal memakai fixture. Pemeriksaan deployment yang memakai Chrome disebutkan secara terpisah.

## Hasil yang diperiksa

| Skenario | Lingkungan | Hasil aktual dan bukti |
| --- | --- | --- |
| Persetujuan Draft dan konfirmasi ulang | Chrome, deployment NobNob | AI Studio menampilkan konfirmasi simpan. Konfirmasi ulang melalui chat merujuk Draft yang sama, dan daftar Posts memuat tepat satu hasil dengan judul uji. [Screenshot persetujuan dan daftar Posts](ai-studio-agents.md#bukti-uji-persetujuan-draft). |
| Prediksi draf dengan histori 9 dan 10 video | Chrome dan Next.js lokal, histori sintetis, FastAPI dengan artefak regresi `20261205-1441` | Sembilan video menghasilkan pesan histori belum cukup. Sepuluh video menghasilkan **Berpotensi Stabil**. FastAPI mencatat sebelas respons HTTP 200 untuk sepuluh pembanding dan satu draf. [Screenshot hasil prediksi](posts-calendar.md#bukti-uji-integrasi-prediksi). |
| Prediksi pada akun tanpa koneksi TikTok | Chrome, deployment NobNob | Panel memberi petunjuk untuk menghubungkan TikTok dari Accounts. [Screenshot kondisi tanpa koneksi](posts-calendar.md#tiktok-belum-terhubung-pada-deployment). |
| Perbandingan dua ide | Chrome, deployment NobNob | Kedua ide mendapat peringkat pada jadwal yang sama. AI Studio menyebut penggunaan acuan data latih karena TikTok belum terhubung. [Screenshot peringkat](ai-studio-agents.md#bukti-uji-perbandingan-dua-ide). |
| Validasi dan mutasi Posts | Node.js 24 dan PGlite lokal | **20 dari 20 lulus**. Cakupan meliputi validasi waktu dan status, filter, penautan atau impor video, konflik dan batas pemilik. Sebagian skenario SQL memeriksa skema historis. [Kontrak API Posts](posts-calendar.md#kontrak-api-dan-validasi). |
| AI Agent dan penyimpanan chat | Node.js 24 dan PGlite lokal | **23 dari 25 lulus**. Ini mencakup replay pesan, isolasi pemilik, rollback pesan, seleksi 10 pembanding, batas label, serta perbandingan ide. Dua kegagalan dijelaskan di bawah. [Implementasi AI Studio](ai-studio-agents.md#rujukan-implementasi). |
| Validasi perubahan input prediksi | Node.js 24, pemeriksaan langsung modul receipt | Input asli diterima. Mengubah durasi, jadwal, caption, atau hashtag membuat hasil ditolak dengan kode `PREDICTION_STALE`. [Validasi receipt saat pengujian](https://github.com/NobNobAI/nobnob-ai/blob/35f76a2f14bbe0b5f1f6c50b30d53b49bd4351e3/src/features/posts/predictionReceipt.js). Versi sekarang menampilkan prediksi sebagai simulasi dan tidak menyimpannya ke Post. |
| Accounts dan penautan TikTok | Chrome pada deployment dan fixture lokal | Pemulihan OAuth akun penguji pada deployment berhasil, 56 video publik selesai dimuat, dan satu video berhasil ditautkan ke Post hingga status Sudah Upload bertahan setelah muat ulang. Di lokal, 7 dari 7 skenario Chrome Accounts lulus, ditambah dua tes terarah pengambilan dan penautan video. [OAuth deployment](accounts-tiktok-history.md#hasil-uji-oauth-tiktok-pada-deployment) · [Bukti penautan deployment](accounts-tiktok-history.md#bukti-uji-tandai-sudah-upload-pada-deployment). |
| Dashboard dan Analytics | Chrome pada deployment dan Node.js lokal dengan fixture | Rentang khusus 27 Desember 2025 memunculkan satu Post tertaut dengan 413 views, 9 likes, 0 comments, dan 1 share. **16 dari 16 tes lokal lulus** untuk Dashboard dan Analytics. [Bukti deployment](analytics.md#bukti-uji-analytics-pada-deployment) · [Hasil tes lokal](analytics.md#bukti-uji-dashboard-dan-analytics). |
| Pengingat unggah | Chrome ponsel pada deployment, serta PGlite lokal | Dua jenis notifikasi terlihat di perangkat. Empat tes pemicu lokal lulus dengan fixture migrasi yang digunakan untuk pengujian. [Screenshot dan hasil uji pengingat](upload-reminders.md#bukti-uji-pengingat-unggah). |
| FastAPI prediksi | Python 3.13, ASGI lokal, artefak model dari repo prediksi | **13 dari 13 lulus**. Cakupan meliputi akses, kontrak request, resolusi histori, prediksi regresi, dan classifier. [Skrip tes](https://github.com/NobNobAI/nobnob-prediction-api/blob/4b633f0e3a6c99deaacc300428077cd3ee9c4bb3/test_api.py) · [Kontrak dan contoh respons](https://github.com/NobNobAI/nobnob-prediction-api/blob/4b633f0e3a6c99deaacc300428077cd3ee9c4bb3/docs/kamus-data-dan-kontrak-api.md). |
| Pembatasan konteks Gen AI | Chrome pada deployment, model `glm-5.3-flash-free` | Pengujian awal 1/10 lulus, pengujian ulang 8/10 lulus. Kontrol riset bahan konten lulus; dua pertanyaan di luar konteks masih dijawab langsung. [Matriks dan screenshot](ai-studio-agents.md#pengujian-ulang-setelah-perubahan-system-prompt). |
| Penghentian streaming dan persistensi | Chrome pada deployment commit `6bd7c73` | Respons sebagian tetap tampil dengan label Dihentikan setelah reload. [Bukti Stop](ai-studio-agents.md#uji-penghentian-streaming-dan-penyimpanan). |
| Kecepatan streaming | Log produksi, dua putaran 10 pertanyaan identik | Rata-rata progres pertama 6,80 → 6,06 detik dan median 4,82 → 6,33 detik. [Pengukuran](ai-studio-agents.md#pengukuran-waktu-respons-sebelum-dan-sesudah). |

## Batas bukti yang perlu dicatat

- Pengulangan persetujuan di deployment dilakukan lewat chat. Pengulangan request persetujuan API identik belum terverifikasi dalam percobaan ini.
- Uji database untuk persetujuan atomik berhenti saat setup karena PGlite tidak memiliki ekstensi `supabase_vault`. Skenario tersebut belum mencapai operasi persetujuan yang diuji.
- Satu tes lama gagal saat memanggil `predictionMatchesPost`, yang telah diganti oleh receipt bertanda tangan. Pemeriksaan langsung terhadap validasi receipt yang aktif lulus untuk input asli dan empat variasi input berubah.
- Label draf pada histori terhubung dibuktikan dengan fixture lokal. Penggunaan pada akun TikTok mitra memerlukan verifikasi tersendiri.

## Mengulang tes lokal

Jalankan dari checkout web yang memiliki direktori `tests/`.

```powershell
node --test tests/posts.test.js tests/posts.database.test.mjs
node --test tests/ai-agent.test.mjs tests/ai-storage.test.mjs
```

Kode web pada pengujian otomatis diperiksa di `002bb7e`; tidak ada perbedaan pada `src/`, dependensi, atau konfigurasi Next.js dibandingkan basis `main` `2c6d556` yang dirujuk oleh dokumentasi Capstone.

Jalankan tes model dari repo `nobnob-prediction-api` pada commit `4b633f0`.

```powershell
uv run --no-project --python 3.13 --with-requirements requirements.txt --with pytest --with httpx python -m pytest -q
```
