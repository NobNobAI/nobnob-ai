# NobNob

NobNob membantu UMKM, kreator, dan pengelola media sosial merencanakan konten TikTok. Ide, naskah, caption, jadwal, dan hasil peninjauan performa bisa dikelola dalam satu ruang kerja. Sebelum memakai NobNob, proses ini dapat tersebar antara catatan, kalender, dan statistik di TikTok.

## Fitur

| Halaman | Yang bisa dilakukan |
| --- | --- |
| Beranda, Masuk, dan Onboarding | Masuk atau mendaftar dengan Google, lalu buat satu profil usaha. Nama usaha wajib. Deskripsi dan preferensi konten opsional. |
| Dashboard | Lihat jumlah Post per status, agenda, jadwal terlewat, dan ringkasan performa video tertaut. |
| Posts | Buat dan edit draf, atur jadwal WIB, lalu tandai konten Sudah Upload dengan memilih video dari akun TikTok terhubung. |
| Calendar | Lihat jadwal dalam tampilan bulan atau agenda dan ubah jadwal Post. |
| Accounts | Hubungkan akun TikTok Sandbox, buka daftar video publik akun, dan buat Post dari video yang belum tertaut. |
| Analytics | Tinjau tayangan, suka, komentar, dan bagikan pada video tertaut. Gunakan filter periode berdasarkan tanggal unggah WIB. |
| AI Studio | Susun ide, naskah, caption, dan hashtag dalam percakapan yang tersimpan. Telusuri referensi, uji prediksi ide, dan tinjau usulan sebelum disimpan ke Posts. |
| Settings | Ubah profil usaha dan preferensi. Atur endpoint, model, dan API key AI milik sendiri, lalu tes koneksi. |

[Buka NobNob](https://nobnob.vercel.app). Publikasi video dilakukan manual di TikTok. Fitur Posts dan Calendar dapat digunakan setelah onboarding. Koneksi TikTok dan konfigurasi AI dapat ditambahkan kemudian sesuai kebutuhan.

## Alur penggunaan

1. **Masuk dan siapkan profil.** Masuk dengan Google, isi nama usaha di Onboarding, lalu buka ruang kerja. Deskripsi usaha dan preferensi konten bisa dilengkapi di Settings. [Login](src/app/api/auth/login/route.js) · [Onboarding](src/app/api/onboarding/route.js) · [Settings profil](src/app/api/settings/business/route.js).
2. **Catat ide dan jadwalkan unggahan.** Di Posts, buat Draft dengan informasi yang sudah tersedia. Lengkapi naskah atau caption, masukkan tanggal dan jam WIB, lalu cek agenda di Calendar. Jadwal bisa diubah atau dibatalkan. [Validasi Post](src/features/posts/postSchema.js) · [Layanan Posts](src/features/posts/postsService.js) · [Layanan Calendar](src/utils/calendar/service.js).
3. **Tautkan video yang sudah terbit.** Hubungkan akun uji di Accounts. Setelah mengunggah video di TikTok, buka Post dan pilih **Tandai Sudah Upload**. Pilih video publik yang sesuai. NobNob menyimpan tautan serta waktu publikasi aktual. Video yang belum pernah direncanakan di Posts juga dapat diimpor dari Accounts. [Penautan video](src/app/api/posts/%5Bid%5D/link-video/route.js) · [Impor video](src/app/api/posts/import-tiktok/route.js).
4. **Tinjau progres dan statistik.** Dashboard menampilkan status Post dan agenda. Analytics menampilkan tayangan, suka, komentar, dan bagikan dari video tertaut yang tanggal publikasinya masuk periode terpilih. Grafik memakai tanggal publikasi video dan metrik terkini yang tersedia dari TikTok Display API. [Dashboard](docs/features/dashboard.md) · [Analytics](docs/features/analytics.md).
5. **Aktifkan pengingat bila diperlukan.** Di **Settings → Notifikasi**, aktifkan pengingat dan izinkan notifikasi pada perangkat. Web Push dijadwalkan 10 menit sebelum unggah dan saat jadwal tiba. Jika jadwal dibuat kurang dari 10 menit sebelum unggah, pengingat awal dapat diproses setelah jadwal tersimpan. [Cara kerja pengingat](docs/features/upload-reminders.md) · [Workflow](src/features/reminders/uploadReminder.js).

### AI Studio dan model prediksi

Isi endpoint, model, dan API key di **Settings → AI Studio**, lalu jalankan **Tes Koneksi**. Percakapan bisa digunakan untuk riset referensi, pengembangan ide dan naskah, serta penyiapan usulan Post. Usulan disimpan ke Posts setelah pengguna menyetujuinya. Percakapan dan pesan tersimpan, sementara keluaran tool prediksi yang tampil sementara di chat tidak diarsipkan sebagai riwayat inferensi lengkap. [Aktivasi dan perilaku AI Studio](docs/features/ai-studio-agents.md) · [Definisi tool](src/features/ai/agentTools.js) · [Route persetujuan](src/app/api/ai/conversations/%5Bid%5D/proposal/route.js).

| Penggunaan | Implementasi dan cara membaca hasil |
| --- | --- |
| Meninjau satu draf | Backend memanggil `/predict-views-enriched`. Skor draf dibandingkan dengan median skor model dari 10 video publik akun yang memenuhi syarat. Label Naik, Stabil, atau Turun menyatakan posisi relatif terhadap pembanding akun. Jika histori belum cukup, UI menampilkan status histori. [Panel Posts](src/features/posts/PostPrediction.jsx) · [Integrasi prediksi](src/features/ai/agentPrediction.js). |
| Membandingkan beberapa ide | Tool `compare_content_ideas` memanggil `/predict-high-views` untuk memberi skor dan mengurutkan kandidat ide. Kelas views tinggi mengacu pada ambang dari data latih. Skor digunakan untuk pembandingan kandidat. [Definisi tool](src/features/ai/agentTools.js) · [Integrasi classifier](src/features/ai/agentPrediction.js). |

Prediksi berasal dari dataset TikTok publik. Dataset tidak memuat `creator_id`, sehingga histori pada pelatihan memakai proksi nama sound. Dokumentasi model merinci pemrosesan data, split kronologis, perbandingan konfigurasi, metrik dan versi artefak, serta contoh pemakaian API. [Sumber dan preprocessing](https://github.com/NobNobAI/nobnob-prediction-api#data-prapemrosesan-dan-sumber) · [Evaluasi artefak](https://github.com/NobNobAI/nobnob-prediction-api#evaluasi-artefak-terkini) · [Serah terima hasil Data Science](https://github.com/NobNobAI/nobnob-prediction-api#cara-menggunakan-hasil-data-science).

## Tautan Model ML

NobNob memanggil layanan FastAPI di repositori Prediction API untuk menjalankan kedua model berikut. Tautan unduhan mengarah ke versi artefak yang sama dengan kode layanan pada commit tersebut.

| Artefak | Digunakan untuk |
| --- | --- |
| [Unduh `model_prediksi_views.pkl`](https://raw.githubusercontent.com/NobNobAI/nobnob-prediction-api/4b633f0e3a6c99deaacc300428077cd3ee9c4bb3/model_prediksi_views.pkl) | Regresi tayangan untuk penilaian satu draf melalui `/predict-views-enriched`. |
| [Unduh `model_potensi_views_tinggi.pkl`](https://raw.githubusercontent.com/NobNobAI/nobnob-prediction-api/4b633f0e3a6c99deaacc300428077cd3ee9c4bb3/model_potensi_views_tinggi.pkl) | Klasifikasi potensi tayangan untuk membandingkan ide melalui `/predict-high-views`. |

Untuk memuat model secara lokal, gunakan **Python 3.13** dan dependensi dari [`requirements.txt`](https://github.com/NobNobAI/nobnob-prediction-api/blob/4b633f0e3a6c99deaacc300428077cd3ee9c4bb3/requirements.txt). Simpan kedua file `.pkl` di root checkout Prediction API, sejajar dengan `app.py`. Layanan memuat keduanya saat dijalankan. Untuk menguji pemuatan artefak secara langsung dari folder tersebut, jalankan:

```bash
python -m pip install -r requirements.txt
python -c "import joblib; joblib.load('model_prediksi_views.pkl'); joblib.load('model_potensi_views_tinggi.pkl')"
```

Contoh input, pengolahan fitur, dan evaluasi model tersedia di [README Prediction API](https://github.com/NobNobAI/nobnob-prediction-api/blob/4b633f0e3a6c99deaacc300428077cd3ee9c4bb3/README.md#evaluasi-artefak-terkini).

### Pengujian pembatasan konteks AI Studio

Pada pengujian Chrome tanggal 18 Desember 2026, AI Studio menerima 10 pertanyaan umum tanpa tujuan konten. Satu pertanyaan ditolak dengan sopan dan sembilan pertanyaan dijawab langsung (1/10 lulus). System prompt kemudian diperjelas agar AI tetap membantu riset bahan konten, meminta klarifikasi untuk pertanyaan ambigu, dan menolak tugas umum yang jelas di luar konteks. Pengujian ulang setelah deployment menghasilkan 8/10 lulus (80%), dibandingkan 1/10 (10%) pada pengujian awal. Dua pertanyaan umum masih dijawab langsung. Tim mempertahankan konfigurasi tersebut agar riset bahan konten tetap fleksibel. Uji kontrol bahan konten dan penyimpanan potongan jawaban saat streaming dihentikan juga berhasil. [Matriks 10 pertanyaan dan screenshot hasil aktual](docs/features/ai-studio-agents.md#uji-pembatasan-konteks-ai-studio).

## Implementasi teknis

| Bagian | Lokasi implementasi |
| --- | --- |
| Antarmuka dan API | Next.js App Router mengelola halaman dan Route Handlers. Antarmuka Posts memakai Fetch ke API web. Layanan model FastAPI dihosting terpisah. [Halaman Posts](src/app/dashboard/posts/page.jsx) · [Klien API Posts](src/features/posts/postsApi.js) · [Route API Posts](src/app/api/posts/route.js). |
| Tampilan responsif dan umpan balik | Tailwind dan kontrol React bersama digunakan untuk navigasi, dialog, dan formulir. Halaman dan dialog memakai indikator pemuatan serta pesan saat aksi gagal. [Dependensi](package.json) · [Shell ruang kerja](src/components/WorkspaceShell.jsx) · [Kontrol bersama](src/components/Controls.jsx) · [Loading Posts](src/app/dashboard/posts/loading.jsx) · [Dialog penautan](src/features/posts/LinkVideoForm.jsx). |
| Penyimpanan, akses, dan validasi | Supabase PostgreSQL menyimpan data aplikasi. Kebijakan berdasarkan pemilik membatasi akses. Zod memvalidasi isian Post dan aturan status menentukan kapan jadwal wajib diisi. [Sesi pengguna](src/lib/auth/requireUser.js) · [Skema SQL dan RLS](sql/nobnob_bootstrap.sql) · [Skema Post](src/features/posts/postSchema.js). |
| Integrasi eksternal | Koneksi video memakai TikTok Login Kit dan Display API. AI Studio memakai adapter penyedia OpenAI-compatible. Web Push memakai Vercel Workflows. [Accounts TikTok](docs/features/accounts-tiktok-history.md) · [Adapter penyedia AI](src/features/ai/chatProvider.js) · [Pengingat unggah](docs/features/upload-reminders.md). |

### Perubahan cakupan dan batas penggunaan

- Akses publik dengan Google dan satu profil usaha per akun menggantikan whitelist awal. [Rancangan autentikasi](Rancangan_Teknis_dan_Sprint_NobNob.md#4-auth-publik-dan-onboarding).
- Unggahan tetap dilakukan di TikTok. Integrasi diuji melalui akun yang diberi izin di TikTok Sandbox. Pakai akun dan lingkungan yang tercatat saat menyertakan bukti koneksi. [Dokumentasi Accounts](docs/features/accounts-tiktok-history.md).
- Analytics menampilkan metrik terkini menurut tanggal unggah video tertaut. Perubahan metrik historis antarwaktu berada di luar kemampuan grafik saat ini. Pengingat unggah ditambahkan untuk membantu pengelola mengikuti jadwal. [Analytics](docs/features/analytics.md) · [Pengingat](docs/features/upload-reminders.md).

### Skenario verifikasi Capstone

| Skenario | Hasil yang diperiksa | Lokasi rujukan |
| --- | --- | --- |
| Login dan kepemilikan data | Pengguna baru masuk dan mengisi profil. Akun kedua hanya melihat Post miliknya sendiri. | [Login dan onboarding](#supabase-dan-login-google) · [RLS](sql/nobnob_bootstrap.sql). |
| Draft, jadwal, dan Calendar | Draft tersimpan tanpa jadwal. Post Terjadwal tampil pada tanggal yang sama di Calendar. Jadwal yang dibatalkan keluar dari agenda aktif. | [Skema Posts](src/features/posts/postSchema.js) · [Calendar](docs/features/posts-calendar.md). |
| Penautan dan Analytics | Pada akun uji, Post berubah menjadi Sudah Upload setelah konfirmasi video. Tautan dan tanggal publikasi tersimpan. Filter Analytics mencakup tanggal publikasi video yang diperiksa. | [Route penautan](src/app/api/posts/%5Bid%5D/link-video/route.js) · [Analytics](docs/features/analytics.md). |
| Usulan dan persetujuan AI | AI Studio menampilkan usulan. Setelah disetujui, Draft muncul di Posts. Catat penyedia dan model yang dipakai untuk uji generatif. | [AI Studio](docs/features/ai-studio-agents.md#perilaku) · [Route persetujuan](src/app/api/ai/conversations/%5Bid%5D/proposal/route.js). |
| Prediksi draf dan perbandingan ide | Akun dengan histori yang cukup mendapat label prediksi. Akun tanpa cukup video mendapat status histori. Dua atau lebih ide bisa dibandingkan lewat tool classifier. | [Integrasi prediksi](src/features/ai/agentPrediction.js) · [OpenAPI model](https://nobnob-prediction-api.vercel.app/docs). |
| Web Push | Pada perangkat yang berlangganan, periksa pengingat sebelum dan saat unggah. Uji bahwa perubahan atau pembatalan jadwal menghentikan pemicu dari jadwal lama. | [Dokumentasi pengingat](docs/features/upload-reminders.md) · [Workflow](src/features/reminders/uploadReminder.js). |

Saat mencatat hasil, sertakan versi kode, lingkungan uji, dan keluaran yang terlihat. Tabel ini mencatat skenario dan hasil yang diperiksa. Bukti hasil aktual dapat ditautkan di Project Brief melalui rekaman demo, tangkapan layar perangkat, atau keluaran tes Capstone.

## Stack dan alur data

- **Web:** Next.js App Router, React, Tailwind CSS, TanStack Query, React Hook Form, dan Zod.
- **Data dan autentikasi:** Supabase Auth dengan Google, PostgreSQL, Row Level Security, serta Supabase Vault untuk menyimpan rahasia yang sudah dienkripsi oleh backend.
- **AI Studio:** `react-agent-js`, model OpenAI-compatible yang dipilih pengguna, Google Trends Indonesia RSS untuk topik penelusuran, dan Google News Indonesia RSS untuk referensi artikel.
- **TikTok:** Login Kit Web dan Display API. Accounts menelusuri video publik sebagai sumber histori prediksi. Dashboard dan Analytics meminta statistik video tertaut melalui API resmi saat data dimuat atau disegarkan.
- **Prediksi:** FastAPI di repo terpisah. Backend NobNob membandingkan skor model untuk calon Post dengan median skor model dari video publik akun yang sama.

## Setup Environment

Siapkan Git, Node.js `>=20.9.0`, npm, serta proyek Supabase pengembangan. Untuk mode tunnel, pasang `cloudflared` dan pastikan tersedia di PATH.

```bash
git clone https://github.com/NobNobAI/nobnob-ai.git
cd nobnob-ai
npm ci
```

Buat `.env.local` dari [`.env.example`](.env.example). Di PowerShell, jalankan `Copy-Item .env.example .env.local`. Di macOS atau Linux, jalankan `cp .env.example .env.local`. Isi konfigurasi dasar berikut:

| Variabel | Nilai |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL dari Supabase. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key dari proyek Supabase yang sama. |

### Supabase dan login Google

1. Untuk proyek baru, jalankan [`sql/nobnob_bootstrap.sql`](sql/nobnob_bootstrap.sql) satu kali di Supabase SQL Editor sebagai pemilik proyek. Bootstrap sudah mencakup skema dan fungsi aplikasi, termasuk Accounts, AI Studio, pengingat unggah, dan pencarian histori.
2. Untuk database yang sudah berisi skema NobNob, lanjutkan dari migrasi terakhir yang diterapkan sesuai [panduan SQL](sql/README.md).
3. Aktifkan penyedia Google di Supabase Auth dan masukkan Client ID serta Client Secret Google. Gunakan callback Supabase yang ditampilkan pada pengaturan penyedia Google sebagai **Authorized redirect URI** di Google Cloud.
4. Untuk pengembangan lokal, atur **Site URL** ke `http://localhost:3000` dan tambahkan `http://localhost:3000/auth/callback` ke **Redirect URLs** di Supabase. Untuk domain lain, gunakan origin dan callback yang sesuai.

## Cara Menjalankan Aplikasi

```bash
npm run dev:local
```

Buka [localhost:3000](http://localhost:3000), masuk dengan Google, lalu isi profil usaha. Dashboard akan terbuka setelah onboarding selesai. Posts dan Calendar bisa dipakai dengan konfigurasi dasar.

Untuk pengujian yang memerlukan HTTPS, jalankan `npm run dev` untuk menyalakan Next.js beserta Cloudflare Quick Tunnel. URL HTTPS tampil pada log `[tunnel]` dan dapat berubah ketika tunnel dijalankan ulang. Daftarkan origin yang dipakai pada pengaturan OAuth yang sesuai. Tekan `Ctrl+C` untuk menghentikan proses lokal.

### Menjalankan Prediction API secara lokal

Langkah ini diperlukan jika ingin menjalankan layanan prediksi sendiri untuk pengujian lokal. Checkout [repo Prediction API](https://github.com/NobNobAI/nobnob-prediction-api) dan jalankan perintah berikut dari root repo tersebut. Siapkan Python 3.13 dan dependensi seperti pada [Tautan Model ML](#tautan-model-ml).

```powershell
$env:AI_PREDICTION_API_KEY = "<key-lokal>"
python -m uvicorn app:app --host 127.0.0.1 --port 8000
```

Gunakan nilai key yang sama pada `AI_PREDICTION_API_KEY` di `.env.local` aplikasi web. Isi `AI_PREDICTION_BASE_URL=http://127.0.0.1:8000`, lalu jalankan ulang web. Buka [endpoint health](http://127.0.0.1:8000/health) untuk memeriksa status pemuatan model.

## Mengaktifkan integrasi

| Fitur | Variabel dan langkah |
| --- | --- |
| TikTok Sandbox | Isi `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI`, `TIKTOK_DATABASE_URL`, dan `TIKTOK_TOKEN_ENCRYPTION_KEY`. Aktifkan Login Kit Web dan Display API dengan scope `user.info.basic` dan `video.list`. Tambah akun uji dan daftarkan callback HTTPS `/api/accounts/tiktok/callback` di Developer Portal. |
| AI Studio | Isi `AI_DATABASE_URL` dan `AI_PROVIDER_KEY_ENCRYPTION_KEY`. Setelah login, buka **Settings → AI Studio**, simpan endpoint HTTPS publik, model yang mendukung function calling, dan API key milikmu. Jalankan **Tes Koneksi**. |
| Prediksi | Isi `AI_PREDICTION_BASE_URL` dengan origin FastAPI dan samakan `AI_PREDICTION_API_KEY` pada server web dan server model. Sambungkan akun TikTok yang punya histori video publik. |
| Pengingat unggah | Siapkan database workflow dan kunci VAPID sesuai [panduan penerapan](docs/features/upload-reminders.md#penerapan), lalu aktifkan di Settings. |

`TIKTOK_DATABASE_URL` dan `AI_DATABASE_URL` memakai role backend berbeda pada database Supabase yang sama. Buat kunci enkripsi terpisah dengan `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. Gunakan `SUPABASE_DATABASE_CA` jika koneksi PostgreSQL pada host Supabase yang sama memerlukan CA khusus. Simpan kredensial dan kunci server di environment. Lihat [.env.example](.env.example) untuk daftar lengkap.

### Performa konten

Buka panel **Prediksi performa** di Posts atau minta AI Studio menguji sebuah ide. Prediksi menggunakan durasi 10–180 detik, jadwal mendatang dalam WIB, hingga 15 hashtag unik, dan histori lengkap dengan setidaknya sepuluh video TikTok yang memenuhi syarat. Caption dapat dikosongkan. NobNob membandingkan skor draft dengan median skor model dari sepuluh video terbaru yang memenuhi syarat dari akun tersebut. Hasilnya **Berpotensi Turun** di bawah 90%, **Berpotensi Stabil** pada 90–110%, atau **Berpotensi Naik** di atas 110% dari median. Angka tayangan aktual tetap tersedia di histori. Perubahan input terkait meminta penghitungan ulang.

Median disimpan di cache memori server hingga lima menit per koneksi TikTok. Jika instance Vercel berganti atau cache berakhir, server menyiapkan kembali skor pembanding.

Model FastAPI menggunakan Random Forest Regressor. Tabel perbandingan empat kandidat, sumber input pelatihan, alasan pemilihan, dan keterbatasan pada akun baru dijelaskan di [README Prediction API](https://github.com/NobNobAI/nobnob-prediction-api#eksperimen-pemilihan-model). Layanan dapat diperiksa melalui [Swagger Prediction API](https://nobnob-prediction-api.vercel.app/docs).

## Deployment

Deploy web Next.js dan Prediction API sebagai dua proyek Vercel. Untuk prediksi lokal, jalankan FastAPI mengikuti README repo model dan gunakan `http://127.0.0.1:8000` sebagai `AI_PREDICTION_BASE_URL` pada web lokal.

1. Terapkan migrasi ke Supabase tujuan dan isi environment Vercel sesuai fitur yang akan dipakai.
2. Atur Site URL dan redirect Google/Supabase sesuai domain web. Jika memakai TikTok Sandbox, daftarkan callback HTTPS yang sama dengan `TIKTOK_REDIRECT_URI`.
3. Buka `/health` pada layanan model untuk memeriksa pemuatan model. Lalu uji prediksi dari aplikasi. Lakukan deployment ulang setelah menambahkan atau mengganti environment variable pada Vercel.
4. Uji login, onboarding, perubahan jadwal, penautan video, statistik, dan persetujuan usulan di AI Studio. Uji pada desktop dan HP. OAuth TikTok memakai akun uji yang diizinkan Sandbox.

## Pengujian dan kontribusi

```bash
npm run lint
npm test
npm run build
npm run test:browser
```

Tes unit dan integrasi SQL memakai PostgreSQL dalam memori melalui PGlite. Playwright memakai Chrome serta fixture Auth/PostgREST lokal pada port `54329` dan aplikasi pada port `3101`. Pastikan kedua port tersedia. Skrip pengujian web membutuhkan berkas tes dari workspace tim. Jika checkout belum memuat direktori `tests/`, gunakan skenario verifikasi di atas atau checkout yang memiliki suite tes. Fixture dipakai untuk verifikasi lokal. Periksa Google, TikTok, provider AI, dan API prediksi secara terpisah bila menguji koneksi dengan layanan yang sebenarnya.

Gunakan branch pengembangan tim seperti `dev-mada`, `dev-cleo`, atau `dev-novan`. Ambil perubahan terbaru dari `staging`, jalankan pemeriksaan terkait, lalu arahkan pull request ke `staging` dengan nomor kartu Sprint.

## Dokumentasi proyek

- [Dokumentasi fitur dan bukti Capstone](docs/features/README.md)

- [Rancangan teknis dan kontrak API](Rancangan_Teknis_dan_Sprint_NobNob.md)
- [Migrasi SQL](sql/README.md)
- [Accounts dan histori TikTok](docs/features/accounts-tiktok-history.md) · [Vault TikTok](docs/features/vault-tiktok.md)
- [AI Studio dan Settings](docs/features/ai-studio-agents.md)
- [Dashboard](docs/features/dashboard.md) · [Calendar](docs/features/posts-calendar.md) · [Analytics](docs/features/analytics.md)
- [Board Trello NobNob](https://trello.com/b/4tz4FZ5m/nobnob)

Kontak Tim NobNob: [nobnob@madaputra.my.id](mailto:nobnob@madaputra.my.id).
