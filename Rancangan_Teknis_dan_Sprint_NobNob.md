# Rancangan Teknis dan Pembagian Sprint NobNob

Tanggal rancangan awal: 10 November 2026. Revisi arsitektur publik: **20 November 2026**. Catatan implementasi auth: **21 November 2026**.

**Status:** rancangan target implementasi berikutnya. Revisi dokumen yang sama ini tidak berarti kode, SQL, Supabase, SRS atau mockup sudah mengikuti arsitektur baru. Keputusan satu pengguna satu usaha menggantikan akses internal satu usaha sebelumnya.

> **Penyelarasan dengan laporan PLK — 15 Desember 2026.** Rancangan dan catatan sprint awal dipertahankan sebagai riwayat keputusan proyek. Tambahan tentang kebutuhan mitra, perilaku fitur, dan pengujian mengikuti Laporan Akhir PLK Mada Putra, khususnya §3.1.4, §3.2.6–3.2.8, §3.3, dan §4.1.

## 1. Keputusan produk dan tanggung jawab

NobNob menjadi aplikasi web yang dapat didaftari pengguna umum melalui Google. **Satu pengguna memiliki satu usaha** dengan data terpisah dari pengguna lain. Versi pertama tidak memiliki undangan anggota, role admin/user, whitelist, pemilih usaha, tabel workspace, atau pengelolaan banyak usaha. Akun Google untuk login berbeda dari akun TikTok yang dihubungkan.

Fitur tetap Dashboard, Posts, Calendar, Accounts, Analytics, AI Studio, dan Settings. Manajemen konten adalah fitur utama; AI asisten tambahan. Penjadwalan mencatat rencana dan unggah TikTok tetap manual. Profil usaha cukup nama, deskripsi, dan satu kolom preference/content guidelines. Desain mengutamakan penggunaan melalui HP.

| Anggota | Halaman utama | Tanggung jawab pendukung |
| --- | --- | --- |
| Mada | Dashboard, Posts, AI Studio | Supabase, skema/RLS, auth publik, onboarding, guard pemilik, komponen bersama, layanan Posts, integrasi prediksi/AI |
| Cleo | Calendar, Analytics | Kalender WIB, agregasi statistik pemilik, ringkasan Dashboard |
| Novan | Settings, Accounts | Pengaturan usaha/AI, koneksi TikTok, resolver, pagination dan sinkronisasi |

PIC halaman menangani UI, Route Handler, validasi, dan integrasi. **Mada tetap pemegang database.** Tim AI menyediakan dataset, model, baseline, akurasi, ambang kategori dan kontrak input/output. Mada mengintegrasikan layanan, bukan menetapkan algoritma model.

### 1.1 Kondisi repository dan target

| Bagian | Kondisi saat revisi | Target |
| --- | --- | --- |
| Google Auth | Callback/guard publik, profil UUID Auth, dan onboarding sudah diimplementasikan | Verifikasi login Google nyata pada konfigurasi pengguna |
| Skema SQL | Migrasi publik tersedia; Mada mengonfirmasi sudah menerapkannya dan mematikan hook whitelist | Tetap verifikasi dua pemilik pada lingkungan yang dipakai |
| Posts | CRUD/status sudah memakai filter pemilik dan cache identitas | Integrasi resolver resmi berikutnya |
| Publik | Website produk, login/daftar, onboarding, Terms/Privacy sudah ada | Lengkapi kontak legal sebelum pengajuan |
| TikTok | Endpoint sementara mengambil detail per tautan | OAuth/Display API setelah validasi sandbox dan persetujuan |
| AI/prediksi | Belum aktif | Sesuai kontrak tim AI dan konfigurasi pemilik |

Balasan TikTok Support menyatakan aplikasi satu bisnis dengan staf terbatas tidak memenuhi review. Pembukaan akses harus menjadi perubahan produk nyata, bukan sekadar mengganti deskripsi pengajuan. Akses publik **tidak menjamin persetujuan API**.

### 1.2 Dasar kebutuhan pengelola dan pemetaan fitur

Pada 18 Oktober 2026, Tim A26-CS172 mewawancarai pengelola UMKM Masakan Khas Madura Mbak Ana di Foodcourt Pojok 6 Benowo, Surabaya. Sebelum merencanakan promosi melalui akun TikTok khusus kedai, mitra sesekali berpromosi melalui Threads pribadi. Tim menggali cara pengelola menyiapkan ide, memilih waktu unggah, dan mencatat kembali video yang telah terbit sambil menangani kegiatan sehari-hari di kedai.

Pengelola UMKM menjadi satu-satunya aktor pengguna dalam use case laporan PLK. Kode P-01–P-05 berikut dipakai untuk menelusuri temuan wawancara sampai keputusan desain, sesuai §3.1.4 PLK.

| ID | Kondisi yang ditemukan atau diturunkan dari wawancara | Kebutuhan pengelola | Tanggapan NobNob |
| --- | --- | --- | --- |
| P-01 | Ide muncul sebelum materi dan waktu unggah siap. | Simpan ide saat muncul dan lengkapi kemudian. | Simpan satu Post sebagai Draft tanpa jadwal aktif. Rujuk UC-P01. |
| P-02 | Konsep, naskah, dan caption disiapkan bertahap di sela kegiatan kedai. | Temukan catatan yang sama dan lanjutkan pekerjaan. | Cari berdasarkan judul, filter berdasarkan status, lalu buka dan sunting detail Post. Rujuk UC-P01. |
| P-03 | Waktu produksi dan unggah berubah sesuai kesiapan materi. | Tetapkan, pindahkan, atau batalkan jadwal sambil mempertahankan isi. | Simpan jadwal WIB pada Post Terjadwal. Pembatalan mengembalikan status menjadi Draft. Rujuk UC-P02. |
| P-04 | Video dipublikasikan secara manual melalui TikTok setelah direncanakan di NobNob. | Kaitkan rencana dengan unggahan yang benar dan catat waktu publikasinya. | Pilih video publik yang belum tertaut melalui **Tandai Sudah Upload**. Rujuk UC-P03. |
| P-05 | Pengelola perlu melihat perkembangan konten sejak persiapan hingga publikasi. | Tinjau status pekerjaan, jadwal unggah, dan hasil video yang sudah terbit. | Dashboard merangkum status, Calendar menampilkan agenda, dan Analytics membaca metrik video tertaut. Rujuk UC-P03 untuk sumber tautan. |

Pengingat unggah mendukung P-03. AI Studio dan prediksi performa mendukung penyusunan serta peninjauan materi sebelum publikasi. Evaluasi demo mencatat tanggapan mitra terhadap fitur pendukung tersebut secara terpisah dari temuan wawancara awal.

## 2. Stack, arsitektur dan struktur

### 2.1 Stack

| Bagian | Pilihan |
| --- | --- |
| Aplikasi/backend | Next.js App Router + JavaScript, Route Handlers dalam `/api` |
| UI | React, Tailwind CSS, tema/font NobNob; komponen JSX PascalCase |
| Form | React Hook Form + Zod, validasi ulang di server |
| Data/cache UI | TanStack Query, query key menyertakan identitas pemilik |
| Database | Supabase PostgreSQL dengan RLS |
| Auth | Supabase Auth + Google OAuth, cookie SSR |
| Rahasia | Supabase Vault melalui operasi server terbatas |
| AI | Adapter Chat Completions kompatibel OpenAI; endpoint/model/key per pengguna |
| Grafik/kalender | Recharts bila diperlukan; kalender bulan/agenda internal |

Versi repository saat revisi: Next.js 16.4.6, React 19.3.0, Supabase JS 2.119.0 dan SSR 0.12.7. Pakai lockfile dan baca panduan Next.js terpasang sebelum implementasi; tidak melakukan upgrade paket sebagai bagian perombakan. Cookie SSR memakai `getAll`/`setAll`.

**Tidak menggunakan `SUPABASE_SERVICE_ROLE_KEY`.** Browser hanya memiliki URL dan publishable key Supabase. Route Handler memakai client bersesi. Secret dan referensi Vault tidak masuk respons browser. Fungsi Vault yang diperlukan harus spesifik, terbatasi grant, dan memeriksa `auth.uid()` serta kepemilikan; bukan pembaca secret umum berdasarkan ID dari client.

### 2.2 Struktur target

```text
src/
  app/
    page.jsx                         # website publik; menggantikan redirect root nanti
    login/page.jsx                   # masuk/daftar Google
    onboarding/page.jsx
    terms/page.jsx
    privacy/page.jsx
    auth/callback/route.js
    auth/logout/route.js
    dashboard/
      layout.jsx                     # shell terlindungi
      page.jsx
      posts/page.jsx                 # Buat Post melalui modal
      posts/[id]/page.jsx
      posts/[id]/edit/page.jsx
      calendar/page.jsx
      accounts/page.jsx
      accounts/videos/[id]/page.jsx
      analytics/page.jsx
      ai-studio/page.jsx
      settings/page.jsx
    api/
      auth/login/route.js
      me/route.js
      onboarding/route.js
      posts/... dashboard/... calendar/... accounts/...
      analytics/... ai/... settings/...
      tiktok/import/route.js         # endpoint sementara yang sudah ada
  features/
    dashboard/ posts/ calendar/ accounts/ analytics/ ai-studio/ settings/
  components/                        # komponen bersama di luar app
  lib/
    auth/ api/ tiktok/
  utils/supabase/
  proxy.js
sql/                                 # SQL dikelola Mada
```

Tidak memakai `(workspace)`. Halaman/komponen React `.jsx`, logika dan Route Handler `.js`; helper `.mjs` yang sudah ada tidak wajib diganti karena revisi dokumen.

### 2.3 Arsitektur dan biaya

```mermaid
flowchart LR
    PUBLIC[Website publik dan login] --> AUTH[Supabase Auth dan Google]
    AUTH --> SESSION[Sesi terverifikasi]
    SESSION --> PROFILE[Profil dan onboarding]
    PROFILE --> API[Route Handlers dengan pemilik]
    UI[Dashboard pengguna] --> API
    API --> SERVICE[Validasi dan service]
    SERVICE --> DB[(PostgreSQL dan RLS pemilik)]
    SERVICE --> VAULT[Vault terbatas]
    SERVICE --> TIKTOK[TikTok OAuth dan Display API]
    SERVICE --> LLM[API AI pilihan pengguna]
    SERVICE --> PRED[Layanan tim AI]
```

Target Rp0 adalah batas operasional awal, bukan janji kuota tak terbatas. Hosting produksi belum ditetapkan; periksa kuota, dukungan Route Handler, serta ketentuan penggunaan publik/UMKM sebelum dipilih. AI memakai konfigurasi pengguna, bukan kredit bersama yang dijanjikan gratis untuk seluruh pendaftar. Tidak menambah upload file video, email undangan/reset password, atau job sinkronisasi harian. Google menangani kredensial login.

#### Pertimbangan teknologi pada pelaksanaan Capstone

Pertimbangan utama tim adalah menekan biaya awal agar aplikasi dapat diperagakan dan dicoba oleh UMKM. Next.js dipilih karena melanjutkan konsep komponen React yang dipelajari di Asah dan memungkinkan halaman serta Route Handlers dikembangkan dalam satu proyek. Supabase menyediakan penyimpanan PostgreSQL, autentikasi Google, dan kontrol akses per pemilik. Vercel dipakai untuk penerapan web serta menjalankan Workflow pengingat unggah. Paket awal Vercel dan Supabase membantu tim menyiapkan versi Capstone dengan biaya infrastruktur minimal dalam batas pemakaian masing-masing layanan.

## 3. Database target dan ERD

Memakai **enam tabel utama**, tanpa tabel workspace atau seed admin. Identitas pemilik menggunakan UUID Supabase Auth.

| Tabel | Kolom inti target | Fungsi |
| --- | --- | --- |
| `users` | `id uuid PK/FK auth.users.id`, `email text UNIQUE` | Profil akun; tanpa `role`, `auth_user_id`, `revoked_at` |
| `config` | `user_id uuid PK/FK users.id`, `name`, `description`, `preference`, `ai_base_url`, `ai_model`, `ai_key_secret_id` | Satu usaha/config AI per pengguna, menggantikan `id = 1` |
| `accounts` | `id uuid PK`, `user_id uuid FK/UNIQUE`, `open_id text UNIQUE`, `display_name`, `avatar_url`, `status`, `token_secret_id`, `expires_at`, `last_sync_at`, `sync_state jsonb` | Maksimal satu koneksi TikTok per pengguna |
| `posts` | `id uuid PK`, `user_id uuid FK`, `title`, `content`, `duration_seconds`, `caption`, `hashtags text[]`, `scheduled_at`, `status`, `video_url`, `prediction jsonb`, `created_at`, `updated_at` | Konten, jadwal, tautan dan prediksi pemilik |
| `ai_conversations` | `id uuid PK`, `user_id uuid FK`, `title text`, `created_at`, `updated_at` | Sesi chat pribadi, judul, dan urutan aktivitas |
| `ai_messages` | `id uuid PK`, `conversation_id uuid FK`, `user_id uuid FK`, `role`, `content`, `created_at`, `request_key`, `response_state jsonb`, `post_proposal jsonb` | Chat pribadi dan proses tindakan AI |

`ai_messages.role` tetap `user`/`assistant` sebagai jenis pesan, bukan role izin aplikasi.

```mermaid
erDiagram
    AUTH_USERS ||--o| USERS : has_profile
    USERS ||--o| CONFIG : owns_business
    USERS ||--o| ACCOUNTS : connects
    USERS ||--o{ POSTS : owns
    USERS ||--o{ AI_CONVERSATIONS : owns
    AI_CONVERSATIONS ||--o{ AI_MESSAGES : contains
    USERS ||--o{ AI_MESSAGES : owns
    AUTH_USERS {
        uuid id PK
    }
    USERS {
        uuid id PK,FK
        text email UK
    }
    CONFIG {
        uuid user_id PK,FK
        text name
        text description
        text preference
        text ai_base_url
        text ai_model
        uuid ai_key_secret_id
    }
    ACCOUNTS {
        uuid id PK
        uuid user_id FK,UK
        text open_id UK
        text display_name
        text avatar_url
        text status
        uuid token_secret_id
        timestamptz expires_at
        timestamptz last_sync_at
        jsonb sync_state
    }
    POSTS {
        uuid id PK
        uuid user_id FK
        text title
        text content "Konsep dan script"
        integer duration_seconds
        text caption
        text_array hashtags
        timestamptz scheduled_at
        text status
        text video_url
        jsonb prediction
        timestamptz created_at
        timestamptz updated_at
    }
    AI_CONVERSATIONS {
        uuid id PK
        uuid user_id FK
        text title
        timestamptz created_at
        timestamptz updated_at
    }
    AI_MESSAGES {
        uuid id PK
        uuid user_id FK
        uuid conversation_id FK
        text role
        text content
        timestamptz created_at
        uuid request_key
        jsonb response_state
        jsonb post_proposal
    }
```

Nol atau satu profil/config mengakomodasi pengguna yang belum menyelesaikan login/onboarding. Setelah onboarding sukses, config tepat satu.

### 3.1 Constraint dan indeks

- `users.id` sama dengan UUID Auth, bukan UUID whitelist. Email trim/lowercase dari identitas terverifikasi; email bukan dasar otorisasi.
- `config.user_id` PK memastikan satu usaha; nama wajib tidak kosong. Description/preference default string kosong, konfigurasi AI opsional.
- `accounts.user_id` unik menggantikan singleton global. `open_id` unik mencegah identitas TikTok dipakai beberapa pemilik; konflik tidak membocorkan pemilik lain. Reconnect memakai baris yang sama. Pergantian identitas TikTok di luar versi pertama agar histori tidak bercampur.
- Posts memiliki indeks `(user_id, status, scheduled_at)` dan `(user_id, updated_at, id)`. ID video yang diekstrak dari URL unik **per pengguna**, bukan global. ID pemilik wajib dan tidak dapat dipindahkan melalui PATCH.
- `content` menyimpan konsep/script; tidak menambah `version` atau `call_to_action`. `prediction` menyimpan hasil, waktu dan referensi input; respons lama tidak menimpa permintaan baru, perubahan input menandai hasil lama.
- Sesi memiliki judul wajib setelah trim, maksimal 160 karakter. Indeks `(user_id, updated_at DESC, id DESC)` mengurutkan sesi berdasarkan aktivitas terbaru. FK gabungan pesan `(conversation_id, user_id)` ke sesi `(id, user_id)` mencegah pesan menunjuk sesi pemilik lain. Pemilik dan ID sesi tidak dapat diubah oleh browser; RLS SELECT/INSERT/UPDATE hanya untuk pemilik sendiri.
- Chat memakai unique `request_key` untuk idempotensi dan indeks `(user_id, conversation_id, created_at, id)`. Kedua role pesan dalam percakapan harus milik pengguna sama. Konfirmasi post_proposal memeriksa pemilik dan menyimpan Post/tindakan secara atomik.
- sync_state hanya status/cursor/waktu/kode error aman, bukan statistik atau secret.

### 3.2 RLS dan akses server

Semua tabel memakai RLS untuk `authenticated`: `users.id = (select auth.uid())`; tabel lain `user_id = (select auth.uid())`. SELECT/DELETE memakai USING, INSERT memakai WITH CHECK, UPDATE memakai **USING dan WITH CHECK** serta SELECT policy yang diperlukan. Grant dibatasi operasi fitur. Tidak ada akses `anon` ke data aplikasi atau admin aplikasi yang melewati policy.

Server memverifikasi sesi, menentukan pemilik, dan menambahkan filter pemilik eksplisit di service. RLS tetap menjaga akses database langsung. ID objek, body/query pemilik, atau metadata yang dapat diedit pengguna bukan bukti kewenangan. Objek bukan milik sendiri mengembalikan 404. Identitas pemilik tidak boleh diubah lewat request.

Tidak mengekspos kolom secret/reference Vault melalui SELECT browser. Operasi koneksi/secret harus terbatasi berdasarkan pemilik; client tidak bebas menulis open_id, pemilik, atau reference token. Penghapusan akun belum menjadi fitur otomatis; berikan grant hanya sesuai kebutuhan.

Sumber: [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Supabase Vault](https://supabase.com/docs/guides/database/vault).

#### Cakupan skema setelah integrasi

ERD di atas menjelaskan enam tabel publik pada rancangan awal. Skema pada [bootstrap NobNob](sql/nobnob_bootstrap.sql) juga mencakup lima tabel privat. Tabel `nobnob_tiktok.oauth_requests` mencatat permintaan OAuth dan pemulihan koneksi. Pengingat memakai `nobnob_reminders.preferences`, `devices`, `jobs`, dan `deliveries` untuk preferensi, langganan perangkat, versi penjadwalan Post, serta upaya pengiriman. Totalnya 11 tabel aplikasi, sebagaimana dicatat pada §3.2.4 PLK. `auth.users` menjadi referensi identitas dari Supabase Auth.

## 4. Auth publik dan onboarding

1. `/` menjadi website publik yang menjelaskan produk/cara kerja, menyediakan masuk/daftar dan tautan legal langsung. Bukan sekadar mengganti teks pengajuan.
2. `/login` memiliki satu alur Google untuk pengguna baru/lama, tanpa form password atau persetujuan admin.
3. `POST /api/auth/login` memulai OAuth Supabase dengan origin/callback valid. `GET /auth/callback` menukar PKCE dan memverifikasi sesi Google.
4. Callback memastikan baris users untuk UUID sesi tersedia melalui insert/upsert bersesi yang idempoten dan RLS sendiri. Email berasal dari identitas terverifikasi, bukan body. Pengguna Auth lama tanpa profil aplikasi juga melalui langkah ini.
5. Config belum ada → `/onboarding`; config sudah ada → `/dashboard`. Kegagalan profil dapat dicoba lagi, bukan menghapus akun Auth sebagai fallback.
6. Onboarding meminta nama wajib setelah trim (maksimal 160 karakter) serta deskripsi dan preferensi konten opsional (masing-masing maksimal 5000 karakter). `POST /api/onboarding` membuat config satu kali. Request berulang/paralel tidak membuat usaha kedua atau menimpa config; kembalikan baris yang ada. Edit selanjutnya lewat Settings.
7. Logout mengakhiri sesi dan membersihkan cache UI pemilik.

```mermaid
flowchart TD
    START[Website publik] --> LOGIN[Masuk atau daftar Google]
    LOGIN --> CALLBACK[Callback dan verifikasi sesi]
    CALLBACK --> PROFILE[Pastikan profil sendiri tersedia]
    PROFILE --> CHECK{Config sudah ada?}
    CHECK -->|Tidak| FORM[Onboarding nama dan deskripsi]
    FORM --> SAVE[Simpan config pemilik]
    SAVE --> DASH[Dashboard pribadi]
    CHECK -->|Ya| DASH
```

### 4.1 Guard dan transisi auth lama

Proxy memperbarui cookie dan redirect awal; layout/root bukan satu-satunya pengaman. Semua endpoint/service dan RLS memeriksa akses. `/`, `/login`, `/terms`, `/privacy` publik; onboarding memerlukan sesi tetapi belum config. Dashboard tanpa sesi → login, belum config → onboarding.

API fitur tanpa sesi → 401. Pengguna belum onboarding → 409 `ONBOARDING_REQUIRED`. `/api/me`, onboarding dan logout boleh diakses setelah login tanpa config. Guard mengembalikan client bersesi dan user.id terverifikasi, tanpa RPC whitelist.

**Before User Created Hook whitelist harus dinonaktifkan di dashboard Supabase saat implementasi.** Perubahan callback saja tidak cukup. `claim_whitelist_membership`, helper admin/keanggotaan, seed admin dan endpoint whitelist tidak termasuk target; pembersihan dependensinya dilakukan Mada nanti.

### 4.2 Koneksi TikTok terpisah

Login Google menentukan pengguna NobNob. Accounts memulai OAuth TikTok terpisah. State mengikat sesi/pemilik/proses, diperiksa dan hanya sekali pakai; PKCE sesuai produk. Token tidak masuk URL/log/browser. Callback, refresh, disconnect dan pagination hanya memakai koneksi pemilik sesi. Disconnect tidak menghapus Post, tetapi token/koneksi tidak dipakai sampai otorisasi ulang. ID koneksi/open_id dari client tidak dapat dipakai mengambil alih akun.

## 5. Kontrak API dan aturan fitur

### 5.1 Format bersama

Berhasil: `{ data, meta }`. Gagal: `{ error: { code, message, fields? }, requestId }`. Daftar memakai pagination. Gunakan 401 tanpa sesi, 403 operasi dilarang, 404 objek tidak ada/bukan milik sendiri, 409 konflik/onboarding belum selesai, 422 validasi, serta 429/503 sesuai gangguan penyedia. ID dan integer besar yang berisiko kehilangan presisi JavaScript dikirim sebagai string. Respons data pengguna `private, no-store`; tidak memuat stack trace/token/secret mentah.

`GET /api/me`: `{ data: { user: { id, email }, onboardingCompleted }, meta: {} }`. `POST /api/onboarding`: `{ name, description?, preference? }`. Server tidak menerima user_id untuk menentukan pemilik. Query key TanStack Query menyertakan user.id; cache dibersihkan saat logout/pergantian sesi dan tidak menginvalidasi data pengguna lain.

### 5.2 Endpoint utama target

| Method dan path | PIC | Tindakan |
| --- | --- | --- |
| POST /api/auth/login | Mada | Login/daftar Google melalui Supabase |
| GET /auth/callback | Mada | Tukar PKCE, pastikan profil sendiri, redirect sesuai onboarding |
| POST /auth/logout | Mada | Logout dan pembersihan sesi/cache |
| GET /api/me | Mada | Identitas sendiri dan status onboarding |
| POST /api/onboarding | Mada | Buat satu config usaha secara idempoten |
| GET/PATCH /api/settings/business | Novan | Nama, deskripsi, preference usaha sendiri |
| GET/PUT /api/settings/ai | Novan | Pengaturan sendiri; key tersamarkan, respons `has_api_key` |
| POST /api/settings/ai/test | Novan | Tes koneksi server dengan konfigurasi pemilik |
| GET /api/accounts/tiktok | Novan | Koneksi sendiri dan metadata aman |
| GET /api/accounts/tiktok/connect | Novan | Mulai OAuth untuk pemilik sesi |
| GET /api/accounts/tiktok/callback | Novan | Periksa state, ikat koneksi dan simpan token aman |
| POST /api/accounts/tiktok/disconnect | Novan | Putus koneksi sendiri |
| GET /api/accounts/tiktok/videos | Novan | Daftar akun sendiri dengan cursor, `linked_post_id` dan `selection_token` untuk video yang dapat dipilih |
| GET /api/accounts/tiktok/videos/[id] | Novan | Detail dan hubungan Post sendiri |
| POST /api/accounts/tiktok/sync | Novan | Mulai/lanjut pengambilan data pemilik |
| GET /api/accounts/tiktok/sync | Novan | Status/progres proses pemilik |
| GET/POST /api/posts | Mada | Daftar/cari/filter dan buat Post sendiri |
| GET/PATCH/DELETE /api/posts/[id] | Mada | Detail/edit/hapus Post sendiri |
| POST /api/posts/[id]/link-video | Mada + resolver Novan | Konfirmasi unggah dengan `{ selection_token, updated_at }` pada Post Terjadwal sendiri |
| POST /api/posts/import-tiktok | Mada + resolver Novan | Buat Post Sudah Upload dengan `{ selection_token, title, content }` dari modal Accounts |
| POST /api/predictions | Mada | Prediksi calon Post dengan histori koneksi sendiri |
| GET /api/posts/[id]/predictions/latest | Mada | Hasil tersimpan dan freshness sendiri |
| GET /api/calendar | Cleo | Jadwal Posts sendiri pada rentang WIB |
| GET /api/analytics | Cleo | Statistik konten tertaut sendiri dari TikTok Display API |
| GET /api/dashboard | Mada | Ringkasan Posts/statistik/error sendiri |
| GET/POST /api/ai/conversations | Mada | Daftar sesi pribadi dengan pagination dan buat sesi saat pesan pertama dikirim |
| PATCH /api/ai/conversations/[id] | Mada | Ganti judul sesi sendiri; body hanya `{ title }` |
| GET /api/ai/conversations/[id]/messages | Mada | Riwayat percakapan sendiri |
| POST /api/ai/conversations/[id]/messages | Mada | Simpan pesan pengguna; respons LLM belum diaktifkan pada tahap penyimpanan |
| POST /api/ai/messages/[id]/retry | Mada | Lanjutkan retry sesuai batas server |
| POST /api/ai/messages/[id]/cancel | Mada | Batalkan kelanjutan proses sendiri |
| POST /api/ai/messages/[id]/confirm | Mada | Setujui usulan dan simpan Post sendiri, idempoten |

Tidak ada endpoint Settings whitelist atau role. Tidak perlu workspaceId pada path karena satu pengguna satu usaha. Semua ID objek tetap diperiksa kepemilikannya.

**Endpoint sementara yang sudah ada:** `POST /api/tiktok/import` menerima `{ username, urls }`, maksimal 3 URL penuh video/foto, body 8 KB, timeout 10 detik per postingan dan maxDuration 60 detik. Mengambil detail publik tanpa menyimpan statistik atau menemukan daftar akun; tidak membuktikan kepemilikan. Guard sudah memakai sesi pengguna dan mensyaratkan onboarding selesai. Tautan pendek belum didukung dan akses dari Vercel belum dibuktikan. Endpoint ini bukan resolver resmi untuk verifikasi akun.

### 5.3 Posts, Calendar dan penautan

- Daftar Posts: cari judul, filter Semua/Draft/Terjadwal/Sudah Upload, pagination 20 item, urutan pembaruan terbaru, selalu dibatasi pemilik.
- Modal Buat Post: judul, konsep/script, durasi `HH:MM:SS`, caption, hashtag, tanggal/jam. Judul wajib setelah trim dan maksimal 160 karakter. Durasi opsional, tetapi bila diisi valid dan lebih dari nol; simpan detik. Hashtag array tanpa duplikasi.
- Input waktu selalu WIB, simpan UTC. Draft memiliki jadwal/URL null. Terjadwal wajib jadwal dan URL null. Jadwal lampau boleh dengan peringatan/penanda terlewat. Batalkan Jadwal kembali Draft dan mengosongkan jadwal.
- Tandai Sudah Upload membuka daftar video publik belum tertaut dari akun TikTok pengguna. Server memeriksa bukti pilihan dan menyimpan URL, status uploaded serta tanggal unggah aktual dalam satu update. Pengguna AI Studio diarahkan ke tindakan ini untuk menautkan video.
- Duplikasi ID video pada Post lain milik pengguna yang sama → 409. Edit isi uploaded mempertahankan status dan tanggal unggah. PATCH memakai updated_at untuk konflik perubahan tanpa kolom version.
- Hapus memerlukan konfirmasi. Menutup form yang berubah meminta konfirmasi; gagal simpan mempertahankan isian dan tombol dinonaktifkan selama request.
- Accounts menampilkan daftar/detail tertaut dan belum tertaut dari koneksi sendiri. Modal impor meminta judul dan konsep/script; server mengambil caption/hashtag, durasi bila tersedia, URL, dan tanggal unggah dari video terverifikasi. scheduled_at memakai tanggal unggah aktual, status uploaded. Tanggal tidak tersedia → error dan pertahankan isian.
- Calendar mengubah jadwal lewat API Posts yang sama. Mutasi menginvalidasi Posts/Calendar/Dashboard; penautan/hapus juga Accounts/Analytics dalam cache pemilik.

Dukungan foto pada scraper sementara tidak otomatis berarti seluruh alur Posts atau API resmi mendukung foto. Validasi kontrak/UI sebelum memperluasnya; jangan menjanjikan semua foto sudah didukung.

#### Alur penggunaan Posts pada laporan PLK

| Use case | Kebutuhan | Prasyarat dan alur utama | Alternatif dan hasil akhir |
| --- | --- | --- | --- |
| UC-P01 · Kelola Draf | P-01, P-02 | Pengelola sudah masuk dan mengisi profil usaha. Pilih **Buat Post**, isi judul dan materi yang tersedia, lalu simpan sebagai Draft. Untuk melanjutkan, cari judul atau filter status, buka detail, dan simpan suntingan. | Perbaiki judul yang ditolak atau ganti kata kunci dan filter jika daftar kosong. Jika detail sudah berubah, muat ulang sebelum menyunting. Draft tetap dapat dibuka kembali dengan jadwal aktif dan tautan video kosong. |
| UC-P02 · Kelola Jadwal Unggah | P-03 | Dari Draft atau Post Terjadwal, tetapkan tanggal dan jam WIB. Calendar menampilkan agenda sesuai data Post. Saat jadwal digeser, pengingat aktif mengikuti versi jadwal baru. | Server menolak jadwal yang belum diisi atau tidak valid. Pembatalan mengembalikan Post ke Draft, mengosongkan jadwal, dan mempertahankan materi. |
| UC-P03 · Tandai Sudah Upload | P-04, P-05 | Buka Post Terjadwal setelah video diunggah secara manual ke akun TikTok terhubung. Dari **Tandai Sudah Upload**, tunggu daftar video, pilih satu video publik yang belum tertaut, lalu konfirmasi. Server memeriksa pemilik, status, versi Post, dan bukti pemilihan sebelum menyimpan status, URL kanonis, dan waktu publikasi aktual dalam satu perubahan. | Gunakan **Muat lainnya** jika masih ada halaman berikut. Muat ulang daftar jika pilihan kedaluwarsa, pilih video lain jika sudah tertaut, atau buka Accounts jika koneksi perlu otorisasi ulang. Saat konfirmasi ditolak, penautan tidak disimpan. |

Waktu rencana unggah menjadi acuan Calendar dan Dashboard selama Post Terjadwal. Setelah penautan, Post menggunakan waktu publikasi aktual. Analytics memasukkan video tertaut sesuai tanggal publikasi pada periode yang dipilih. Perubahan judul atau materi pada Post Sudah Upload mempertahankan status dan tautan video.

#### Pengingat unggah

Pengelola mengaktifkan pengingat melalui **Settings → Notifikasi** dan memberi izin browser. Workflow menjadwalkan pengingat untuk semua Post Terjadwal pada 10 menit sebelum waktu unggah dan saat jadwal tiba. Bila Post dijadwalkan kurang dari 10 menit sebelum unggah, pengingat awal dipicu setelah penyimpanan. Perubahan jadwal menghasilkan versi baru. Pembatalan atau penautan video membuat jadwal lama tidak berlaku lagi. Sebelum mengirim, sistem memeriksa versi jadwal, status Post, dan langganan perangkat yang aktif. Tautan notifikasi membuka detail Post. [Rincian pengingat unggah](docs/features/upload-reminders.md)

### 5.4 TikTok, sinkronisasi dan Analytics

Target memakai Login Kit/Display API dari akun yang memberikan izin. Scope minimum awal `user.info.basic` dan `video.list`, dengan validasi sandbox. Produksi menunggu persetujuan; sandbox bukan jaminan akses produksi permanen.

Saat aplikasi/fitur membutuhkan data atau pengguna menekan Sinkronkan Sekarang, server mengambil data terbaru yang tersedia dari provider. Daftar diproses per halaman sampai selesai/gagal; tampilkan progres dan cakupan. Batas per halaman bukan batas total video. Jangan menjanjikan angka realtime serentak atau akses ke postingan privat/terhapus.

Keputusan penyimpanan tetap: **daftar, detail dan statistik TikTok tidak dipersist ke database atau browser storage**. Database menyimpan koneksi/status, URL Post dan hasil prediksi. Data provider berada di memori/cache sesi pemilik. Dashboard dan Analytics berbagi hasil agar perpindahan menu tidak mengambil seluruh daftar berulang. Reload meminta data lagi.

Jika gagal/parsial, tampilkan error, data yang tersedia, waktu pengambilan dan cakupan. Nilai belum tersedia bukan nol. Hasil lama hanya dipakai jika masih ada di sesi pemilik sama dan diberi waktu pembaruan; parsial tidak dianggap histori lengkap.

Analytics menghitung **video tertaut ke Posts sendiri**. Filter 7/30 hari/rentang khusus berdasarkan tanggal unggah. Grafik membandingkan total terkini, bukan mengarang pertumbuhan harian masa lalu. Accounts tetap tempat daftar menyeluruh yang tersedia dan penautan.

Validasi field API resmi, termasuk dukungan foto, saves, kelengkapan caption dan histori. Jangan menyamakan semua field scraper dengan Display API.

Sumber: [Display API](https://developers.tiktok.com/docs/en/display-api-overview), [List Videos](https://developers.tiktok.com/docs/en/tiktok-api-v2-video-list/), [Video Object](https://developers.tiktok.com/docs/en/tiktok-api-v2-video-object).

#### Pemulihan koneksi TikTok

Perilaku hasil pengembangan mempertahankan paling banyak satu koneksi aktif per akun NobNob dan keunikan identitas TikTok antar akun. Saat akun TikTok yang masih tertaut ingin dipulihkan di akun NobNob lain, pengelola melakukan otorisasi TikTok baru, lalu menyetujui pemindahan. Jika akun tujuan memiliki koneksi aktif, satu dialog menjelaskan koneksi yang akan dilepas dan koneksi yang akan dipulihkan. Perubahan koneksi hanya diterapkan setelah pengelola mengonfirmasi. Rute `GET/POST /api/accounts/tiktok/recovery` menyediakan rincian permintaan dan menerima keputusan pengguna. [Kontrak Accounts dan histori TikTok](docs/features/accounts-tiktok-history.md)

### 5.5 AI Studio dan prediksi

AI Studio mendukung beberapa sesi per pengguna melalui tabel `ai_conversations`. Tombol **Chat Baru** membuka percakapan kosong di UI tanpa langsung menyimpan baris. Saat pesan pertama dikirim, server membuat sesi milik pengguna dan menyimpan pesan pertama secara atomik; UUID sesi dipertahankan saat retry agar tidak membuat sesi ganda. POST /api/ai/conversations menerima `{ id, message_id, content }` (UUID sesi dibuat sekali oleh client untuk retry, pemilik tetap dari sesi auth); pembuatan ulang ID yang sama oleh pemilik yang sama mengembalikan sesi yang ada tanpa menggandakan pesan. ID milik pengguna lain menghasilkan 404.

Judul awal diambil dari pesan pertama pengguna, trim dan potong maksimal 160 karakter. Pengguna dapat mengganti judul melalui PATCH; kosong/lebih panjang ditolak. AI tidak otomatis mengganti judul pada tahap ini. Daftar sesi menampilkan judul dan waktu aktivitas, diurutkan `updated_at DESC, id DESC`. Membuka sesi memuat pesan milik pengguna yang sama, diurutkan `created_at, id`. Konteks pesan dibatasi sesi yang dipilih; profil usaha tetap bisa menjadi konteks bersama.

Trigger memperbarui `updated_at` sesi ketika pesan baru disimpan atau judul diubah, tanpa mengubah `created_at`. Grant UPDATE kolom updated_at diperlukan trigger SECURITY INVOKER; nilai waktu dari client ditimpa database. Menghapus sesi/pesan belum termasuk fitur ini; FK memakai ON DELETE RESTRICT. Operasi atomik sesi + pesan pertama memakai fungsi `public.save_ai_user_message` SECURITY INVOKER. Penulisan assistant tetap belum dibuka; tahap ini tanpa service_role.

Migrasi tambahan: `sql/20261122000100_nobnob_ai_conversations.sql`, dijalankan setelah migrasi akses publik. Pesan lama dipertahankan: satu sesi per conversation_id, judul dari pesan user pertama (fallback pesan pertama atau “Percakapan baru”), created_at dari pesan terlama dan updated_at dari pesan terbaru. Migrasi menolak ID percakapan lama yang digunakan beberapa pemilik agar tidak mencampur data.

**Implementasi penyimpanan percakapan (22 November 2026):** migrasi tambahan `sql/20261122000200_nobnob_ai_message_storage.sql` dijalankan oleh Mada setelah migrasi sesi. Tidak menambah tabel. Fungsi save_ai_user_message memakai identitas auth.uid(), RLS, dan penguncian sesi; grant pesan ditambah hanya untuk INSERT kolom id. Role user, isi pesan, dan ID diperiksa; assistant/state internal tetap tertutup.

API membuat sesi + pesan pertama dengan body `{ id, message_id, content }`; pesan berikutnya memakai `{ id, content }`. UUID dibuat sekali untuk satu tindakan dan dipakai kembali saat retry. Isi wajib setelah trim, maksimal 10.000 karakter, baris baru dipertahankan. Body strict menolak user_id, role, dan field internal. Respons data berisi conversation dan message, meta.replayed menandai pengulangan; status 201 baru atau 200 replay. ID sama dengan isi/sesi berbeda menghasilkan 409. Replay create hanya menerima pesan pertama yang sama. Kegagalan pesan pertama membatalkan pembuatan sesi.

GET sesi menerima q dan page: 20 sesi, urutan updated_at DESC/id DESC, meta.page dan meta.hasMore. GET pesan mengembalikan data.conversation/messages: 50 terbaru dalam urutan baca lama ke baru; meta.nextCursor berisi before_at/before_id untuk memuat pesan sebelumnya. Cursor mempertahankan presisi timestamp dan diperiksa sebelum digunakan. Semua pembacaan serta mutasi dibatasi pemilik; objek asing/tidak ada 404, tanpa sesi 401, sebelum onboarding 409 ONBOARDING_REQUIRED.

AI Studio tanpa parameter membuka Chat Baru. Pemilihan sesi memakai `?conversation=UUID`, bertahan saat reload; Chat Baru menghapus parameter. Pencarian server memakai debounce 300 ms dan tombol Muat lainnya. Ketikan per sesi disimpan di state halaman, bukan database/browser storage, dan hilang ketika reload/meninggalkan halaman. Saat menyimpan, pengiriman dan perpindahan sesi dinonaktifkan; gagal mempertahankan input dan ID retry. Tidak ada retry mutasi otomatis. Cache/query key menyertakan UUID pengguna dan mengikuti pembatalan/pembersihan provider saat logout atau pergantian identitas. Memuat pesan lama menjaga posisi baca; membuka sesi dan pesan baru menggulir ke pesan terbaru. Judul diganti melalui modal dengan validasi trim/160 karakter.

UI menampilkan status AI belum terhubung, tanpa jawaban assistant buatan atau indikator AI sedang berpikir. Penghapusan sesi, edit/hapus pesan, LLM, prediksi, dan simpan ide ke Post tetap di luar tahap ini. Settings dan provider AI tidak dibutuhkan untuk penyimpanan. Privacy/Terms Indonesia dan Inggris diselaraskan dengan riwayat yang tersimpan. Uji lokal memakai PGlite dan adapter Auth/PostgREST; variabel NOBNOB_TEST_BUILD_DIR memisahkan output Next pengujian dari server pengembangan, bukan bypass produksi. SQL belum diterapkan oleh Codex.

AI Studio tetap chat biasa. Onboarding wajib menyimpan nama usaha, dengan deskripsi dan satu kolom preferensi konten opsional. Settings mengedit profil yang sama. Penggunaan AI Studio memerlukan endpoint HTTPS publik, model, dan API key pemilik. Vault menerima ciphertext yang dienkripsi backend dan browser membaca has_api_key. Pengguna merevisi ide dan menyatakan setuju; tindakan simpan hanya setelah persetujuan lewat service Posts dengan hasil idempoten. Konteks berisi profil/preference usaha sendiri dan riwayat konten berkinerja tinggi dari koneksi sendiri bila tersedia. Prompt, tool, dan model tidak menerima data usaha pengguna lain.

Endpoint/model/key OpenAI-compatible berasal dari Settings pemilik. Server memvalidasi tujuan agar tidak menjadi akses jaringan internal/metadata hosting, menjaga secret, dan membatasi request sesuai kuota. AI tidak boleh memilih atau mengganti identitas pemilik melalui argumen tool.

Prediksi di modal Buat Post dan AI Studio memakai fungsi backend yang sama. NobNob memilih 10 video terakhir yang memenuhi syarat dari histori akun TikTok terhubung dan meminta skor model dengan rasio interaksi dari satu snapshot histori. Median, jumlah video, rasio, dan versi model tersimpan di memori server hingga lima menit per pengguna dan koneksi TikTok. Perubahan pembanding, rasio, versi model, atau hilangnya cache memicu penghitungan ulang. Skor draft memakai rasio yang sama. Berpotensi Stabil mencakup 90% sampai 110% dari median, Berpotensi Naik di atas 110%, dan Berpotensi Turun di bawah 90%. UI menampilkan label dan jumlah video pembanding. Hasil yang cocok dengan input disimpan di posts.prediction. Perubahan input menandai hasil lama.

**Kontrak historis belum final:** tim AI perlu menyatakan apakah membutuhkan semua postingan lama dengan statistik terkini, rentang tertentu, atau snapshot pada beberapa umur video. Histori model dapat mencakup seluruh video publik tersedia dari koneksi sendiri, bukan hanya subset tertaut untuk Analytics. Jangan mengirim parsial sebagai lengkap atau menganggap angka terkini menyediakan views harian masa lalu. Kebutuhan snapshot memerlukan keputusan penyimpanan baru sebelum implementasi, bukan diam-diam menambah tabel.

Proses AI: satu permintaan awal dan maksimal 20 retry. Server mencatat jumlah, lease dan next_retry_at pada pesan assistant yang sama. Satu request menjalankan satu percobaan; browser menjadwalkan kelanjutan. Key salah/model tidak tersedia/kuota habis tidak diulang langsung; error yang layak mengikuti Retry-After/backoff. Batalkan menghentikan kelanjutan; tindakan simpan yang applied tetap tersimpan. Dashboard menampilkan error pemilik dari response_state/sync_state.

#### Prediksi sebelum publikasi

Panel Posts dan AI Studio memakai penilaian relatif sebelum publikasi. Input prediksi satu draf memakai durasi 10–180 detik, jadwal mendatang dalam WIB, caption yang boleh kosong, dan maksimal 15 hashtag unik dari caption serta kolom Hashtag. Skor draf dibandingkan dengan median skor 10 video terbaru yang memenuhi syarat pada akun yang sama. Hasilnya **Berpotensi Turun** di bawah 90% median, **Berpotensi Stabil** pada 90–110% inklusif, dan **Berpotensi Naik** di atas 110%.

Saat skor pembanding belum tersedia, panel menampilkan jumlah video yang selesai dinilai. Panel juga membedakan daftar kosong, histori kurang dari syarat, pemuatan histori yang belum lengkap, dan kegagalan layanan. Pengguna perlu menghitung ulang jika masukan prediksi berubah. Perbandingan antaride di AI Studio memakai tool tersendiri ketika diminta pengguna. Jika AI Studio menyiapkan usulan konten, pengguna meninjau dan menyetujui **Simpan ke Posts** sebelum catatan dibuat. [Rincian AI Studio](docs/features/ai-studio-agents.md)

## 6. Setup skema baru dan data lama

**Project Supabase baru:** jalankan satu file `sql/nobnob_bootstrap.sql` untuk langsung membuat skema final enam tabel beserta RLS, grant, indeks, trigger, dan fungsi chat. Tidak perlu menjalankan SQL awal atau migrasi historis sesudahnya. Bootstrap menolak tabel NobNob yang sudah ada dan tidak menyalin akun Auth/data dari project lama; Google provider, URL redirect, environment, dan konfigurasi layanan tetap disiapkan pada project baru. Project yang sudah berjalan memakai migrasi tambahan yang sesuai, bukan bootstrap.

Kondisi yang disampaikan Mada: akun Supabase Auth sudah terisi dan satu Post percobaan. Disepakati **data aplikasi dapat dimulai kosong**, bukan migrasi mempertahankan histori lama.

1. Mada memeriksa lingkungan dan data sebelum pelaksanaan. Pertahankan auth.users, identitas Google dan konfigurasi OAuth; tidak mereset proyek atau menghapus akun Auth.
2. Post percobaan boleh dibuang saat setup baru. Pengosongan hanya objek aplikasi yang disepakati, bukan menghapus seluruh schema public atau objek layanan lain secara serampangan.
3. Nonaktifkan hook whitelist di dashboard sebelum menguji pendaftar baru. Bersihkan policy/fungsi/grant lama sesuai dependensi; menghapus pemanggil callback saja tidak cukup.
4. Siapkan SQL bootstrap baru untuk enam tabel target, RLS, indeks, grant dan fungsi rahasia terbatasi bila diperlukan. Tidak ada seed admin/config global. Akun Auth lama mendapat profil idempoten saat login berikutnya lalu onboarding.
5. Uji dua identitas sebelum penerapan bersama. Mada mencatat versi SQL, urutan konfigurasi dan prosedur pemulihan hasil setup.

`sql/20261110000100_nobnob_initial_schema.sql` dan `sql/posts_member_mutations.sql` tetap skema lama. **Jangan menjalankannya sebagai skema target publik.** Migrasi baru tersedia di [20261120000100_nobnob_public_access_migration.sql](sql/20261120000100_nobnob_public_access_migration.sql); petunjuk ada di [sql/README.md](sql/README.md). File ini mengubah tabel legacy setelah mengosongkan data aplikasi yang disepakati, bukan bootstrap database kosong. Preflight menolak lebih dari satu Post, koneksi TikTok/chat yang sudah ada, atau reference secret AI pada config. Migration lama tidak ditimpa. SQL diuji di PostgreSQL lokal; Mada mengonfirmasi migrasi dan penonaktifan hook sudah dilakukan. Kode auth publik/onboarding kini tersedia; verifikasi Google nyata tetap dilakukan pada konfigurasi pengguna. Asisten tidak menjalankan SQL atau mengubah Supabase.

## 7. Dua sprint dan keluaran tugas

Tetap dua sprint. ID lama dipertahankan untuk penelusuran board; tugas whitelist diganti kebutuhan publik. Daftar ini adalah target hasil revisi, **bukan klaim tugas lama otomatis selesai atau seluruh pekerjaan dimulai ulang**. Sesuaikan status board dengan kode nyata. Deadline ditentukan tim.

### Sprint 1 — Fondasi publik dan isolasi pengguna

| ID | Pekerjaan | PIC/review | Keluaran yang dikumpulkan dan kriteria selesai |
| --- | --- | --- | --- |
| S1-01 | Pertahankan setup repo Next.js JavaScript dan panduan clone/env | Mada; semua review | README/env example yang dapat diikuti anggota, tanpa membuat repo baru |
| S1-02 | Token tema, shell/sidebar responsif dan kontrol bersama sesuai mockup | Mada; Cleo review | Komponen dipakai pada halaman nyata desktop/HP; tidak menambah halaman demo |
| S1-03 | Supabase dan SQL skema publik kosong: enam tabel, indeks, grant, RLS | Mada; Novan/Cleo review | SQL baru dan catatan setup; uji dua pemilik; tanpa singleton global/seed admin; Auth lama tetap ada |
| S1-04 | Login Google publik, callback idempoten, logout dan refresh sesi | Mada; Novan review | Pendaftar baru tanpa whitelist masuk; pengguna Auth lama mendapat profil; hook/RPC lama bukan syarat |
| S1-05 | Onboarding nama/deskripsi/preference, GET /api/me, POST /api/onboarding | Mada; Novan mendukung | Config satu kali, request ulang aman, pemilik dari sesi; Settings memakai config sama |
| S1-06 | Guard pemilik dan service/cache dasar | Mada | Guard halaman/API, query key per pengguna, ID pemilik palsu ditolak, logout membersihkan cache |
| S1-07 | Uji isolasi API/database, menggantikan tugas admin/whitelist | Mada; Novan/Cleo review | Bukti A tidak membaca/mengubah/menghapus data B, termasuk manipulasi pemilik dan kolom rahasia |
| S1-08 | Kontrak API/Zod, Post, WIB/durasi, percakapan dan prediksi | Mada bersama semua | Contoh request/response/error dan kebutuhan histori tim AI; status tersedia/belum final jelas |
| S1-09 | Kontrak data Calendar/Analytics per pemilik | Cleo; Novan/Mada review | Field, filter tanggal unggah, arti partial/null, fungsi ringkasan Dashboard disepakati |
| S1-10 | Pola Vault per pemilik tanpa service_role | Mada; Novan mendukung | Operasi/grant key dan token terbatasi diuji; browser hanya status key, bukan secret/reference |
| S1-11 | Validasi sandbox TikTok, scope/field dan kontrak model | Novan untuk TikTok, Mada untuk AI | Bukti data nyata sandbox dan keterbatasan izin/field; foto/saves/approval tidak diasumsikan |
| S1-12 | Website publik, legal, konfigurasi deployment dan preview | Mada; Novan mendukung | URL publik tanpa login, kontak legal lengkap sebelum review, callback sesuai domain, lint/build/auth preview lulus |

**Gerbang Sprint 1:** dua akun Google independen dapat mendaftar dan onboarding tanpa persetujuan/seed; tidak ada kebocoran data/cache; tidak perlu service_role; skema dan kontrak direview; data uji dibedakan dari produksi. Terms/Privacy dan website publik tidak otomatis memenuhi seluruh review TikTok.

### Sprint 2 — Halaman dan integrasi per pengguna

#### Mada

| ID | Pekerjaan | Keluaran yang dikumpulkan dan kriteria selesai |
| --- | --- | --- |
| S2-M01 | Sesuaikan CRUD Posts yang sudah ada ke pemilik sesi | List/detail/modal/edit/cari/filter/pagination bekerja; tanpa akses lintas akun; aturan form/status tetap |
| S2-M02 | Jadwal, status dan penautan dengan resolver akun sendiri | Calendar/Posts konsisten, konflik video per pemilik, impor Accounts atomik |
| S2-M03 | Prediksi dari modal/tool AI dengan histori sendiri | Hasil/data kurang/error jelas, hasil tersimpan cocok input, tidak memakai histori pengguna lain |
| S2-M04 | Chat/riwayat pribadi dan konfigurasi AI pemilik | Konteks usaha, kirim, retry/cancel terisolasi; key tidak bocor |
| S2-M05 | Simpan usulan Post setelah persetujuan chat | Post milik pemohon muncul pada Posts/Calendar; request ulang tidak menggandakan |
| S2-M06 | Dashboard pribadi dan error aktif | Jumlah status, jadwal terdekat/terlewat, ringkasan Cleo/error hanya milik sendiri; data belum tersedia dijelaskan |

#### Cleo

| ID | Pekerjaan | Keluaran yang dikumpulkan dan kriteria selesai |
| --- | --- | --- |
| S2-C01 | Calendar bulan/agenda dari Posts sendiri dalam WIB | Detail/perubahan jadwal memakai API Mada, tanpa jadwal pengguna lain |
| S2-C02 | Agregasi metrik terkini konten tertaut sendiri | Total views/likes/komentar/shares sesuai subset tertaut yang berhasil dibaca |
| S2-C03 | Filter 7/30 hari/rentang khusus dan sorotan konten | Filter tanggal unggah; tidak mengarang pertumbuhan harian |
| S2-C04 | Kondisi kosong, belum terhubung, partial/gagal | Cakupan dan waktu pengambilan jelas; nilai tidak tersedia bukan nol |
| S2-C05 | Fungsi ringkasan untuk Dashboard | Agregat sama untuk input/pemilik sama, cache terisolasi, tidak mengambil penuh berulang |

#### Novan

| ID | Pekerjaan | Keluaran yang dikumpulkan dan kriteria selesai |
| --- | --- | --- |
| S2-N01 | Settings nama/deskripsi/preference usaha sendiri | Baca/simpan hanya config pemilik, tanpa UI whitelist/role |
| S2-N02 | Endpoint/model/key AI per pengguna | Tes server/Vault per pemilik, key tersamarkan, validasi tujuan endpoint |
| S2-N03 | OAuth/refresh/reconnect/disconnect TikTok sendiri | State terikat pemilik, satu koneksi, konflik akun ditangani, token aman |
| S2-N04 | Daftar/detail akun sendiri dan modal tautkan | Cocokkan label tertaut/belum dengan Posts sendiri; modal judul/content memakai API impor Mada |
| S2-N05 | Sinkronisasi sesuai kebutuhan, pagination/progres | Data diteruskan ke Cleo/Mada, tidak ada proses ganda per pemilik, partial/error jelas, pengguna lain tidak terpengaruh |

### 7.1 Urutan internal dan dependensi

| Tahap | Mada | Cleo | Novan |
| --- | --- | --- | --- |
| Awal Sprint 2 | Adaptasi CRUD dan API jadwal | Calendar data terisolasi | Settings dan OAuth TikTok sendiri |
| Tengah | Link/impor, AI dan prediksi | Analytics dan agregat | Resolver, daftar/detail, token/pagination |
| Akhir | Dashboard dan tindakan AI | Konsistensi dan responsif | Error/reconnect/sinkronisasi lintas halaman |
| Integrasi | Daftar → onboarding → Posts/AI | Calendar → Posts → Analytics | Settings → Accounts → impor Post |

Auth/config/pemilik Mada wajib siap sebelum integrasi halaman. Resolver/metadata Novan dibutuhkan Posts dan statistik Cleo; agregat Cleo dipakai Dashboard Mada. Kontrak tim AI harus final sebelum S2-M03 dianggap selesai. Fixture boleh saat pengembangan, tetapi tidak disajikan sebagai integrasi nyata pada pengujian akhir/pengajuan.

## 8. Pengujian dan penerimaan

- **Daftar publik:** Google baru tanpa seed/whitelist berhasil. Callback ulang tidak menggandakan profil. Akun Auth lama tanpa profil menjalani onboarding; kegagalan callback/database tidak membuka akses.
- **Onboarding:** nama wajib trim, deskripsi opsional; permintaan paralel/ulang tetap satu config. Pengguna tidak memilih pemilik melalui body.
- **Dua pengguna:** data config/koneksi/Posts/chat A dan B benar-benar terpisah pada API dan akses database langsung. ID objek B atau pengubahan user_id ditolak. UPDATE memiliki USING/WITH CHECK. Secret B tidak dapat dibaca/dipakai A.
- **Sesi/cache:** logout dan login akun lain tidak menampilkan data/error sebelumnya. Query key, status sinkronisasi, prompt/tool/model terisolasi. Tanpa sesi ditolak.
- **Posts:** CRUD bertahan setelah reload; pagination 20, cari/filter, HH:MM:SS, hashtag unik, WIB/UTC, status, jadwal lampau, konflik update, konfirmasi hapus/form belum tersimpan bekerja.
- **TikTok:** state salah, callback ulang, izin ditolak, token kedaluwarsa/refresh gagal/disconnect dan konflik koneksi ditangani. Pagination menghimpun data yang tersedia; partial bukan complete. Bukti sandbox bukan approval produksi.
- **AI/prediksi:** input/histori/key milik sendiri; error/null/partial eksplisit, retry dibatasi, confirm idempoten, hasil lama ditandai. Histori yang tidak memenuhi kontrak tidak diam-diam dipakai.
- **UI/publikasi:** desktop/HP, loading/kosong/gagal, halaman publik/legal tanpa sesi dan alur daftar nyata diverifikasi. Lint/build, tes service/RLS dan browser relevan lulus sebelum PR.

Ini kriteria implementasi berikutnya. Verifikasi revisi dokumen terbatas pada konsistensi arsitektur, ERD, API dan tugas; tidak menyatakan migrasi atau pengujian multi-pengguna sudah berjalan.

### 8.1 Keterlacakan kebutuhan Posts dan bukti pengujian

| Kebutuhan | Use case | Skenario penerimaan |
| --- | --- | --- |
| P-01 | UC-P01 | Simpan Post dengan judul valid tanpa jadwal lalu buka kembali. Tolak judul kosong. Draft yang tersimpan tidak memiliki tautan video. |
| P-02 | UC-P01 | Cari dan filter Post, buka detail, lalu ubah materi. Jika versi data sudah berubah, permintaan lama ditolak dan pengguna dapat memuat ulang. |
| P-03 | UC-P02 | Tetapkan jadwal, pindahkan, lalu batalkan. Calendar mengikuti waktu aktif dan materi tetap tersimpan. Jika pengingat aktif, versi jadwal lama tidak dikirim setelah diganti atau dibatalkan. |
| P-04 | UC-P03 | Tautkan satu video publik yang belum tertaut. Periksa status, URL, dan waktu publikasi. Uji pilihan yang kedaluwarsa dan video yang sudah tertaut. |
| P-05 | UC-P03 dan integrasi fitur | Periksa ringkasan status pada Dashboard, agenda pada Calendar, dan metrik video tertaut pada Analytics dengan rentang tanggal yang sesuai waktu publikasi aktual. |

Laporan PLK §3.3.1 mencatat 14 pengujian otomatis Posts yang lulus pada 12 Desember 2026 dengan masukan terkontrol. Tabel di atas merumuskan cara memeriksa ketercapaian tiap kebutuhan. Untuk status kasus yang sudah dijalankan, gunakan matriks dan bukti pengujian pada laporan.

Pada demo awal 7 Desember 2026, perwakilan UMKM mengisi survei setelah menyaksikan tim memperagakan NobNob. Mitra menilai penyimpanan Draft dan informasi potensi performa bermanfaat serta mengapresiasi Calendar dan bantuan ide. Tanggapan tersebut memberi masukan awal tentang relevansi fitur. Kemampuan pengelola menyelesaikan alur secara mandiri masih perlu diperiksa melalui uji coba langsung.

## 9. Cara kerja tim

### Git dan branching

- Dilarang push langsung ke main/staging. Penggabungan lewat PR GitHub.
- Bekerja pada dev-mada, dev-cleo atau dev-novan. Sebelum ngoding, pastikan branch sendiri dan `git pull origin staging`.
- Commit/push ke branch sendiri oleh anggota. Satu PR ke staging per tugas sprint yang selesai/diuji, misalnya S1-03; tugas saling bergantung boleh digabung.
- Sebelum PR: ambil staging terbaru, uji ulang, cantumkan kode tugas/perubahan/hasil, minta minimal satu review anggota lain. Integrasi bersama di akhir sprint.

### Database dan review

- Mada mengelola skema/Auth/RLS/SQL. Anggota lain mengajukan kebutuhan; tidak mengubah struktur bersama tanpa koordinasi.
- Migration yang dipakai bersama tidak ditimpa. SQL baru/prosedur data aplikasi kosong disiapkan dan diterapkan Mada pada tahap implementasi.
- Tidak ada whitelist/role aplikasi pada target. Hapus Post mengikuti fitur Posts; penghapusan akun otomatis bukan tambahan tersirat perombakan.
- Jangan commit env, API key atau token; env example berisi placeholder. Tidak menambah service_role. Log tidak memuat cookie/token/secret atau data lintas pengguna.
- Review kontrak komponen, Zod, response dan query key oleh konsumennya. Mada mereview kepemilikan/transaksi, Cleo agregat, Novan integrasi TikTok.
- Alat AI bebas per developer; Graphify opsional untuk tim dan output lokal diabaikan Git. Asisten tidak melakukan commit/push otomatis.

## 10. Keputusan lanjutan dan penyelarasan

**Sudah final:** pendaftaran publik Google; satu pengguna satu usaha; tanpa anggota/role/whitelist; enam tabel dengan pemilik; tanpa service_role; PIC dan dua sprint tetap; data aplikasi boleh kosong sementara akun Auth dipertahankan.

Hal yang masih divalidasi sebelum implementasi fitur terkait/produksi:

1. Kontrak histori/output model, kelengkapan video dan perlakuan data kurang. Snapshot harian membutuhkan keputusan penyimpanan baru terlebih dahulu.
2. Produk/scope/field TikTok, foto/metrik, serta persetujuan produksi. Publik tidak berarti pasti lolos review.
3. Hosting/kuota gratis pengguna umum, kebijakan provider AI, serta deadline nyata tim.
4. Kontak pengelola serta Terms/Privacy sesuai auth publik dan integrasi yang benar-benar aktif. Halaman legal sudah diselaraskan dengan pendaftaran publik dan kepemilikan pribadi; placeholder kontak tetap harus diisi sebelum pengajuan.
5. SRS/mockup lama perlu revisi terpisah. Dokumen teknis ini menjadi acuan perubahan arsitektur; SRS/mockup tidak otomatis diperbarui oleh edit ini.

Sumber: [TikTok App Review Guidelines](https://developers.tiktok.com/docs/en/app-review-guidelines). Website publik berfungsi, legal aktif, serta demo integrasi sandbox tetap disiapkan. Pengajuan menjelaskan perilaku produk sebenarnya; layanan internal satu perusahaan tidak memenuhi cakupan yang disampaikan support.

### Verifikasi implementasi auth publik

Helper auth memverifikasi claims, memperbaiki profil yang belum ada secara idempoten, dan memeriksa config pemilik. Callback meneruskan sb_flow_id ke SDK Supabase bila tersedia. Pengambilan sesi render menunggu request (connection), tanpa cache identitas lintas request. Guard API tetap terpisah dari redirect halaman. Query key menggunakan user.id; pergantian sesi/logout membatalkan query, membersihkan cache, dan memberi tahu tab lain.

Pengujian memakai fixture Auth/PostgREST dan PostgreSQL lokal dengan migrasi publik. OAuth fixture tidak membuktikan konfigurasi provider Google produksi; login Google nyata perlu diverifikasi pengguna. Tidak ada perubahan SQL, konfigurasi Supabase, deployment atau commit pada implementasi auth ini.

Kontrak helper yang dipakai halaman: client membaca user, business dan queryKeys dari useWorkspace(); factory key memakai createQueryKeys(user.id), invalidasi memakai invalidatePosts(client, user.id), dan service server memakai createPostsService(supabase, user.id). Proxy memeriksa status config untuk redirect awal tanpa membuat profil; guard server tetap memverifikasi sesi/pemilik dan menangani pemulihan profil.


### Catatan implementasi Dashboard — 24 November 2026

Overview interaktif telah memakai data Posts pemilik melalui GET /api/dashboard: kartu status, aktivitas pembuatan Post 7/30 hari WIB, agenda mendatang/terlewat, enam pembaruan terbaru, refresh, dan pembuatan Post dari modal bersama. Pilihan tanggal grafik kini membuka daftar konten harian berhalaman; judul membuka pratinjau read-only; agenda dapat difilter Hari Ini, 7 Hari, atau Semua Jadwal dalam WIB. Dashboard juga membaca laporan Analytics Cleo melalui query/cache pemilik dan periode yang sama. Ringkasan performa serta tiga konten teratas muncul saat statistik tersedia. Laporan performa memakai TikTok Display API melalui koneksi pemilik untuk membaca statistik video tertaut dalam batch maksimal 20 ID. Filter memakai tanggal publikasi asli, tidak menebak dari jadwal Post. Nilai tidak tersedia tetap null, dan grafik mengelompokkan statistik saat ini menurut tanggal publikasi, bukan pertambahan harian. Rincian kontrak dan batas tahap implementasi terdapat pada [dokumen Dashboard](docs/features/dashboard.md). Tidak ada migrasi database.

### S1-10 Vault token TikTok — 24 November 2026

Migrasi 20261124000100_nobnob_tiktok_vault.sql menyiapkan penyimpanan access/refresh token per koneksi dengan role PostgreSQL khusus nobnob_tiktok_backend, tanpa service_role. Role awalnya NOLOGIN; credential TIKTOK_DATABASE_URL diaktifkan Mada dan hanya tersedia di environment backend. Fungsi privat save_tokens/read_tokens/disconnect dipanggil melalui koneksi PostgreSQL khusus, bukan RPC authenticated. UUID pemilik berasal dari guard sesi server terverifikasi; fungsi ini mempercayai identitas backend dan tidak memakai auth.uid() dari koneksi database khusus.

Browser hanya membaca metadata akun/status, bukan token atau reference Vault. Pekerjaan ini khusus TikTok; has_api_key dan secret AI belum diimplementasikan. OAuth/Route Handler Accounts belum tersedia, dan penerapan staging belum diverifikasi. Kontrak, parameter, contoh respons dan petunjuk penerapan ada di [S1-10 Vault TikTok](docs/features/s1-10-tiktok-vault.md). Bootstrap versi 22 November tetap baseline; pada project baru jalankan migrasi Vault sesudahnya.

### Accounts TikTok dan histori — 25 November 2026

Halaman Accounts dan enam endpoint koneksi/video/histori memakai OAuth Display API dengan scope user.info.basic/video.list, enkripsi AES-256-GCM sebelum Vault, role PostgreSQL terbatas, state sekali pakai terikat sesi, serta lease refresh. Migrasi tambahan 20261124000200 menggantikan grant operasi plaintext dari S1-10 tanpa mengubah Auth. Key pembuka disimpan di ENV backend; akses Supabase saja tidak menghasilkan token plaintext. Pemilik seluruh backend tetap berpotensi mengakses token.

Histori menelusuri video publik akun terotorisasi, bukan hanya Post tertaut, dan mengembalikan videos/coverage/summary. Pengambilan beranggaran waktu dapat menghasilkan partial/failed; mode prediksi histori penuh mensyaratkan complete serta data yang memenuhi syarat. Statistik tidak dipersist; cache memori pemilik/koneksi maksimal lima menit. Fitur penautan/impor Post, prediksi nyata, dan penyelesaian Settings tetap di luar tahap ini. Detail: [kontrak Accounts dan histori](docs/features/accounts-tiktok-history.md). Penerapan SQL, credential, redirect HTTPS dan pengujian sandbox asli dilakukan Mada; fixture bukan bukti keberhasilan provider produksi.
