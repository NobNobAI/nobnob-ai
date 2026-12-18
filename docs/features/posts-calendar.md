# Posts dan Calendar

Posts menyimpan rencana konten dari ide awal sampai tertaut ke video TikTok. Calendar memakai jadwal dari Post yang sama. Keduanya memakai sesi pengguna dan profil usaha yang sudah selesai dibuat.

## Alur pengguna

1. Pilih **Buat Post**, masukkan judul dan materi yang tersedia, lalu simpan sebagai **Draft**. Jadwal dapat diisi kemudian.
2. Isi tanggal dan jam unggah dalam WIB ketika rencana siap dijadwalkan. Buka Calendar untuk melihat Post pada tampilan Bulan atau Agenda. Gunakan filter status atau buka detail agenda untuk mengubah jadwal.
3. Jika rencana berubah, pindahkan jadwal atau kembalikan Post ke Draft. Pembatalan menghapus jadwal aktif. Jika pengingat diaktifkan, perubahan jadwal diproses oleh [workflow pengingat](upload-reminders.md).
4. Setelah video dipublikasikan di TikTok, buka Post dan pilih **Tandai Sudah Upload**. Pilih video publik dari akun terhubung. Konfirmasi menautkan video dan menyimpan waktu publikasi aktual. Buka [Analytics](analytics.md) dan pilih periode yang memuat tanggal publikasi untuk melihat metrik yang tersedia.

## Kontrak API dan validasi

| Aksi | Implementasi | Aturan |
| --- | --- | --- |
| Daftar dan buat Post | [`GET /api/posts` dan `POST /api/posts`](../../src/app/api/posts/route.js) | Daftar dan mutasi memakai pemilik dari sesi. Isian divalidasi melalui [skema Post](../../src/features/posts/postSchema.js). |
| Detail, ubah, dan hapus | [`GET`, `PATCH`, `DELETE /api/posts/[id]`](../../src/app/api/posts/%5Bid%5D/route.js) | [Service Posts](../../src/features/posts/postsService.js) menerapkan akses berdasarkan pemilik. Perubahan jadwal dari Calendar menggunakan nilai `updated_at` untuk mendeteksi perubahan yang terjadi sejak data terakhir dibaca. |
| Agenda | [`GET /api/calendar`](../../src/app/api/calendar/route.js) | [Service Calendar](../../src/utils/calendar/service.js) menerima `month` atau pasangan `from` dan `to` dengan rentang maksimal 62 hari, serta filter `statuses`. Pembacaan agenda menyertakan Post yang memiliki jadwal, dengan status Terjadwal dan Sudah Upload. |
| Tautkan video | [`POST /api/posts/[id]/link-video`](../../src/app/api/posts/%5Bid%5D/link-video/route.js) | Video dipilih melalui [dialog penautan](../../src/features/posts/LinkVideoForm.jsx). ID video yang sama dibatasi per pengguna. |

[Helper waktu WIB](../../src/utils/time/wib.js) membentuk batas hari dan bulan untuk kolom waktu basis data. [Dialog Calendar](../../src/components/calendar/CalendarPostDialog.jsx) dan [query key Posts](../../src/features/posts/queryKeys.js) menghubungkan perubahan jadwal ke penyegaran daftar dan agenda. Perlindungan akses juga diterapkan melalui [skema SQL dan RLS](../../sql/nobnob_bootstrap.sql).

## Rujukan implementasi

| Bagian | Yang diperiksa | File kode |
| --- | --- | --- |
| Daftar, formulir, dan detail | Komponen Posts menangani pencarian, status, pengisian formulir, dan detail Post. | [Daftar Posts](../../src/features/posts/PostsList.jsx) · [Formulir Post](../../src/features/posts/PostForm.jsx) · [Detail Post](../../src/features/posts/PostDetail.jsx) |
| Pembaruan tampilan setelah mutasi | Klien Posts mengirim permintaan API dan query key menghubungkan penyegaran cache daftar serta Calendar. | [Klien Posts](../../src/features/posts/postsApi.js) · [Query key](../../src/features/posts/queryKeys.js) · [Tampilan Calendar](../../src/components/calendar/CalendarWorkspace.jsx) |

## Bukti verifikasi

| Skenario | Hasil yang perlu diperiksa |
| --- | --- |
| Draft tanpa jadwal | Draft tersimpan dan bisa dibuka kembali. |
| Input Terjadwal tidak lengkap | Penyimpanan ditolak dengan pesan yang menunjukkan tanggal atau jam yang perlu diisi. |
| Jadwalkan, ubah, lalu batalkan | Agenda tampil sesuai tanggal WIB, berpindah setelah jadwal diubah, lalu keluar dari agenda aktif saat Post dikembalikan ke Draft. |
| Penautan video | Konfirmasi mengubah status, menyimpan tautan dan waktu terbit aktual, serta menolak penautan ganda. |
| Dua akun | Daftar dan Calendar akun kedua hanya memuat Post milik akun tersebut. |

Gunakan [skenario Capstone](../../README.md#skenario-verifikasi-capstone) untuk mencatat versi dan lingkungan uji. [Catatan sprint Calendar](https://github.com/NobNobAI/nobnob-ai/blob/46d9ac4bf36da1adc7a389bd624c5ebf7d31ae98/docs/features/s2-06-calendar.md#hasil-verifikasi) memuat pengujian lokal pada versi sprint.

## Bukti uji integrasi prediksi

Uji dilakukan melalui Chrome pada 17 Desember 2026. Pada lingkungan lokal, akun dan histori TikTok memakai fixture sintetis. Tombol **Hitung Prediksi** mengirim permintaan ke [route prediksi Next.js](../../src/app/api/predictions/route.js), lalu [logika perbandingan NobNob](../../src/features/ai/agentPrediction.js) menilai kelayakan histori dan memanggil FastAPI lokal dengan artefak regresi `20261205-1441`. Fixture menggantikan penyedia histori serta penyimpanan sementara skor pembanding. Respons route prediksi dan model dihitung oleh layanan lokal.

| Skenario | Hasil aktual |
| --- | --- |
| Histori termuat lengkap dengan 9 video layak | Panel menampilkan **Video pembanding belum cukup** dan menjelaskan bahwa prediksi membutuhkan 10 video publik yang memenuhi syarat. Label performa tidak muncul. |
| Histori termuat lengkap dengan 10 video layak | Panel menampilkan **Berpotensi Stabil** dan menjelaskan bahwa draf dibandingkan dengan 10 video terakhir akun yang memenuhi syarat. Log FastAPI mencatat 11 respons HTTP 200, yaitu 10 skor video pembanding dan 1 skor draf. |
| Akun TikTok belum terhubung pada deployment | Panel mengarahkan pengguna ke menu **Accounts** sebelum menghitung prediksi. Kondisi ini merupakan verifikasi terpisah dari jumlah video pada akun terhubung. |

Kedua kasus lokal memakai draf 30 detik dengan dua hashtag. Waktu unggah dipakai untuk memilih skenario fixture yang berbeda. Histori 9 atau 10 video pada akun TikTok terhubung belum diverifikasi di produksi. Hasil pembandingan ide dicatat di [bukti uji AI Studio](ai-studio-agents.md#bukti-uji-perbandingan-dua-ide).

### Histori belum cukup — 9 video

![Panel prediksi menunjukkan sembilan video layak dan meminta minimal sepuluh video](bukti/prediksi/histori-9-video-belum-cukup.jpg)

### Histori cukup — 10 video

![Panel prediksi menampilkan Berpotensi Stabil dengan sepuluh video pembanding](bukti/prediksi/histori-10-video-berpotensi-stabil.jpg)

### TikTok belum terhubung pada deployment

![Panel prediksi mengarahkan pengguna ke Accounts untuk menghubungkan TikTok](bukti/prediksi/tiktok-belum-terhubung-produksi.jpg)

## Catatan teknis Calendar pada sprint awal

- **Helper zona waktu WIB (`Asia/Jakarta`, UTC+7):**
  - Menangani batas hari & bulan WIB terhadap `timestamptz` UTC menggunakan interval setengah terbuka `[start_utc, end_exclusive_utc)`, format tanggal/jam WIB, validasi tanggal/jam, dan penyusun grid kalender 7 kolom (Senin–Minggu).
- **Route Handler `GET /api/calendar`:**
  - Menggunakan `requireUser()` dari `src/lib/auth/requireUser.js` (sesuai arsitektur login Google publik + onboarding di `staging`) dan helper respons `success`/`failure` dari `src/lib/api/errors.js` dengan header `Cache-Control: private, no-store`.
  - Menerapkan filter kepemilikan eksplisit `.eq("user_id", user.id)` di `createCalendarService` selain perlindungan RLS PostgreSQL.
  - Menerima query `?from=YYYY-MM-DD&to=YYYY-MM-DD` (maksimal 62 hari) atau `?month=YYYY-MM`, serta filter opsional `?statuses=scheduled,uploaded`.
  - Mengembalikan jadwal `scheduled` dan `uploaded` (yang memiliki `scheduled_at`) dalam format kontrak `S1-07`, mempertahankan `video_id` sebagai `string` serta nilai mentah `updated_at` dari database untuk optimistic locking `PATCH /api/posts/[id]`.
- **Halaman `/dashboard/calendar` (`WorkspaceShell` + `WorkspaceQueryProvider`):**
  - Berada di bawah `src/app/dashboard/layout.jsx` sehingga otomatis mewarisi guard sesi/onboarding, `WorkspaceQueryProvider`, `WorkspaceShell` (dengan props `user` & `business`), serta perlindungan `src/utils/supabase/session.js` dan `src/proxy.js`.
  - Menggunakan TanStack Query (`useQuery` dengan key `[...queryKeys.calendar, gridFromWib, gridToWib]`) sehingga mutasi dari Posts otomatis menyegarkan Calendar dan sebaliknya.
  - Mode tampilan **Bulan** (grid 7 kolom desktop + daftar jadwal tanggal terpilih untuk desktop/ponsel) dan **Agenda** kronologis WIB.
  - Filter status (`Semua`, `Terjadwal`, `Sudah Upload`), navigasi bulan sebelumnya/berikutnya, dan tombol **Hari ini (WIB)**.
  - Dialog detail Post (`CalendarPostDialog`) menampilkan konsep/script, caption, hashtags, durasi, tautan video TikTok, tautan langsung ke `/dashboard/posts/[id]` dan `/dashboard/posts/[id]/edit`, serta form **Ubah Jadwal (WIB)** menggunakan `useMutation` + `postsRequest` ke `PATCH /api/posts/[id]` dengan `updated_at`, memperbarui cache `queryKeys.post(post.id)` dan memanggil `invalidatePosts(queryClient, user.id)` agar Calendar dan Posts langsung sinkron. Isian form tetap dipertahankan bila penyimpanan gagal.

## File yang dibuat / diubah

- `src/utils/time/wib.js` — Helper konversi WIB (`Asia/Jakarta`), rentang UTC, dan grid kalender bulan.
- `src/utils/calendar/service.js` — Validasi query kalender, mapper DTO `posts`, dan `createCalendarService(supabase, userId)` dengan filter eksplisit `user_id`.
- `src/utils/calendar/calendarApi.js` — Helper fetch klien `GET /api/calendar` yang selaras dengan penanganan error `WorkspaceQueryProvider`.
- `src/app/api/calendar/route.js` — Route Handler `GET /api/calendar` berbasis `requireUser()`, `success()`, dan `failure()`.
- `src/app/dashboard/calendar/page.jsx` — Halaman `/dashboard/calendar` di dalam `<Suspense>` + `connection()` mewarisi `src/app/dashboard/layout.jsx`.
- `src/components/calendar/CalendarWorkspace.jsx` — Orkestrasi tampilan Bulan/Agenda dengan TanStack Query, navigasi bulan, filter status, dan umpan balik loading/sukses/error.
- `src/components/calendar/MiniCalendar.jsx` — Kalender mini 7 kolom di panel samping (penanda titik status, lencana tanggal terpilih, cincin hari ini WIB, panah bulan).
- `src/components/calendar/CalendarSidePanel.jsx` — Panel samping kanan (`lg:`): kalender mini, dua ubin ringkasan bulan (Terjadwal / Sudah Upload dari item bulan aktif), CTA `+ Buat Post` ke `/dashboard/posts` (dialog pembuatan Post berada di halaman Posts; rute `/dashboard/posts/new` tidak ada), dan agenda tanggal terpilih yang membuka `CalendarPostDialog`.
- `src/components/calendar/MonthGrid.jsx` — Grid kalender 7 kolom (arsiran diagonal untuk hari di luar bulan, pil jadwal dengan aksen kiri `border-l-[3px]` per status, tombol `+N lagi` memilih tanggal; Senin–Minggu); daftar tanggal terpilih kini ada di `CalendarSidePanel`.
- `src/components/calendar/AgendaList.jsx` — Tampilan agenda kronologis dikelompokkan per tanggal WIB.
- `src/components/calendar/CalendarPostDialog.jsx` — Modal detail Post, tautan ke `/dashboard/posts/[id]` & `/edit`, dan form ubah jadwal via `PATCH /api/posts/[id]` + `invalidatePosts`.
- `src/components/WorkspaceShell.jsx` — Menambahkan `href: "/dashboard/calendar"` pada item menu Calendar.
- `tests/calendar.test.mjs` — Pengujian unit untuk helper WIB, kompatibilitas `updatePostSchema`, grid bulan, validasi query, `video_id` string, `updated_at` mentah, dan scoping `user_id` serta error DB pada `createCalendarService` *(folder `/tests` diabaikan `.gitignore` `staging`, tetap dijalankan `npm test`)*.

## Dependensi & keterbatasan saat ini

- Konfigurasi Supabase lokal (`.env.local`) masih kosong sehingga pengujian login Google, pembacaan/mutasi `public.posts` langsung di Supabase, dan screenshot UI browser terautentikasi belum dapat dijalankan pada lingkungan ini.

## Hasil verifikasi

- `npm.cmd ci`: **lolos** (381 paket terpasang sesuai `package-lock.json` `origin/staging`, termasuk `@tanstack/react-query` dan `zod`).
- `node --test tests/calendar.test.mjs`: **5/5 test lolos** (batas tengah malam WIB ↔ UTC, kompatibilitas `buildWibIsoTimestamp` dengan `updatePostSchema`, grid bulan Senin–Minggu, validasi query `422`, `video_id` 64-bit string + `updated_at` mentah, dan scoping `.eq("user_id", userId)` serta pemetaan error DB `403`/`503` pada `createCalendarService`).
- `npm.cmd run lint`: **lolos** tanpa error atau warning.
- `npm.cmd run build`: **lolos** (`next build` Next.js `16.4.6` Turbopack dengan `cacheComponents: true`, `partialPrefetching: true`, & `reactCompiler: true`; rute `◐ /dashboard/calendar` dan `ƒ /api/calendar` terdaftar).
- **Polesan UI (2026-11-23):** layout 2 kolom desktop (utama + panel samping, bertumpuk di ponsel dengan target sentuh >= 44px), tanpa drag-and-drop dan tanpa fitur di luar scope S2-06.
- **Belum diuji:** alur login Google + onboarding aktif dengan `.env.local` terisi, pembacaan/mutasi `public.posts` nyata di Supabase, verifikasi visual desktop/ponsel browser terautentikasi (screenshot `.png`), serta uji E2E `PATCH /api/posts/[id]` live.
