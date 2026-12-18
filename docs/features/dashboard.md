# Dashboard — overview dan penelusuran konten

Dashboard pada /dashboard menggunakan Post milik pengguna yang sedang masuk. Halaman mengikuti tema, font, dan shell NobNob. Akses data menggunakan guard sesi/onboarding, filter UUID pemilik pada service, RLS, serta query key berawalan UUID pengguna.

## Rujukan implementasi

| Bagian | Yang diperiksa | File kode |
| --- | --- | --- |
| Ringkasan ruang kerja | Halaman Dashboard memuat kartu status, grafik aktivitas, agenda, dan daftar Post terbaru. | [Halaman Dashboard](../../src/app/dashboard/page.jsx) · [DashboardOverview](../../src/features/dashboard/DashboardOverview.jsx) |
| API dan pengolahan data | Route Dashboard menerima filter dan memakai service untuk membaca Post pemilik serta membentuk ringkasan. | [Route Dashboard](../../src/app/api/dashboard/route.js) · [Service Dashboard](../../src/features/dashboard/dashboardService.js) · [Klien API](../../src/features/dashboard/dashboardApi.js) |
| Pratinjau dan performa | Panel pratinjau membuka detail Post. Ringkasan performa memakai data yang juga dibaca Analytics. | [Pratinjau Post](../../src/features/dashboard/PostPreview.jsx) · [Ringkasan performa](../../src/features/dashboard/PerformanceSummary.jsx) · [Klien Analytics](../../src/utils/analytics/analyticsApi.js) |

## Perilaku yang tersedia

- Empat kartu jumlah: Semua Post, Draft, Terjadwal, dan Sudah Upload. Jumlah mencakup seluruh catatan pemilik; pilihan kartu hanya memfilter enam pembaruan terbaru.
- Grafik 7/30 hari menggunakan tanggal Post dibuat dalam WIB. Pemilihan batang membuka daftar konten pada tanggal tersebut, lima Post per halaman, dengan Sebelumnya/Berikutnya serta Tutup daftar. Daftar harian tidak dibatasi pilihan status pada kartu dan tidak mewakili views atau histori perubahan status.
- Penggantian periode mengembalikan pilihan tanggal dan pagination harian. Tanggal tanpa konten menampilkan keadaan kosong. Tanggal di luar periode pada request valid dinormalisasi menjadi hari ini, dan nomor halaman yang melebihi hasil dikembalikan ke halaman terakhir.
- Judul pada agenda, konten harian, dan Post terbaru membuka panel Pratinjau Post tanpa mengganti URL. Panel berisi konsep dan script, caption, durasi, hashtag, status, serta rencana upload.
- Panel berada di sisi kanan desktop dan memenuhi layar HP. Close, Escape, dan sentuhan di luar panel menutupnya; fokus kembali ke pemicu dan scroll halaman dipulihkan. Tombol Kelola Post menuju halaman detail untuk pengelolaan. Panel tidak memiliki mutasi konten.
- Pratinjau membaca GET /api/posts/[id] dengan query key pemilik yang sama dan selalu memeriksa ulang ketika dibuka. Loading, gagal, serta Post yang sudah tidak tersedia ditangani tanpa menampilkan tombol pengelolaan ketika pemeriksaan gagal.
- Agenda memisahkan Mendatang dan Terlewat, masing-masing maksimal lima hasil dengan jumlah keseluruhan yang cocok. Urutan mengikuti scheduled_at ASC, id ASC.
- Filter agenda: Hari Ini, 7 Hari, dan Semua Jadwal (default). Pada Mendatang, label 7 Hari Mendatang mencakup hari ini dan enam hari berikutnya. Pada Terlewat, label 7 Hari Terakhir mencakup enam hari sebelumnya dan hari ini. Batas tanggal selalu WIB, awal inklusif dan akhir eksklusif; hanya Post Terjadwal yang dihitung. Batas waktu tepat sekarang termasuk Mendatang.
- Buat Post menggunakan modal dan form Posts yang sama. Muat Ulang meminta data terbaru; perubahan Post menginvalidasi ringkasan melalui query key bersama.
- Data terakhir dipertahankan saat refresh gagal dengan pesan yang sesuai. Pergantian parameter mempertahankan struktur halaman; daftar yang sedang berganti menampilkan status memuat agar data lama tidak dianggap sebagai hasil filter baru.
- Kartu pintasan duplikat dan kartu statistik TikTok yang belum aktif tidak ditampilkan. Navigasi umum memakai sidebar. Tidak menampilkan metrik atau hasil prediksi palsu.

## Endpoint dan respons

GET /api/dashboard

| Parameter opsional | Nilai |
|---|---|
| preset | 7d (default), 30d |
| status | all (default), draft, scheduled, uploaded |
| date | YYYY-MM-DD, tanggal kalender valid; default hari ini |
| activity_page | Bilangan bulat 1–1.000.000; default 1 |
| agenda_range | all (default), today, 7d |

Parameter tambahan, termasuk pemilik dari client, ditolak 422. Guard menolak tanpa sesi dengan 401 dan onboarding belum selesai dengan 409 ONBOARDING_REQUIRED.

Respons memakai data dan meta:
- counts: total, draft, scheduled, uploaded, overdue. Jumlah ini selalu seluruh catatan pemilik.
- activity: satu entri per tanggal WIB berisi date, total, draft, scheduled, uploaded. Status merupakan status catatan saat ini.
- activityPosts: date yang digunakan, items maksimal lima metadata Post, total, page, totalPages (minimal satu).
- period: preset, from, to, timezone.
- recent: maksimal enam metadata menurut status, urutan updated_at DESC, id DESC; recentTotal menyatakan jumlah yang cocok.
- upcoming, overdue: maksimal lima metadata sesuai rentang agenda.
- agenda: range, upcoming, overdue; kedua angka menghitung seluruh jadwal yang cocok sebelum batas lima.
- Statistik performa dibaca terpisah melalui GET /api/analytics agar pengambilan TikTok tidak menahan ringkasan aktivitas.
- meta: fetched_at dan timezone Asia/Jakarta.

Metadata dibatasi pada id, title, status, scheduled_at, created_at, updated_at. Service membaca metadata bertahap per 500 baris agar jumlah tidak terpotong batas provider. Jika satu halaman gagal, hasil parsial tidak dinyatakan sebagai ringkasan lengkap. Error memakai 503 DASHBOARD_UNAVAILABLE serta format bersama. Respons tidak disimpan pada cache publik atau browser storage.

## Batas dan verifikasi

Dashboard menampilkan aktivitas 7 atau 30 hari. Pengelolaan konten tersedia melalui [Posts dan Calendar](posts-calendar.md). Gunakan [Analytics](analytics.md) untuk rentang tanggal khusus.

Untuk demo, ganti filter agenda dan buka pratinjau Post di desktop dan HP. Untuk verifikasi lokal, jalankan tes Dashboard dan browser jika suite tes tersedia. [Panduan pengujian](../../README.md#pengujian-dan-kontribusi) · [Hasil uji dan cakupan terhadap Project Plan](analytics.md#bukti-uji-dashboard-dan-analytics).

## Integrasi Analytics

Dashboard dan Analytics memakai analyticsQueryOptions serta query key [userId, "analytics", { period }]. Pilihan 7/30 hari Dashboard diteruskan ke Analytics melalui parameter period saat membuka Lihat Analytics. Perpindahan halaman menggunakan cache TanStack Query yang sama selama masih segar; perubahan filter status, tanggal aktivitas, dan agenda tidak mengulang permintaan statistik. Mutasi Posts tetap menginvalidasi kedua halaman. Muat Ulang Dashboard menyegarkan ringkasan aktivitas dan laporan Analytics secara terpisah.

Ringkasan Performa video menampilkan views, likes, comments, shares dan maksimal tiga konten dengan views tertinggi. Judul membuka pratinjau Post yang sama. Ringkasan hanya tampil apabila setidaknya satu metrik tersedia, termasuk nilai nol yang benar. Data kosong/tidak tersedia tidak menambahkan kartu statistik kosong. Kegagalan endpoint menampilkan pesan/coba lagi, sementara data terakhir yang berhasil tetap ditandai.

Perhitungan berasal dari createAnalyticsService dan aggregateLinkedVideoStats yang juga dipakai halaman Analytics. Hanya Post Sudah Upload dengan video_url milik sesi yang dibaca. Service membaca bertahap 500 baris dan meneruskan AbortSignal; kegagalan halaman menghentikan laporan, bukan mengembalikan total terpotong.

Statistik berasal dari TikTok Display API melalui koneksi pengguna. Server mengirim ID video tertaut ke `/v2/video/query/` dalam batch maksimal 20 ID, hingga tiga batch serentak dengan batas keseluruhan 15 detik. Cache memori server dipisahkan per pengguna dan versi koneksi, berlaku lima menit, dan dapat hilang saat instance berganti. Waktu pengambilan pada UI mengikuti waktu data diambil dari TikTok. Metrik yang tidak tersedia tetap kosong. Jika semua batch gagal, pengguna dapat mencoba kembali. Jika akun terputus, pengguna dapat menyambungkannya melalui Accounts.

Filter Analytics menggunakan tanggal publikasi asli dari metadata video dalam WIB. scheduled_at, created_at, dan updated_at bukan pengganti tanggal publikasi. Video tanpa tanggal dikecualikan dari periode dan jumlahnya diberitahukan di Analytics. Statistik saat ini dikelompokkan berdasarkan tanggal publikasi video; grafik bukan histori pertambahan views harian. Metrik yang hilang ditampilkan sebagai tanda pisah, tidak diubah menjadi nol dan tidak disambungkan sebagai titik nol pada grafik.

Verifikasi tambahan: node --test tests/analytics-dashboard.test.mjs serta npx playwright test tests/browser/analytics-dashboard.spec.mjs. Tes mencakup nilai nol/null, tanggal asli WIB, pagination 501, batas pemilik, pengambilan terbatas/cache, query key bersama, URL periode, pratinjau, mobile, error dan kondisi kosong.
