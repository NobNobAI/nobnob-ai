# Accounts TikTok — penerapan dan kontrak histori

Implementasi memakai Login Kit Web/Display API untuk sandbox terlebih dahulu. Halaman tersedia di /dashboard/accounts setelah login dan onboarding. Setelah terhubung, pengguna dapat [mengimpor video publik menjadi Post](../../src/app/api/posts/import-tiktok/route.js) atau [menautkan video ke Post yang sudah ada](../../src/app/api/posts/%5Bid%5D/link-video/route.js). Penerapan OAuth di dokumen ini memakai akun uji Sandbox.

## Rujukan implementasi

| Bagian | Yang diperiksa | File kode |
| --- | --- | --- |
| Antarmuka dan pemilih video | Halaman Accounts mengambil daftar video, menampilkan halaman lanjutan, dan menyediakan impor ke Posts. | [AccountsWorkspace](../../src/features/accounts/AccountsWorkspace.jsx) · [Query daftar video](../../src/features/accounts/useAccountVideos.js) · [Route daftar video](../../src/app/api/accounts/tiktok/videos/route.js) |
| OAuth TikTok | Route koneksi memulai alur Login Kit. Callback memproses hasil otorisasi dan memakai handler Accounts. | [Connect](../../src/app/api/accounts/tiktok/connect/route.js) · [Callback](../../src/app/api/accounts/tiktok/callback/route.js) · [Handler Accounts](../../src/features/accounts/handlers.js) |
| Sinkronisasi dan histori | Provider meminta metadata TikTok. Layanan histori menormalisasi video dan menyusun ringkasan untuk fitur yang memerlukannya. | [Provider TikTok](../../src/features/accounts/provider.js) · [Histori video](../../src/features/accounts/history.js) · [Route histori](../../src/app/api/accounts/tiktok/history/route.js) |
| Pemulihan dan penautan | Route khusus menangani pemulihan koneksi, impor video sebagai Post, dan penautan video ke Post yang sudah ada. | [Pemulihan](../../src/app/api/accounts/tiktok/recovery/route.js) · [Impor](../../src/app/api/posts/import-tiktok/route.js) · [Penautan](../../src/app/api/posts/%5Bid%5D/link-video/route.js) |

## Langkah penerapan

1. Pastikan migrasi akses publik, sesi AI dan S1-10 sudah sesuai project tujuan.
2. Review lalu jalankan seluruh [20261124000200_nobnob_tiktok_accounts.sql](../../sql/20261124000200_nobnob_tiktok_accounts.sql) sebagai postgres. Role nobnob_tiktok_backend tetap dipakai, tetapi EXECUTE fungsi plaintext lama dicabut. Jangan menjalankan ulang migrasi S1-10 setelah migrasi ini.
3. Preflight menghentikan migrasi bila accounts.token_secret_id masih terisi. Tidak ada penghapusan/conversi token otomatis. Jika sudah ada token legacy, siapkan konversi backend atau putuskan koneksi lama secara terkontrol sebelum melanjutkan. Jangan mengatasi preflight dengan menghapus data tanpa pemeriksaan.
4. Aktifkan credential role sesuai [panduan koneksi PostgreSQL](#koneksi-postgresql-untuk-tiktok). Gunakan pooler dan role khusus, bukan postgres/service_role. Kode backend memakai pg dengan pool satu koneksi dan verifikasi TLS. Jika project memerlukan CA khusus, isi SUPABASE_DATABASE_CA dengan sertifikat CA resmi; jangan mematikan validasi TLS.
5. Konfigurasikan aplikasi sandbox di Developer Portal. Aktifkan Login Kit Web dan Display API, scope user.info.basic serta video.list, dan otorisasi akun uji yang diizinkan sandbox.
6. Daftarkan callback HTTPS persis https://DOMAIN/api/accounts/tiktok/callback. Untuk pengujian OAuth lokal gunakan origin HTTPS yang sudah didaftarkan, bukan callback HTTP localhost. Pastikan pengaturan origin Google/Supabase yang sudah ada sesuai origin tersebut; jangan mengganti login NobNob dengan login TikTok.
7. Terapkan [migrasi pemulihan koneksi](../../sql/20261208000100_nobnob_tiktok_recovery.sql) sebelum merilis aplikasi yang memakai alur pemulihan.
8. Isi environment server berikut dan mulai ulang server lokal. Deployment dan konfigurasi provider dilakukan terpisah.

```env
TIKTOK_DATABASE_URL=
SUPABASE_DATABASE_CA=
TIKTOK_CLIENT_KEY=
TIKTOK_CLIENT_SECRET=
TIKTOK_REDIRECT_URI=https://DOMAIN/api/accounts/tiktok/callback
TIKTOK_TOKEN_ENCRYPTION_KEY=
```

Key enkripsi adalah 32 byte acak, dikodekan base64. Buat sendiri secara lokal menggunakan pengelola secret atau crypto.randomBytes(32).toString("base64"). Jangan kirim atau commit key/credential. Pertahankan key selama koneksi masih dipakai; penggantian key tanpa proses rotasi menyebabkan ciphertext lama tidak dapat dibuka. Pada tahap ini rotasi key memerlukan migrasi terkontrol atau disconnect/reconnect sebelum key lama dibuang.

## Koneksi PostgreSQL untuk TikTok

Aktifkan login role `nobnob_tiktok_backend` setelah migrasi. Di Supabase, salin URI **Transaction pooler** dari proyek tujuan. Gunakan username `nobnob_tiktok_backend.PROJECT_REF`, password khusus role yang sudah di-URL-encode, dan host serta port dari dialog Connect. Simpan URI sebagai `TIKTOK_DATABASE_URL` di environment server. Koneksi tetap memakai verifikasi sertifikat dan dapat memakai `SUPABASE_DATABASE_CA` jika diperlukan.

## Rahasia dan state

Vault menyimpan envelope AES-256-GCM, bukan token plaintext: v, kid, iv, tag, ciphertext. Nonce dibuat ulang setiap penyimpanan; autentikasi ciphertext mengikat userId dan open_id. Kunci pembukanya hanya berada di ENV backend, bukan di Supabase. Payload di dalam ciphertext memuat access token, refresh token, scope dan waktu kedaluwarsa refresh.

Admin database yang hanya mempunyai akses Supabase tidak mendapatkan plaintext dari envelope tersebut. Pengelola backend yang memiliki key masih berpotensi membuka token. Tidak ada jaminan zero knowledge terhadap pemilik seluruh infrastruktur. Jangan mencetak hasil read_connection atau payload yang telah didekripsi ke log.

Tabel privat nobnob_tiktok.oauth_requests menyimpan satu permintaan aktif per pengguna: request_id, hash state, hash binding cookie+sesi, expiry sepuluh menit, dan waktu konsumsi. State harus cocok dengan cookie __Host-nobnob-tiktok-state dan session_id Supabase terverifikasi. Cookie HttpOnly/Secure/SameSite=Lax dibersihkan setelah koneksi berhasil. Jika pemulihan menunggu konfirmasi, cookie tetap dipakai untuk memverifikasi sesi yang sama selama maksimal lima menit. State lama, sesi berbeda, callback ulang dan percobaan connect yang sudah diganti ditolak.

Callback yang sudah mengonsumsi state tetap harus memiliki request_id yang masih berlaku saat menyimpan koneksi. Disconnect menghapus request, sehingga callback yang terlambat tidak dapat menghubungkan ulang akun.

Role backend hanya mendapat EXECUTE operasi spesifik. Tidak mendapat SELECT tabel aplikasi/Vault/state OAuth, tidak diberi BYPASSRLS dan tidak memakai service_role. UUID pemilik tetap wajib berasal dari guard sesi backend, bukan parameter dari pengguna.

Refresh memakai lease 45 detik dalam sync_state. Lease dan credential version diperiksa saat menyimpan hasil untuk mencegah refresh lama menimpa reconnect/disconnect. Masa berlaku mengikuti expires_in/refresh_expires_in dari provider; refresh token terbaru selalu disimpan. Putuskan Koneksi menghapus token dan melepas ID TikTok di NobNob. Pengguna dapat mencabut izin aplikasi di pengaturan TikTok. Pencabutan otomatis dilepas supaya permintaan lama tidak mencabut izin akun TikTok yang baru dipulihkan.

Setelah OAuth memverifikasi identitas TikTok, GET /api/accounts/tiktok/recovery mengembalikan permintaan yang masih berlaku dalam sesi yang sama. Respons hanya memuat ID permintaan dan nama akun TikTok yang ditampilkan pada dialog. POST ke endpoint yang sama menerima `{ id, confirm }` dan memerlukan origin yang sama. Konfirmasi melepas koneksi lama beserta aksesnya dan menyimpan koneksi baru dalam satu transaksi. Jika akun tujuan sudah punya koneksi lain, pengguna melihat nama kedua akun sebelum konfirmasi. Pembatalan mempertahankan kepemilikan koneksi yang tercatat di NobNob. Post tetap pada pemiliknya.

Verifikasi di sandbox apakah pemberian izin ulang dapat memengaruhi token lama sebelum pengguna mengonfirmasi. Pengujian lokal memeriksa transaksi dan pembatasan akses menggunakan simulasi kontrak Vault.

## Endpoint yang tersedia

Semua endpoint memerlukan sesi dan onboarding. Body/parameter pemilik tidak diterima. Respons JSON memakai { data, meta }; callback/connect memakai redirect dan error menggunakan format aplikasi.

| Endpoint | Perilaku |
|---|---|
| GET /api/accounts/tiktok | Metadata aman: id, display_name, avatar_url, status, expires_at, last_sync_at, has_token |
| GET /api/accounts/tiktok/connect | Memulai state terikat sesi dan redirect OAuth |
| GET /api/accounts/tiktok/callback | Memeriksa state/scope/identitas, menyimpan koneksi baru atau menyiapkan konfirmasi pemulihan, lalu kembali ke Accounts |
| GET/POST /api/accounts/tiktok/recovery | Membaca, mengonfirmasi, atau membatalkan pemulihan dalam sesi yang sama. |
| POST /api/accounts/tiktok/disconnect | Memutus koneksi sendiri; origin wajib sesuai callback origin |
| GET /api/accounts/tiktok/videos?cursor=... | Satu halaman maksimal 20 video. Tiap video memuat `linked_post_id` atau `selection_token` bila dapat dipilih. Meta memuat `next_cursor`, `has_more` dan `fetched_at`. |
| POST /api/posts/[id]/link-video | Terima `{ selection_token, updated_at }` dan tandai Post Terjadwal sebagai Sudah Upload dengan tanggal unggah aktual. |
| POST /api/posts/import-tiktok | Terima `{ selection_token, title, content }` dan buat Post Sudah Upload. Respons 201 berisi Post yang dibuat. |
| GET /api/accounts/tiktok/history?before=... | Histori agregat sebelum timestamp target; default waktu request |

Analytics dan ringkasan performa Dashboard memakai koneksi yang sama. Backend meminta statistik hanya untuk ID video tertaut melalui `POST /v2/video/query/`. Meta laporan menandai sumber `tiktok_display_api`. Statistik disimpan sementara di memori server hingga lima menit per pengguna dan versi koneksi.

Status akun: not_connected, connected, disconnected, reconnect_required. Jika konfigurasi belum tersedia, endpoint mengembalikan 503 yang aman. Tidak ada fallback scraping atau fixture pada endpoint Accounts.

## Service untuk AI Studio

Gunakan accountsService(user.id).history(before, signal) dari modul server. user.id berasal dari requireUser(). Jangan memanggil ulang API aplikasi sendiri lewat HTTP atau menerima histori mentah dari browser sebagai input tepercaya model.

```text
{
  videos: [{
    id, title, description, published_at, duration_seconds,
    cover_url, share_url,
    metrics: { views, likes, comments, shares }
  }],
  coverage: {
    status: "complete" | "partial" | "failed",
    pages, video_count, invalid_video_count, remaining_cursor,
    fetched_at, reason, before, prediction_ready
  },
  summary: {
    eligible_videos,
    excluded: { missing_date, after_target, missing_statistics, zero_views },
    totals: { views, likes, comments, shares },
    average_views,
    historical_like_rate, historical_comment_rate, historical_share_rate,
    clipped_rates
  }
}
```

Bukti pilihan video berlaku lima menit dan terikat ke pengguna dan versi koneksi. Penautan memakai metadata daftar yang telah diambil, sehingga konfirmasi tidak memanggil TikTok lagi. Jika video sudah tertaut atau pilihan sudah kedaluwarsa, API mengembalikan 409 dan pengguna dapat memuat ulang daftar. Pemilih memakai Post milik pengguna untuk menyembunyikan video tertaut. Tahap ini tidak mengubah grant Supabase.

Histori mencakup seluruh video publik yang berhasil diberikan API untuk akun terotorisasi; bukan hanya video tertaut ke Post dan bukan data privat/terhapus. Metadata/statistik tidak menjadi arsip permanen di database/browser storage. Cache hanya memori dengan key pemilik+epoch koneksi, maksimum lima menit dan 200 entri; disconnect/reconnect membuat cache lama tidak dapat digunakan. Cache tidak dijamin bertahan antarmesin serverless.

Setiap request histori memiliki batas 30 detik. Kegagalan sementara dicoba ulang maksimal dua kali per halaman dalam budget tersebut. Nilai retry-after HTTP dihormati dalam budget. Timeout, cursor berulang, data ID invalid dan kegagalan provider menghasilkan partial/failed. Tidak menganggap halaman kosong sebagai akhir bila has_more masih true.

Perhitungan memakai video dengan tanggal valid sebelum waktu target, keempat statistik lengkap, dan views positif. Rata-rata views dan ketiga rasio memakai kumpulan video yang sama. Rasio adalah total interaksi dibagi total views, dibatasi 0..1 dan dibulatkan empat desimal mengikuti kontrak model; clipped_rates menandai pembatasan. Nol asli dipertahankan pada data video; statistik hilang tidak dijadikan nol. Jika tidak ada video yang memenuhi syarat, summary bernilai null untuk angka turunannya.

prediction_ready hanya true bila pagination selesai dan ada video yang memenuhi syarat. Model tidak dipanggil dengan histori partial/failed pada mode histori penuh. Video yang dikecualikan harus tetap diberitahukan; complete menyatakan penelusuran API selesai, bukan jaminan semua video memiliki statistik lengkap. Statistik adalah nilai saat pengambilan, bukan histori pertambahan harian. Penetapan tiga label performa berada di luar service ini.

Halaman mengambil halaman berikutnya otomatis sampai selesai, mempertahankan hasil jika gagal, dan menyediakan Lanjutkan Pengambilan. Muat Ulang tetap dapat memakai cache sampai lima menit; waktu pengambilan bukan diganti menjadi waktu request hanya karena cache dipakai.

## Verifikasi

- node --test tests/accounts.test.mjs
- npx playwright test tests/browser/accounts.spec.mjs
- npm run lint
- npm run build

Tes PostgreSQL lokal menggunakan PGlite dan contract double Vault; AES-GCM menggunakan crypto asli Node. Ini memeriksa schema, izin, transaksi, state, lease, enkripsi dan perilaku layanan, tetapi tidak membuktikan pemasangan/enkripsi extension Vault di Supabase. Tes provider/handler memakai HTTP fixture terisolasi; tes browser memalsukan hanya endpoint Accounts di konteks tes dan tidak membuka bypass autentikasi produksi.

Mada tetap perlu menerapkan SQL dan menguji sandbox nyata dengan akun uji pada HTTPS terdaftar: connect -> data video >20 bila tersedia -> histori -> refresh -> disconnect -> reconnect. Periksa state replay/sesi berbeda, dua pemilik, serta tidak ada token pada network UI/log. Konfigurasi di Developer Portal dan deployment tidak diubah otomatis.
