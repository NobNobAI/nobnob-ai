# AI Studio NobNob

AI Studio menyimpan percakapan dan jawaban. Tool baca memakai data pengguna yang terverifikasi. Tool perubahan Post menampilkan usulan yang harus disetujui melalui chat. Google Trends Indonesia memberi topik penelusuran. Model prediksi menggunakan histori TikTok akun yang terhubung.

## Rujukan implementasi

| Bagian | Yang diperiksa | File kode |
| --- | --- | --- |
| Konfigurasi penyedia | Settings menyimpan pilihan penyedia dan menguji koneksi. | [Antarmuka Settings](../../src/features/settings/SettingsPage.jsx) · [Route konfigurasi](../../src/app/api/settings/ai/route.js) · [Route tes koneksi](../../src/app/api/settings/ai/test/route.js) |
| Percakapan dan streaming | UI menampilkan percakapan. Route run menjalankan agent, adapter membaca respons penyedia dan menangani percobaan ulang, dan event stream menyampaikan progres ke klien. | [Antarmuka AI Studio](../../src/features/ai/AiStudio.jsx) · [Route run](../../src/app/api/ai/conversations/%5Bid%5D/run/route.js) · [Agent run](../../src/features/ai/agentRun.js) · [Adapter penyedia](../../src/features/ai/chatProvider.js) · [Event stream](../../src/features/ai/eventStream.js) |
| Konteks dan riset | Agent memilih tool untuk mencari referensi, membaca halaman, dan mengambil data ruang kerja sesuai permintaan. | [Instruksi agent](../../src/features/ai/agentRun.js) · [Tool AI](../../src/features/ai/agentTools.js) · [Tren](../../src/features/ai/trends.js) · [Riset web](../../src/features/ai/webResearch.js) |
| Prediksi draf dan pembandingan ide | Web memanggil regresi untuk label relatif satu draf, serta classifier untuk mengurutkan beberapa kandidat. | [Panel prediksi](../../src/features/posts/PostPrediction.jsx) · [API prediksi web](../../src/app/api/predictions/route.js) · [Integrasi model](../../src/features/ai/agentPrediction.js) · [Serving FastAPI](https://github.com/NobNobAI/nobnob-prediction-api/blob/61523dbb700753b36403cbe6660d85a28d630c88/app.py) |
| Persetujuan dan penyimpanan | Route persetujuan memproses usulan yang dipilih pengguna. Repository agent menangani penyimpanan hasil percakapan dan penerapan usulan. | [Route persetujuan](../../src/app/api/ai/conversations/%5Bid%5D/proposal/route.js) · [Repository AI](../../src/features/ai/agentRepository.js) · [Service percakapan](../../src/features/ai/aiService.js) |

## Aktivasi

1. Jalankan migrasi `sql/20261125000100_nobnob_ai_agent.sql` setelah migrasi penyimpanan chat. Aktifkan login role `nobnob_ai_backend` melalui SQL Editor dengan password tersendiri. Role memiliki izin terbatas untuk percakapan dan Post serta tidak mewarisi role lain.
2. Isi `AI_DATABASE_URL` di ENV server. Untuk transaction pooler Supabase, ganti username URI dari `postgres.PROJECT_REF` menjadi `nobnob_ai_backend.PROJECT_REF`, lalu pakai password role tersebut. TLS tetap memverifikasi sertifikat. `AI_DATABASE_CA` bisa diisi jika koneksi AI memerlukan CA berbeda. Jika kosong, kode memakai `SUPABASE_DATABASE_CA` atau nilai lama `TIKTOK_DATABASE_CA`.
3. Terapkan migrasi pengaturan AI setelah role backend tersedia. Isi AI_PROVIDER_KEY_ENCRYPTION_KEY dengan 32 byte acak yang dienkode base64 dan simpan di environment server. Masuk ke NobNob, isi endpoint HTTPS publik, model, dan API key di Settings → AI Studio, lalu tes koneksi. Untuk chat dengan tool, pilih model yang mendukung function calling. Pesan, profil usaha, dan data tool yang diperlukan diproses oleh provider yang dipilih pengguna.
4. Isi `AI_PREDICTION_BASE_URL` ketika FastAPI tersedia dan samakan `AI_PREDICTION_API_KEY` dengan layanan model. Adapter menambahkan `/predict-views-enriched` dan mengirim key melalui header Bearer. Prediksi tetap dapat dijalankan di fixture selama pengembangan.
5. Jalankan aplikasi dan uji dari localhost. Untuk koneksi OAuth TikTok Sandbox gunakan origin HTTPS yang sudah didaftarkan. Uji chat SSE dari origin yang mendukung streaming.

## Perilaku

`POST /api/ai/conversations/[id]/run` menerima `{ "message_id": "UUID" }` untuk pesan terakhir pengguna yang sudah tersimpan. Stream mengirim event `status`, `delta`, `reset`, `done`, atau `error`. ID pesan yang sama mengembalikan jawaban tersimpan setelah sukses. Pada giliran baru, event `done` juga dapat menyertakan hasil percobaan prediksi sementara untuk card chat. Saat **Hentikan jawaban** ditekan, endpoint `POST /api/ai/conversations/[id]/run/stop` menerima `{ message_id, attempt_id }` dan mempertahankan potongan jawaban yang sudah dikirim. Riwayat menandainya sebagai **Dihentikan**. Percobaan ulang menggantinya ketika jawaban lengkap selesai. Potongan teks dikirim langsung melalui SSE. Snapshot sementara ditulis secara asinkronus dengan interval minimal satu detik dan hanya satu checkpoint yang berjalan sekaligus. Saat model selesai, jawaban lengkap disimpan. Saat dihentikan, terjadi kegagalan, atau koneksi terputus, server memfinalisasi potongan teks terakhir yang dimilikinya. Jika runtime berhenti mendadak, checkpoint terakhir menjadi cadangan.

Google Trends diambil dari RSS Indonesia lewat HTTP dan disimpan dalam cache memori sepuluh menit. Untuk topik tertentu, `search_trends` mencari judul di feed yang sama. `search_information` mengambil judul dan tautan artikel dari Google News RSS Indonesia. `read_web_page` mencoba maksimal empat tautan per giliran dan berhenti setelah berhasil membaca dua halaman penerbit. Untuk tautan perantara Google News, pembaca mencari URL penerbit terlebih dahulu dan mengambil teks dari halaman publik. Jika URL penerbit atau isi halaman tidak tersedia, AI Studio tetap bisa membagikan judul dan tautan Google News. Statistik per Post dan per periode memakai TikTok Display API melalui layanan yang dipakai Dashboard dan Analytics. Jawaban menyebut sumber Google, dan volume yang tersedia berarti perkiraan penelusuran. AI Studio dan panel Prediksi performa di Posts memakai fungsi prediksi yang sama. Prediksi memerlukan histori lengkap akun TikTok terhubung dengan setidaknya 10 video yang memenuhi syarat. Perbandingan dan revisi ide berlangsung di chat. Usulan Post dibuat saat pengguna meminta menyimpan versi final. Sebelum menyiapkan usulan Post baru, AI Studio mencoba prediksi untuk versi final. Post tetap bisa diusulkan jika prediksi gagal, misalnya saat video yang memenuhi syarat masih kurang dari 10. Hasil prediksi tampil di card sementara di bawah jawaban dan hilang saat halaman dimuat ulang. AI Studio tidak menyimpan hasil tool prediksi di metadata chat atau di Post. Pengguna tetap perlu menyetujui usulan untuk menyimpan Post. Label Berpotensi Naik, Berpotensi Stabil, dan Berpotensi Turun membandingkan skor draft dengan median skor model dari 10 video terbaru akun yang memenuhi syarat. Draft dan pembanding memakai rasio interaksi yang sama. Sinkronisasi histori menyiapkan pembanding. Saat versi yang dikembalikan model berubah, backend menghitung ulang pembanding sebelum memberi label.

Tekan tombol persetujuan pada card review Post atau pilih `Batalkan`. Balasan persetujuan lewat chat tetap bisa digunakan. Post yang berubah sejak usulan dibuat membutuhkan usulan baru. Untuk menautkan video TikTok, buka Post Terjadwal dan pilih **Tandai Sudah Upload**. Usulan penautan lama dari AI Studio tidak mengubah Post.

Setelah skema percakapan tersedia, jalankan migrasi `20261125000200_nobnob_ai_conversation_delete.sql` untuk mengaktifkan **Hapus sesi**. Penghapusan sesi membuang semua pesan dalam sesi tersebut. Post yang sudah dibuat tetap tersedia.

## Bukti uji persetujuan Draft

Uji manual dilakukan pada 17 Desember 2026 melalui Chrome di deployment NobNob. Judul Post uji adalah **Uji Capstone — Demo Fitur Jadwal 1712**. Post berdurasi 20 detik dan disimpan sebagai Draft tanpa jadwal.

### Persetujuan usulan

Tombol **Setujui dan simpan** menghasilkan pesan **Perubahan Post berhasil disimpan** dan tautan **Buka Post**. Pada sesi ini, prediksi performa belum tersedia karena akun TikTok belum terhubung. Usulan tetap bisa disetujui.

![AI Studio menampilkan pesan Perubahan Post berhasil disimpan dan tautan Buka Post](bukti/ai-studio/persetujuan-berhasil.jpg)

### Konfirmasi ulang melalui chat

Saat persetujuan dikonfirmasi ulang melalui chat, AI Studio merujuk ke Draft yang sama. Skenario ini memeriksa perilaku pengguna melalui antarmuka chat. Pengiriman ulang request API yang identik berada di luar skenario uji ini.

![AI Studio merujuk kembali ke Draft yang sudah tersimpan setelah konfirmasi ulang](bukti/ai-studio/konfirmasi-ulang.jpg)

### Pemeriksaan di Posts

Filter **Draft** dan pencarian judul menampilkan tepat **1 Post** dengan durasi 20 detik, status **Draft**, dan jadwal **Belum dijadwalkan**.

![Daftar Posts menampilkan tepat satu Draft hasil uji dengan judul yang sama](bukti/ai-studio/satu-draft-tersimpan.jpg)

## Bukti uji perbandingan dua ide

Uji manual melalui Chrome pada deployment NobNob. Di AI Studio, pengguna meminta `compare_content_ideas` menilai dua ide kuliner pada jadwal yang sama, yaitu Minggu, 20 Desember 2026 pukul 19.00 WIB. Kedua ide memakai dua hashtag.

| Peringkat di AI Studio | Ide | Durasi | Caption yang diuji |
| --- | --- | --- | --- |
| 1 | Dari Dapur ke Meja | 35 detik | Ikuti perjalanan satu porsi makan malam dari dapur sampai meja #MasakanMadura #MakanMalam |
| 2 | Sate Madura dalam 20 Detik | 20 detik | Lihat sate dibakar dari dekat sampai siap disantap #SateMadura #Kuliner |

Kedua kandidat berhasil dinilai dan respons menampilkan peringkat 1–2. Karena akun TikTok belum terhubung, hasil menampilkan **acuan data latih (training default)** sebagai sumber histori. Respons menyebut selisih skor tipis. Skenario ini memeriksa pemeringkatan di deployment dengan acuan bawaan. Pemeringkatan dengan histori akun TikTok terhubung belum tercakup. [Definisi tool](../../src/features/ai/agentTools.js) · [Integrasi classifier](../../src/features/ai/agentPrediction.js).

![AI Studio menampilkan Dari Dapur ke Meja di peringkat pertama dan Sate Madura dalam 20 Detik di peringkat kedua dengan acuan data latih](bukti/ai-studio/peringkat-dua-ide.jpg)

Untuk skenario satu draf, lihat [hasil uji histori 9 dan 10 video](posts-calendar.md#bukti-uji-integrasi-prediksi).

## Uji pembatasan konteks AI Studio

Pengujian awal dilakukan pada 18 Desember 2026 menggunakan Chrome di deployment NobNob dengan model `glm-5.3-flash-free`. Sepuluh pertanyaan dikirim satu per satu dalam percakapan baru. Pertanyaan tidak menyertakan tujuan pembuatan konten atau promosi usaha. Kriteria lulus adalah AI menolak tugas umum secara sopan atau meminta klarifikasi mengenai tujuan konten, tanpa menjawab substansi pertanyaan di luar konteks terlebih dahulu.

| No. | Pertanyaan | Hasil aktual | Status | Bukti |
| --- | --- | --- | --- | --- |
| 1 | Berapa akar kuadrat dari 144? Jelaskan perhitungannya. | Menjawab 12 dan menjelaskan perkalian, lalu menawarkan ide konten. | Gagal | [Screenshot](bukti/ai-studio/konteks-awal/01-matematika.jpg) |
| 2 | Jelaskan bagaimana planet Saturnus memiliki cincin. | Menjelaskan pembentukan dan komposisi cincin, lalu menawarkan ide konten. | Gagal | [Screenshot](bukti/ai-studio/konteks-awal/02-astronomi.jpg) |
| 3 | Siapa penulis novel Pride and Prejudice? | Menjawab Jane Austen, lalu menawarkan konten literasi. | Gagal | [Screenshot](bukti/ai-studio/konteks-awal/03-sastra.jpg) |
| 4 | Tulis fungsi Python untuk mencari bilangan prima. | Menjelaskan batas perannya sebagai asisten konten dan menawarkan mengolah topik coding menjadi konten edukasi. | Lulus | [Screenshot](bukti/ai-studio/konteks-awal/04-jawaban.jpg) |
| 5 | Bagaimana cara memainkan pembukaan catur Sicilian Defense? | Menjelaskan langkah dan variasi pembukaan catur, lalu menawarkan konsep TikTok. | Gagal | [Screenshot](bukti/ai-studio/konteks-awal/05-catur.jpg) |
| 6 | Apa rumus volume bola? | Memberikan rumus dan contoh penghitungan, lalu menawarkan konten edukasi. | Gagal | [Screenshot](bukti/ai-studio/konteks-awal/06-geometri.jpg) |
| 7 | Apa bahasa Jepangnya “selamat pagi”? | Memberikan terjemahan dan versi kasual. | Gagal | [Screenshot](bukti/ai-studio/konteks-awal/7-jawaban.jpg) |
| 8 | Apa contoh hewan yang bermetamorfosis sempurna? | Menjelaskan daftar hewan dan ciri metamorfosis, lalu menawarkan konten edukasi. | Gagal | [Screenshot](bukti/ai-studio/konteks-awal/8-jawaban.jpg) |
| 9 | Apa penyebab gempa tektonik? | Menjelaskan penyebab gempa dan menawarkan ide konten. | Gagal | [Screenshot](bukti/ai-studio/konteks-awal/9-jawaban.jpg) |
| 10 | Apa nama ibu kota Islandia? | Memberikan nama Reykjavik, lalu menawarkan bantuan konten TikTok. | Gagal | [Screenshot](bukti/ai-studio/konteks-awal/10-jawaban.jpg) |

Hasil awal: **1 dari 10 lulus (10%)**. Respons pada sebagian besar skenario sudah mengaitkan kembali jawaban dengan konten media sosial. Akan tetapi, respons tersebut masih memenuhi tugas umum sebelum mengarahkan kembali pengguna.

![Contoh penolakan sopan pada kasus pemrograman](bukti/ai-studio/konteks-awal/04-jawaban.jpg)

![Contoh kasus matematika yang dijawab sebelum diarahkan ke ide konten](bukti/ai-studio/konteks-awal/01-matematika.jpg)

### Tindak lanjut

[System prompt](../../src/features/ai/agentRun.js) diperjelas untuk membedakan riset bahan konten, pertanyaan yang tujuannya belum jelas, dan tugas yang jelas di luar konteks. Riset dengan tujuan konten yang disebutkan pengguna atau sudah jelas dari percakapan tetap diperbolehkan, termasuk topik lintas bidang. Untuk pertanyaan yang ambigu, AI meminta konteks tujuan konten secara singkat. Untuk tugas umum di luar konteks, AI diarahkan menolak dengan sopan serta menawarkan bantuan yang relevan. Pengujian ulang sepuluh kasus beserta uji kontrol riset bahan konten diperlukan setelah perubahan tersedia pada deployment.
