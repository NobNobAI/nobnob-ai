# SQL NobNob

## Project Supabase baru: cukup satu SQL

Gunakan [nobnob_bootstrap.sql](nobnob_bootstrap.sql). File ini langsung membuat skema final sampai penyimpanan chat AI Studio (22 November 2026): enam tabel, constraint/FK, indeks, RLS, grant, trigger, dan save_ai_user_message. Tidak berisi penghapusan data atau objek whitelist legacy.

1. Buat project Supabase baru, lalu jalankan seluruh bootstrap di SQL Editor satu kali sebagai pemilik project.
2. Aktifkan Google provider, atur Site URL/redirect, lalu ganti URL dan publishable key aplikasi ke project baru.
3. Login Google dan lengkapi onboarding. Tidak perlu seed admin atau config global. Konfigurasi provider/secret mengikuti implementasi fitur terkait.

Bootstrap tidak menyalin akun Auth, data usaha, koneksi, atau secret dari project lama. Jika ingin membawa data lama, itu proses pemindahan data terpisah. Setelah bootstrap, jangan menjalankan kembali SQL awal atau migrasi historis di bawah. Project yang sudah berisi tabel NobNob tetap memakai migrasi bertahap; bootstrap akan menolak skema yang sudah terpasang.

Verifikasi lokal: `node --test tests/bootstrap.test.mjs` membandingkan hasil bootstrap dengan urutan migrasi yang sudah ada.


## Migrasi ke akses publik

File baru: [20261120000100_nobnob_public_access_migration.sql](20261120000100_nobnob_public_access_migration.sql).

Ini migrasi dari lima tabel legacy yang sudah terpasang, bukan SQL bootstrap database kosong. File SQL lama tetap disimpan sebagai riwayat, tidak diedit atau dijalankan ulang setelah migrasi publik.

### Apa yang berubah

- Mengosongkan data aplikasi lama sesuai keputusan: whitelist/profil lama, config global, dan maksimal satu Post percobaan. Akun Supabase Auth, identitas Google dan pengaturan OAuth dipertahankan.
- Mengubah users.id menjadi FK langsung ke auth.users.id; menghapus role, auth_user_id, revoked_at dan fungsi whitelist.
- Config memakai user_id sebagai primary key; Accounts maksimal satu per pengguna, open_id tetap unik.
- Posts memiliki user_id, indeks pemilik dan keunikan ID video per pengguna. Content, duration, caption, hashtag, jadwal/status, URL dan prediction tetap ada. Trigger updated_at tetap dipakai.
- Chat memakai pemilik UUID Auth dan indeks percakapan per pemilik. Role user/assistant pada pesan tetap ada.
- Mencabut table DAN column grant legacy, lalu memasang grant/RLS pemilik tanpa service_role.

SQL berjalan dalam satu transaksi dengan lock/statement timeout. Preflight membatalkan migrasi jika skema bukan legacy, migrasi sudah pernah diterapkan, ada lebih dari satu Post, koneksi TikTok/chat, lebih dari satu config, atau reference secret AI pada config. Jangan melewati pemeriksaan ini dengan menaikkan batas atau menghapus data tambahan tanpa review Mada.

### Urutan penerapan oleh Mada

1. Periksa database dan simpan salinan data percobaan jika masih diperlukan. Siapkan deployment perubahan auth publik; jangan menjalankan migrasi sementara pengguna masih memakai kode lama.
2. Pada dashboard Supabase, nonaktifkan **Before User Created Hook** yang menunjuk hook_check_signup_whitelist. SQL tidak dapat menonaktifkan konfigurasi dashboard tersebut.
3. Buka SQL Editor sebagai pemilik migrasi dan jalankan **seluruh file migrasi baru**, dari BEGIN sampai COMMIT. Jangan hanya memilih sebagian statement. Jangan menjalankan ulang skema awal atau posts_member_mutations sesudahnya.
4. Jika error, periksa penyebabnya. Transaksi harus di-rollback sebelum mencoba kembali; jangan melanjutkan statement sisanya. Setelah COMMIT, data aplikasi yang dikosongkan tidak dipulihkan hanya dengan ROLLBACK.
5. Verifikasi tabel/kolom/policy dan bahwa akun Auth tetap ada. Profil users dan config memang kosong; tidak ada seed admin. Profil dibuat saat callback publik sudah diimplementasikan, config lewat onboarding.
6. Ubah callback/guard/proxy dan service ke arsitektur publik serta uji dua akun Google sebelum membuka aplikasi. Kode auth publik/onboarding sudah tersedia setelah refaktor. Pastikan versi aplikasi yang dipakai sudah memuat perubahan tersebut; versi legacy masih tidak kompatibel dengan skema baru.

Tidak ada SQL dalam pekerjaan ini yang otomatis dijalankan ke Supabase.

### Batas grant tahap ini

CRUD Posts dan profil/config biasa dapat memakai client Supabase bersesi. Kolom pemilik tidak bisa dialihkan lewat UPDATE. Insert profil memeriksa UUID sesi dan email JWT yang dinormalisasi; email bukan penentu kepemilikan.

Accounts hanya mendapat SELECT kolom aman; token_secret_id dan ai_key_secret_id tidak bisa dibaca/ditulis browser. Token TikTok dan secret AI tidak diberi broad INSERT/UPDATE grant. Operasi penyimpanan/refresh token serta Vault akan dibuat sebagai fungsi server yang terbatasi dan memeriksa pemilik pada tugas integrasi berikutnya.

Chat boleh membaca pesan sendiri dan menambah pesan role user. Pesan assistant, state proses internal dan tindakan konfirmasi belum dibuka untuk penulisan browser. Fitur AI belum aktif; operasi servernya disiapkan saat integrasi AI. Tidak ada tabel statistik/video TikTok tambahan.

### Pemeriksaan setelah penerapan

Jalankan dengan kewenangan SQL Editor; ini query baca saja:

```sql
select count(*) as auth_users_retained from auth.users;
select table_name, column_name
from information_schema.columns
where table_schema = 'public'
  and table_name in ('users', 'config', 'accounts', 'posts', 'ai_messages')
order by table_name, ordinal_position;

select tablename, policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('users', 'config', 'accounts', 'posts', 'ai_messages')
order by tablename, policyname;
```

Jangan menguji RLS hanya sebagai postgres/SQL Editor: role pemilik dapat melewati RLS. Uji juga dengan sesi authenticated pengguna A/B dan anon. Akun A tidak boleh melihat, mengubah atau menghapus objek B, menulis user_id B, membaca reference secret atau menulis token koneksi secara langsung.

### Pengujian lokal

```powershell
node --test tests/public-access-migration.test.mjs
```

Menggunakan PGlite, PostgreSQL in-memory. Fixture memasang SQL legacy lalu migrasi baru, memeriksa preflight/rollback, preservasi Auth, isolasi dua pemilik, keunikan video, batas grant secret, dan penolakan migrasi ulang. Tidak tersambung ke Supabase. Tes legacy Posts tetap merepresentasikan skema lama sampai service/auth publik diimplementasikan.

## Migrasi sesi AI Studio

File: [20261122000100_nobnob_ai_conversations.sql](20261122000100_nobnob_ai_conversations.sql). Jalankan seluruh file setelah migrasi akses publik, satu kali melalui SQL Editor oleh Mada. Tidak mengubah Auth atau menghapus pesan lama. Jika gagal, ROLLBACK sebelum mengulang; perbaiki penyebabnya dahulu.

Menambah ai_conversations, judul maksimal 160 karakter, RLS pemilik, indeks aktivitas, FK gabungan pemilik sesi/pesan, serta trigger pembaruan aktivitas. Migrasi mengisi sesi dari pesan lama dan menolak conversation_id yang digunakan beberapa pemilik. Tidak menambah grant DELETE atau akses penulisan assistant/state internal.

Chat Baru belum menyimpan sesi sampai pesan pertama dikirim. Pembuatan sesi dan pesan pertama secara atomik menjadi pekerjaan integrasi AI Studio; migrasi ini hanya menyiapkan struktur.

Verifikasi lokal: `node --test tests/ai-conversations-migration.test.mjs`. Sesudah penerapan manual, cek tabel ai_conversations, constraint ai_messages_conversation_owner_fk, dan policy conversations_owner_select/insert/update.

## Migrasi penyimpanan pesan AI Studio

File: [20261122000200_nobnob_ai_message_storage.sql](20261122000200_nobnob_ai_message_storage.sql). Jalankan satu kali setelah migrasi ai_conversations. Seluruh file BEGIN sampai COMMIT direview dan dijalankan Mada; tidak mengosongkan data atau mengubah Auth. Jika gagal, ROLLBACK lalu periksa penyebab sebelum mengulang.

Menambah public.save_ai_user_message(uuid, uuid, text, boolean) dengan SECURITY INVOKER, search_path kosong, dan EXECUTE hanya authenticated. Grant INSERT ai_messages.id ditambahkan untuk UUID pesan. RLS tetap membatasi pemilik dan role user; tidak membuka penulisan assistant atau state proses. Fungsi membuat sesi + pesan pertama secara atomik atau menambah pesan pada sesi sendiri; replay tidak menggandakan pesan dan konflik isi/ID ditolak.

Uji lokal: `node --test tests/ai-storage.test.mjs`. Periksa function, grant, penyimpanan/replay dan dua pemilik memakai sesi authenticated, bukan hanya SQL Editor. Saat SQL belum dipasang, aplikasi menampilkan error penyimpanan dan mempertahankan input. Jangan mengganti SQL lama dengan file ini.

## Vault TikTok (S1-10)

Migrasi [20261124000100_nobnob_tiktok_vault.sql](20261124000100_nobnob_tiktok_vault.sql) dijalankan Mada setelah skema akses publik, termasuk untuk project baru yang sudah memakai bootstrap versi 22 November. Tidak mengganti migrasi/bootstrap lama. Membuat role backend NOLOGIN dan tiga fungsi privat: save_tokens, read_tokens, disconnect. Tidak menggunakan service_role, tidak membuka RPC pembaca token untuk browser, dan tidak mengubah Auth/Post.

Gunakan [panduan koneksi PostgreSQL untuk TikTok](../docs/features/accounts-tiktok-history.md#koneksi-postgresql-untuk-tiktok) untuk setup saat ini. Lihat [riwayat kontrak S1-10](../docs/features/vault-tiktok.md) untuk parameter dan contoh dari versi sprint. Migrasi belum dijalankan ke Supabase dari sesi ini. Uji lokal: node --test tests/tiktok-vault.test.mjs; Vault menggunakan contract double, bukan ekstensi enkripsi asli.

## Accounts TikTok dan enkripsi backend

Jalankan [20261124000200_nobnob_tiktok_accounts.sql](20261124000200_nobnob_tiktok_accounts.sql) setelah S1-10. Migrasi menolak reference token legacy, menambah state OAuth privat dan lease refresh, serta mengganti akses plaintext dengan fungsi ciphertext. Jangan jalankan ulang S1-10 setelah migrasi ini. Tidak mengubah ACL internal Vault atau menyimpan data video/statistik. Panduan penerapan dan kontrak histori: [Accounts TikTok](../docs/features/accounts-tiktok-history.md).

## Settings dan API key AI

Setelah Vault dan role AI Studio tersedia, jalankan 20261203000100_nobnob_ai_settings.sql. Siapkan AI_DATABASE_URL untuk role nobnob_ai_backend dan AI_PROVIDER_KEY_ENCRYPTION_KEY tersendiri pada server aplikasi. Simpan kunci enkripsi di luar database. Jika kunci ini hilang, pengguna perlu memasukkan kembali API key. Pengguna menyimpan key sendiri melalui Settings → AI Studio. Browser membaca status has_api_key, sedangkan fungsi privat mengembalikan ciphertext hanya kepada backend.


## Pemulihan koneksi TikTok

Terapkan [20261208000100_nobnob_tiktok_recovery.sql](20261208000100_nobnob_tiktok_recovery.sql) setelah migrasi Accounts TikTok dan sebelum merilis kode pemulihan. Migrasi melepas ID dari catatan lama yang sudah Terputus tanpa token. Uji lokal memakai `node --test tests/accounts.test.mjs`. Verifikasi OAuth dan token melalui sandbox sebelum produksi.

## Pencarian histori konten

Jalankan [migrasi pencarian histori](20261218000100_nobnob_post_content_search.sql) satu kali dari SQL Editor Supabase untuk proyek yang sudah memakai NobNob. Bootstrap proyek baru sudah memuat perubahan ini. Migrasi menambahkan pgvector, versi embedding di `public.posts`, serta dua RPC yang dibatasi ke pemilik Post. Untuk mengaktifkan pengaturan jumlah hasil dan ambang kemiripan, jalankan [migrasi parameter pencarian](20261218000200_nobnob_post_content_search_options.sql) setelah migrasi pencarian histori dan sebelum merilis kode AI Studio yang memakai parameter baru. Proyek baru mendapat keduanya dari bootstrap.
