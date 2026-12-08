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

Publikasi video dilakukan manual di TikTok. Fitur Posts dan Calendar dapat digunakan setelah onboarding. Koneksi TikTok dan konfigurasi AI dapat ditambahkan kemudian sesuai kebutuhan.

## Stack dan alur data

- **Web:** Next.js App Router, React, Tailwind CSS, TanStack Query, React Hook Form, dan Zod.
- **Data dan autentikasi:** Supabase Auth dengan Google, PostgreSQL, Row Level Security, serta Supabase Vault untuk menyimpan rahasia yang sudah dienkripsi oleh backend.
- **AI Studio:** `react-agent-js`, model OpenAI-compatible yang dipilih pengguna, Google Trends Indonesia RSS untuk topik penelusuran, dan Google News Indonesia RSS untuk referensi artikel.
- **TikTok:** Login Kit Web dan Display API. Accounts menelusuri video publik sebagai sumber histori prediksi. Dashboard dan Analytics meminta statistik video tertaut melalui API resmi saat data dimuat atau disegarkan.
- **Prediksi:** FastAPI di repo terpisah. Backend NobNob membandingkan skor model untuk calon Post dengan median skor model dari video publik akun yang sama.

## Menjalankan secara lokal

Siapkan Git, Node.js `>=20.9.0`, npm, serta proyek Supabase pengembangan. Untuk mode tunnel, pasang `cloudflared` dan pastikan tersedia di PATH.

```bash
git clone https://github.com/Mazees/nobnob-ai.git
cd nobnob-ai
npm ci
```

Salin `.env.example` ke `.env.local`. Di PowerShell gunakan `Copy-Item .env.example .env.local`. Di macOS atau Linux gunakan `cp .env.example .env.local`. Isi konfigurasi Supabase untuk mulai memakai aplikasi.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

```bash
npm run dev:local
```

Buka [localhost:3000](http://localhost:3000). Gunakan `npm run dev` jika perlu menjalankan Next.js dan Cloudflare Quick Tunnel sekaligus. URL HTTPS muncul pada log `[tunnel]` dan bisa berubah saat tunnel dimulai ulang. Gunakan origin yang terdaftar ketika menguji callback OAuth. `Ctrl+C` menghentikan proses pengembangan yang dijalankan perintah tersebut.

## Supabase dan login Google

1. Untuk proyek kosong, jalankan [bootstrap NobNob](sql/nobnob_bootstrap.sql). Bootstrap mencakup skema publik sampai penyimpanan percakapan.
2. Untuk proyek lama, ikuti [panduan SQL](sql/README.md) dan lanjutkan dari migrasi terakhir yang tercatat. Gunakan jalur migrasi sesuai skema yang sudah ada.
3. Setelah bootstrap, terapkan migrasi lanjutan sesuai urutan berikut untuk mengaktifkan fitur yang dipakai.

   | Urutan | Migrasi |
   | --- | --- |
   | 1 | [Vault TikTok](sql/20261124000100_nobnob_tiktok_vault.sql) |
   | 2 | [Accounts TikTok dan enkripsi token](sql/20261124000200_nobnob_tiktok_accounts.sql) |
   | 3 | [Agent AI Studio](sql/20261125000100_nobnob_ai_agent.sql) |
   | 4 | [Penghapusan sesi AI Studio](sql/20261125000200_nobnob_ai_conversation_delete.sql) |
   | 5 | [Penyimpanan prediksi Post](sql/20261125000300_nobnob_post_prediction_insert.sql) |
   | 6 | [Settings dan enkripsi API key AI](sql/20261203000100_nobnob_ai_settings.sql) |

4. Aktifkan Google di Supabase Auth. Atur Site URL dan allowlist redirect untuk origin yang dipakai. Callback aplikasi adalah `/auth/callback`. Jika masih ada hook pendaftaran whitelist dari versi lama, nonaktifkan hook tersebut.
5. Masuk melalui `/login`, simpan profil di `/onboarding`, lalu buka `/dashboard`. Gunakan dua akun terpisah untuk memeriksa isolasi data.

## Mengaktifkan integrasi

| Fitur | Variabel dan langkah |
| --- | --- |
| TikTok Sandbox | Isi `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI`, `TIKTOK_DATABASE_URL`, dan `TIKTOK_TOKEN_ENCRYPTION_KEY`. Aktifkan Login Kit Web dan Display API dengan scope `user.info.basic` dan `video.list`. Tambah akun uji dan daftarkan callback HTTPS `/api/accounts/tiktok/callback` di Developer Portal. |
| AI Studio | Isi `AI_DATABASE_URL` dan `AI_PROVIDER_KEY_ENCRYPTION_KEY`. Setelah login, buka **Settings → AI Studio**, simpan endpoint HTTPS publik, model yang mendukung function calling, dan API key milikmu. Jalankan **Tes Koneksi**. |
| Prediksi | Isi `AI_PREDICTION_BASE_URL` dengan origin FastAPI dan samakan `AI_PREDICTION_API_KEY` pada server web dan server model. Sambungkan akun TikTok yang punya histori video publik. |

`TIKTOK_DATABASE_URL` dan `AI_DATABASE_URL` memakai role backend berbeda pada database Supabase yang sama. Buat kunci enkripsi terpisah dengan `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. Gunakan `SUPABASE_DATABASE_CA` jika koneksi PostgreSQL pada host Supabase yang sama memerlukan CA khusus. Simpan kredensial dan kunci server di environment. Lihat [.env.example](.env.example) untuk daftar lengkap.

### Performa konten

Buka panel **Prediksi performa** di Posts atau minta AI Studio menguji sebuah ide. Prediksi menggunakan durasi 10–180 detik, jadwal mendatang dalam WIB, hingga 15 hashtag unik, dan histori lengkap dengan setidaknya sepuluh video TikTok yang memenuhi syarat. Caption dapat dikosongkan. NobNob membandingkan skor draft dengan median skor model dari sepuluh video terbaru yang memenuhi syarat dari akun tersebut. Hasilnya **Berpotensi Turun** di bawah 90%, **Berpotensi Stabil** pada 90–110%, atau **Berpotensi Naik** di atas 110% dari median. Angka tayangan aktual tetap tersedia di histori. Perubahan input terkait meminta penghitungan ulang.

Median disimpan di cache memori server hingga lima menit per koneksi TikTok. Jika instance Vercel berganti atau cache berakhir, server menyiapkan kembali skor pembanding.

Model FastAPI menggunakan Random Forest Regressor. Tabel perbandingan empat kandidat, sumber input pelatihan, alasan pemilihan, dan keterbatasan pada akun baru dijelaskan di [README Prediction API](https://github.com/NobNobAI/nobnob-prediction-api#evaluasi-model). Layanan dapat diperiksa melalui [Swagger Prediction API](https://nobnob-prediction-api.vercel.app/docs).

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

Tes unit dan integrasi SQL memakai PostgreSQL dalam memori melalui PGlite. Playwright memakai Chrome serta fixture Auth/PostgREST lokal pada port `54329` dan aplikasi pada port `3101`. Pastikan kedua port tersedia. Fixture dipakai untuk verifikasi lokal. Periksa Google, TikTok, provider AI, dan API prediksi secara terpisah bila menguji koneksi dengan layanan yang sebenarnya.

Gunakan branch pengembangan tim seperti `dev-mada`, `dev-cleo`, atau `dev-novan`. Ambil perubahan terbaru dari `staging`, jalankan pemeriksaan terkait, lalu arahkan pull request ke `staging` dengan nomor kartu Sprint.

## Dokumentasi proyek

- [Rancangan teknis dan kontrak API](Rancangan_Teknis_dan_Sprint_NobNob.md)
- [Migrasi SQL](sql/README.md)
- [Accounts dan histori TikTok](docs/features/accounts-tiktok-history.md) · [Vault TikTok](docs/features/s1-10-tiktok-vault.md)
- [AI Studio dan Settings](docs/features/ai-studio-agents.md)
- [Dashboard](docs/features/dashboard.md) · [Calendar](docs/features/s2-06-calendar.md) · [Analytics](docs/features/s2-07-analytics.md)
- [Board Trello NobNob](https://trello.com/b/4tz4FZ5m/nobnob)

Kontak Tim NobNob: [nobnob@madaputra.my.id](mailto:nobnob@madaputra.my.id).
