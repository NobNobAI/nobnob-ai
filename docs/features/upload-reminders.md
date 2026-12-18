# Pengingat unggah

Pengguna mengaktifkan Web Push di Settings. NobNob mengirim pengingat untuk semua Post Terjadwal pada 10 menit sebelum jadwal dan saat jadwal tiba. Jika waktu unggah kurang dari 10 menit lagi, pengingat pertama dipicu setelah penyimpanan jadwal. Tautan notifikasi membuka detail Post.

## Rujukan implementasi

| Bagian | Yang diperiksa | File kode |
| --- | --- | --- |
| Aktivasi di perangkat | Settings meminta izin notifikasi dan mengirim langganan Web Push melalui API. | [Settings Notifikasi](../../src/features/settings/NotificationSettings.jsx) · [Route notifikasi](../../src/app/api/settings/notifications/route.js) · [Skema langganan](../../src/features/reminders/subscription.js) |
| Menjadwalkan pengingat | Perubahan Post dan preferensi menjadi dasar pekerjaan. Starter mengambil pekerjaan tertunda, lalu workflow memproses pengingat awal dan saat jadwal tiba. | [Migrasi dan trigger jadwal](../../sql/20261208000200_nobnob_upload_reminders.sql) · [Starter workflow](../../src/features/reminders/start.js) · [Workflow unggah](../../src/features/reminders/uploadReminder.js) |
| Pengiriman ke perangkat | Layanan pengiriman mengambil perangkat yang memenuhi syarat. Service worker menampilkan notifikasi dan menangani pembukaan tautan Post. | [Pengiriman Web Push](../../src/features/reminders/send.js) · [Akses database pengingat](../../src/features/reminders/database.js) · [Service worker](../../public/upload-reminders-sw.js) |

## Penerapan

1. Review dan terapkan migrasi [pengingat unggah](../../sql/20261208000200_nobnob_upload_reminders.sql) di proyek uji. Migrasi menyiapkan jadwal masa depan yang sudah ada.
2. Aktifkan login untuk role `nobnob_reminder_backend` dengan password yang disimpan di pengelola rahasia. Gunakan role itu di `REMINDER_DATABASE_URL`. Untuk Supabase Transaction Pooler, pola username-nya `nobnob_reminder_backend.PROJECT_REF`. Gunakan `SUPABASE_DATABASE_CA` jika host memerlukan CA khusus. Jika `TIKTOK_DATABASE_CA` sudah diisi dan kedua URL memakai hostname pooler yang sama, pengingat bisa memakai nilai tersebut tanpa duplikasi.
3. Buat satu pasang kunci dengan `npx web-push generate-vapid-keys`. Isi `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`, dan `WEB_PUSH_SUBJECT` pada deployment uji. Simpan pasangan kunci secara stabil. Penggantian kunci perlu pendaftaran ulang perangkat.
4. Jalankan di deployment Vercel uji dan aktifkan pengingat dari Settings. iPhone dan iPad memerlukan NobNob dari Layar Utama. Cek dua notifikasi ketika tab ditutup, jadwal dekat, jadwal diubah, logout, serta pembatalan pengingat kedua setelah Post diunggah.

## Status dan pengiriman ulang

Trigger database mencatat satu versi aktif per Post. Aplikasi memulai workflow setelah transaksi Post selesai atau setelah pengguna mengaktifkan pengingat. Jika pendaftaran workflow gagal, Post tetap tersimpan dan pengingat dapat dijadwalkan ulang di Settings. Alur tidak memerlukan Supabase Cron. Sebelum setiap pengiriman database memeriksa versi jadwal, status, preferensi, dan perangkat. Pengingat saat waktunya unggah memiliki toleransi dua menit untuk keterlambatan sementara.

Workflow menyimpan ID Post dan versi jadwal. Pengiriman menggunakan kunci PostgreSQL per perangkat, versi, dan jenis pengingat. Jika layanan push menerima pesan tetapi respons atau penyimpanan status terputus, pengulangan bisa sampai ke perangkat. Tag Web Push yang sama mengganti notifikasi sejenis yang masih tampil. Perangkat bisa menunda tampilan notifikasi menurut kebijakan sistemnya.

Pada deployment uji, ukur Workflow Events, Workflow Data Written, dan selisih waktu pemicu. Gunakan tarif [Vercel Workflows](https://vercel.com/docs/workflows/pricing) untuk proyeksi biaya produksi.

## Bukti uji pengingat unggah

Kedua tangkapan layar asli menunjukkan notifikasi Web Push NobNob yang diterima melalui **Chrome di ponsel** dari **`nobnob.vercel.app`**. Label umur notifikasi di Chrome bersifat relatif. Jam unggah, waktu pemicu absolut, dan selisih waktu pengiriman tidak tercatat pada tangkapan layar.

| Skenario | Pemicu pada implementasi | Hasil yang tampak pada perangkat |
| --- | --- | --- |
| Pengingat awal | Mulai 10 menit sebelum jadwal unggah aktif. Jika Post baru dijadwalkan dalam jendela tersebut, pengingat dapat diproses langsung. | Notifikasi dengan judul terpotong **“Sebentar la...”** terlihat di Chrome. Judul lengkap **“Sebentar lagi waktunya unggah”** dapat dicocokkan dengan [kode pengiriman](../../src/features/reminders/send.js). |
| Pengingat saat jadwal | Saat waktu unggah tiba pada versi jadwal yang masih berlaku. | Notifikasi **“Waktunya unggah”** terlihat di Chrome dan meminta pengguna membuka NobNob untuk melihat Post yang dijadwalkan. |

### Pengingat awal

![Chrome di ponsel menampilkan notifikasi awal NobNob dengan judul Sebentar la...](bukti/pengingat/pengingat-sebelum-jadwal.jpg)

### Pengingat saat jadwal

![Chrome di ponsel menampilkan notifikasi NobNob Waktunya unggah dari nobnob.vercel.app](bukti/pengingat/pengingat-saat-jadwal.jpg)

### Verifikasi pemicu di fixture lokal

Empat skenario lulus pada PGlite dengan skema awal dari revisi `66a0891` dan migrasi pengingat dari checkout yang diuji. Penyiapan memakai salinan fixture sementara karena bootstrap terbaru sudah mencakup skema pengingat dan membutuhkan Vault. Tes menjalankan migrasi pada jadwal lama, memeriksa validasi endpoint, membuktikan pengingat awal dapat diklaim ketika waktu unggah tinggal lima menit, serta memeriksa pengingat saat jadwal, pencegahan klaim serentak, dan pembatalan jadwal lama. Uji fixture memeriksa kelayakan klaim pengiriman. Bukti penerimaan pada perangkat ditunjukkan oleh tangkapan layar di atas. [Migrasi dan aturan jendela waktu](../../sql/20261208000200_nobnob_upload_reminders.sql) · [Workflow pengingat](../../src/features/reminders/uploadReminder.js).


## Pengembangan di Windows

Turbopack membuat junction untuk dependensi Workflow SDK saat build. Jika workspace berada di drive exFAT, gunakan checkout pada drive NTFS untuk menjalankan build dan pengujian browser. Verifikasi lokal di drive C berformat NTFS berhasil.
