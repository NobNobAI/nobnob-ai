# Vault TikTok

## Acuan penerapan saat ini

Gunakan [Accounts TikTok dan panduan koneksi PostgreSQL](accounts-tiktok-history.md#koneksi-postgresql-untuk-tiktok) untuk penerapan. Migrasi Accounts menggantikan jalur token plaintext dengan fungsi ciphertext. Kontrak fungsi, contoh respons, dan langkah penerapan di bagian berikut berasal dari tahap awal Vault. [Migrasi Vault awal](../../sql/20261124000100_nobnob_tiktok_vault.sql) · [Migrasi Accounts TikTok](../../sql/20261124000200_nobnob_tiktok_accounts.sql).

Status: migrasi disiapkan dan kontrak diuji lokal; belum diterapkan/terverifikasi pada staging. OAuth TikTok dan endpoint Accounts belum diimplementasikan oleh perubahan ini. Key AI tidak termasuk migrasi ini.

> **Pembaruan 25 November 2026:** untuk implementasi Accounts gunakan [migrasi dan panduan terbaru](accounts-tiktok-history.md). Fungsi plaintext di bawah hanya riwayat kontrak S1-10; grant backend-nya dicabut oleh migrasi 20261124000200. Jangan memakai save_tokens/read_tokens/disconnect lama atau menjalankan ulang S1-10 setelah migrasi baru.

## Rujukan implementasi

| Bagian | Yang diperiksa | File kode |
| --- | --- | --- |
| Penyimpanan token saat ini | Backend mengenkripsi token dan repository mengakses fungsi privat PostgreSQL yang menyimpan ciphertext. | [Enkripsi token](../../src/features/accounts/tokenCrypto.js) · [Repository Accounts](../../src/features/accounts/repository.js) · [Migrasi Accounts](../../sql/20261124000200_nobnob_tiktok_accounts.sql) |
| Pemakaian token oleh OAuth dan layanan video | Handler dan service Accounts memakai token yang diperlukan untuk koneksi serta permintaan TikTok. | [Handler Accounts](../../src/features/accounts/handlers.js) · [Service Accounts](../../src/features/accounts/accountsService.js) · [Provider TikTok](../../src/features/accounts/provider.js) |
| Pemulihan koneksi | Route pemulihan dan migrasi khusus menangani pengikatan ulang akun TikTok yang sudah memiliki koneksi sebelumnya. | [Route pemulihan](../../src/app/api/accounts/tiktok/recovery/route.js) · [Migrasi pemulihan](../../sql/20261208000100_nobnob_tiktok_recovery.sql) |

## Baca ini dahulu

Dokumen ini adalah pegangan Mada untuk menerapkan SQL dan Novan untuk mengintegrasikan halaman Accounts. Sumber implementasinya adalah [migrasi Vault TikTok](../../sql/20261124000100_nobnob_tiktok_vault.sql); gunakan file versi terbaru yang tidak mengubah izin fungsi kriptografi internal Vault.

| Bagian | Kondisi saat dokumentasi diperbarui |
|---|---|
| Tabel accounts dan kolom token_secret_id | Sudah disiapkan dalam skema publik; cek penerapannya pada project tujuan |
| Migrasi Vault, role backend, dan tiga fungsi | Tersedia di repo dan kontraknya diuji lokal |
| Penerapan migrasi terbaru pada staging | Belum ada konfirmasi berhasil; percobaan versi awal dilaporkan gagal karena izin internal Vault |
| Credential role dan TIKTOK_DATABASE_URL | Perlu diaktifkan serta diisi Mada; tidak dibuat otomatis oleh migrasi |
| Driver/pool PostgreSQL pada aplikasi | Belum ditambahkan oleh pekerjaan migrasi ini |
| Endpoint Accounts, OAuth, refresh dan disconnect | Masih pekerjaan integrasi; tidak otomatis tersedia setelah SQL dijalankan |
| Key untuk LLM/AI | Di luar migrasi ini; has_api_key bukan status koneksi TikTok |

**Migrasi siap direview, tetapi koneksi TikTok belum dapat disebut siap dipakai.** Status staging baru diperbarui setelah Mada mengonfirmasi SQL berhasil dan pengujian koneksi backend selesai.

## Pembagian pekerjaan dan urutan integrasi

**Mada:** menerapkan migrasi, mengaktifkan login role terbatas, menyiapkan credential environment secara privat, lalu mengonfirmasi hasil pemeriksaan staging. Jangan membagikan credential melalui commit, kartu Trello, atau tangkapan layar.

**Novan:** menyiapkan driver/pool PostgreSQL khusus server, memakai credential yang diberikan Mada, lalu menghubungkan operasi Accounts ke fungsi di bawah. Seluruh endpoint tetap memerlukan guard sesi/onboarding. Driver tidak menggunakan kredensial postgres atau service_role.

Urutan kerja setelah SQL tersedia:

1. Pastikan koneksi role backend dapat mengeksekusi fungsi privat dan tidak dapat membaca tabel secara langsung.
2. Implementasikan OAuth connect/callback dengan pemeriksaan state dan pertukaran authorization code di server.
3. Simpan hasil OAuth melalui save_tokens. UUID pemilik berasal dari sesi NobNob yang terverifikasi.
4. Saat memanggil TikTok, baca token di server, periksa masa berlaku, lakukan refresh jika diperlukan, lalu simpan token baru dengan token lama sebagai syarat pembaruan.
5. Untuk disconnect, tangani pencabutan provider sesuai integrasi TikTok dan panggil fungsi disconnect untuk menghapus rahasia lokal.
6. Kembalikan hanya metadata/status aman ke UI, kemudian uji dengan dua pengguna.

## Penerapan oleh Mada

1. Pastikan skema akses publik NobNob sudah terpasang. Untuk project baru, jalankan nobnob_bootstrap.sql terlebih dahulu; bootstrap versi 22 November belum mencakup Vault.
2. Jalankan seluruh [20261124000100_nobnob_tiktok_vault.sql](../../sql/20261124000100_nobnob_tiktok_vault.sql) satu kali sebagai postgres di SQL Editor. File memasang ekstensi supabase_vault jika belum ada, lalu membuat schema nobnob_tiktok dan role nobnob_tiktok_backend. Jika gagal, ROLLBACK dan periksa penyebab, jangan melanjutkan sebagian statement.
3. Role awalnya NOLOGIN dan tanpa password. Aktifkan login dengan password acak kuat melalui administrasi database yang aman. Contoh berikut hanya format, **jangan jalankan placeholder atau menyimpan password nyata ke repo/chat**:

```sql
alter role nobnob_tiktok_backend login password '<PASSWORD_ACAK_YANG_DIBUAT_MADA>';
```

4. Gunakan koneksi PostgreSQL role tersebut pada environment server TIKTOK_DATABASE_URL. Ambil host/pooler/project reference dari Connect di Supabase, ganti username dengan role khusus (format pooler: nobnob_tiktok_backend.PROJECT_REF) dan URL-encode password. Gunakan TLS dengan validasi sertifikat. Jangan memakai password postgres, NEXT_PUBLIC_, publishable-key client, atau service_role untuk jalur ini.
5. Jangan expose schema vault/nobnob_tiktok pada Data API. Jangan memberikan membership role backend kepada authenticator, authenticated, atau anon.
6. Setelah migrasi, periksa metadata/grant dengan query di bawah dan lakukan pengujian staging memakai akun uji terpisah.

Role ini tidak menerima SELECT/INSERT/UPDATE/DELETE tabel aplikasi atau Vault. Ia hanya mendapat USAGE schema privat, CONNECT, dan EXECUTE tiga fungsi. Fungsi SECURITY DEFINER dijalankan sebagai pemilik migrasi (postgres) dengan search_path kosong. Pemanggilan dilakukan melalui koneksi PostgreSQL backend, bukan supabase.rpc() menggunakan sesi browser.

### Mengisi TIKTOK_DATABASE_URL langkah demi langkah

Langkah ini dilakukan setelah migrasi Vault terbaru berhasil sampai COMMIT. Migrasi membuat role tanpa login; connection string belum bisa dipakai sebelum role diaktifkan. Yang disiapkan adalah koneksi ke PostgreSQL project Supabase yang sama, bukan database baru.

#### 1. Aktifkan login role khusus

Buka **SQL Editor** pada project Supabase tujuan. Buat password acak kuat dan simpan pada pengelola password. Jalankan dengan mengganti placeholder berikut menggunakan password tersebut:

```sql
alter role nobnob_tiktok_backend
login password 'GANTI_DENGAN_PASSWORD_ACAK_KUAT';
```

Password ini khusus role nobnob_tiktok_backend. Gunakan password mentah pada perintah SQL; URL encoding baru digunakan ketika menyusun connection string. Jika password mengandung tanda petik tunggal, ikuti aturan escaping SQL. Jangan commit SQL yang berisi password nyata atau membagikan tangkapan layarnya.

Periksa aktivasi tanpa membaca password:

```sql
select rolname, rolcanlogin, rolsuper, rolcreatedb, rolcreaterole, rolbypassrls
from pg_roles
where rolname = 'nobnob_tiktok_backend';
```

Hasil yang diharapkan: rolcanlogin true; rolsuper, rolcreatedb, rolcreaterole, dan rolbypassrls false.

#### 2. Ambil connection string project

1. Buka **Dashboard Supabase**, lalu pilih project yang sesuai dengan environment aplikasi.
2. Klik **Connect**.
3. Pilih koneksi **Transaction pooler**.
4. Salin connection string PostgreSQL yang ditampilkan. Pilihan tampilan dapat menyebut **URI**.
5. Gunakan host dan project reference persis dari dialog tersebut. Jangan menebak host berdasarkan region.

Format awal biasanya seperti berikut:

```text
postgresql://postgres.PROJECT_REF:[YOUR-PASSWORD]@HOST_POOLER:6543/postgres
```

Transaction pooler digunakan untuk jalur backend serverless yang direncanakan. Jangan menyalin URL HTTP Supabase dari pengaturan API ke variabel ini.

#### 3. Sesuaikan username dan password

| Bagian connection string | Nilai yang digunakan |
|---|---|
| Username awal postgres.PROJECT_REF | Ganti menjadi nobnob_tiktok_backend.PROJECT_REF |
| Password | Password role khusus dari langkah 1, setelah URL encoding |
| PROJECT_REF | Reference project dari dialog Connect |
| HOST_POOLER | Host yang diberikan dialog Connect |
| Port dan database | Ikuti Transaction pooler yang ditampilkan; contoh ini menggunakan 6543 dan postgres |

Untuk shared pooler, username menyertakan nama role dan project reference. Password postgres project tidak digunakan untuk role khusus ini.

Jika password mengandung karakter khusus seperti @, :, /, #, atau %, lakukan percent-encoding pada bagian password saja. Contoh fiktif: Abc@123 menjadi Abc%40123. Jangan encode seluruh connection string dan jangan melakukan encoding dua kali. Gunakan alat lokal yang tepercaya; jangan memasukkan password ke situs encoder publik.

#### 4. Isi environment lokal

Buka **.env.local** pada root repo dan tambahkan nilai yang telah disesuaikan. Contoh di bawah hanya format, bukan credential yang dapat langsung digunakan:

```env
TIKTOK_DATABASE_URL=postgresql://nobnob_tiktok_backend.PROJECT_REF:PASSWORD_URL_ENCODED@HOST_POOLER:6543/postgres?sslmode=verify-full
```

Gunakan TLS dengan verifikasi sertifikat sesuai konfigurasi driver PostgreSQL dan sertifikat Supabase. Jangan mengatasi error sertifikat dengan menonaktifkan verifikasinya. Nilai ini tidak menggunakan awalan NEXT_PUBLIC_.

Variabel NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY yang sudah ada tetap diperlukan untuk client Supabase bersesi. TIKTOK_DATABASE_URL menambahkan jalur khusus server untuk fungsi token. .env.example hanya memuat nama variabel kosong.

#### 5. Siapkan environment deployment

Pada pengaturan environment penyedia hosting, tambahkan TIKTOK_DATABASE_URL ke environment server yang memerlukannya. Pastikan project pada URL sesuai dengan environment staging/production yang dituju. Simpan nilainya secara privat; jangan melalui kartu Trello, issue, commit, atau pesan grup.

Setelah mengubah environment lokal, mulai ulang server pengembangan. Pada deployment, perubahan environment digunakan pada deployment berikutnya sesuai penyedia hosting; langkah ini bukan instruksi untuk melakukan deployment sekarang.

#### 6. Gunakan melalui driver backend

Connection string ini dipakai driver/pool PostgreSQL khusus server, bukan createClient() dari supabase-js. Integrasi driver/pool masih perlu dibuat Novan. Driver untuk transaction pooler harus dikonfigurasi tanpa prepared statements bernama, dengan pool kecil dan pemakaian ulang koneksi sesuai lingkungan serverless.

Mengisi variabel ini saja belum mengaktifkan endpoint Accounts atau OAuth TikTok. Jangan menganggap request UI sudah menggunakan Vault sebelum kode integrasinya tersedia.

#### 7. Periksa masalah koneksi

- **Password authentication failed:** pastikan LOGIN sudah aktif, username role/project reference benar, serta password milik role khusus dan encoding-nya tepat.
- **Host/tenant tidak ditemukan:** salin ulang host dan project reference dari Connect untuk project tujuan.
- **Permission denied pada schema/fungsi NobNob:** periksa keberhasilan migrasi dan grant pada bagian pemeriksaan staging; jangan menambah akses luas ke Vault.
- **Error _crypto_aead_det_noncegen saat pemasangan migrasi:** ikuti bagian koreksi izin internal Vault pada akhir dokumen.
- **Akun TikTok belum terhubung setelah pemanggilan read_tokens:** fungsi dapat menghasilkan PT409 bila belum ada token. Ini tidak sama dengan kegagalan login database.

Pemeriksaan SQL Editor sebagai postgres tidak membuktikan connection string role backend sudah benar. Setelah driver tersedia, uji juga koneksi nyata dengan role khusus tanpa mencetak connection string atau token.

Rujukan: [Koneksi PostgreSQL Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres), [role dan password](https://supabase.com/docs/guides/database/postgres/roles).

## Batas identitas dan keamanan

Backend WAJIB memanggil guard sesi/onboarding lebih dahulu dan menggunakan user.id terverifikasi sebagai p_user_id. Jangan menerima UUID pemilik atau open_id sebagai otorisasi dari body/query browser. Open_id/token hanya berasal dari hasil OAuth/refresh TikTok yang diverifikasi server. Role database khusus adalah identitas server tepercaya; ia dapat menangani semua pemilik, bukan identitas pengguna akhir yang dibatasi RLS.

Operasi simpan memeriksa profil usaha dan mempertahankan maksimal satu akun per pengguna. Pergantian open_id untuk pemilik yang sudah memiliki akun ditolak, termasuk setelah disconnect. Konflik akun lintas pemilik tidak membocorkan identitas pemilik lain. Koneksi/token terkunci secara transaksional; error tidak meninggalkan secret baru tanpa akun.

Browser dapat tetap membaca kolom aman accounts melalui RLS. Tidak ada grant baca token_secret_id atau data Vault. ACL bawaan extension Vault tidak diubah. Preflight menolak akses baca Vault langsung untuk anon, authenticated atau role backend apabila akses schema juga tersedia. Jika preflight gagal, periksa grant yang pernah diberikan pada project tersebut sebelum melanjutkan. Jangan mencabut izin seluruh fungsi internal Vault.

## Kontrak fungsi PostgreSQL

Semua parameter SQL wajib dikirim sebagai parameter terikat ($1, $2, dst.), bukan interpolasi string. Jangan mencatat parameter, connection string, hasil read_tokens, atau error mentah provider/driver. Gunakan pesan aman pada respons UI.

### Simpan awal, reconnect, dan penggantian token

```text
nobnob_tiktok.save_tokens(
  p_user_id uuid,
  p_open_id text,
  p_access_token text,
  p_refresh_token text,
  p_expires_at timestamptz,
  p_refresh_expires_at timestamptz,
  p_display_name text = null,
  p_avatar_url text = null,
  p_previous_refresh_token text = null
) -> jsonb
```

Waktu kedaluwarsa dihitung server dari respons TikTok. Token wajib tidak kosong, maksimal 16.384 karakter, dan kedua waktu kedaluwarsa wajib di masa depan. Token disimpan sebagai satu payload Vault per koneksi; accounts hanya memuat reference dan metadata.

Pada callback/reconnect, p_previous_refresh_token null. Pada refresh, kirim refresh token lama yang digunakan untuk memanggil TikTok. Fungsi menolak hasil refresh yang terlambat apabila token sudah diganti atau koneksi sudah diputus. Jika mendapat PT409, muat ulang state; jangan menimpa token yang lebih baru.

Contoh hasil aman (UUID dan waktu di bawah ilustrasi):

```json
{
  "id": "00000000-0000-4000-8000-000000000001",
  "status": "connected",
  "display_name": "Kedai Madura",
  "avatar_url": null,
  "expires_at": "2026-11-25T12:00:00Z",
  "has_token": true
}
```

### Membaca token — hanya server

```sql
select nobnob_tiktok.read_tokens($1::uuid) as tokens;
```

Hasil internal memuat access_token, refresh_token, refresh_expires_at, open_id, dan expires_at. Tidak memuat reference Vault. Hasil ini TIDAK boleh diteruskan ke UI, log, analytics, atau cache browser. Access token yang sudah kedaluwarsa tetap dapat dibaca agar server dapat menjalankan refresh; server harus memeriksa expires_at dan refresh_expires_at sebelum penggunaan.

Alur uji koneksi: guard sesi -> read_tokens(user.id) lewat koneksi khusus -> refresh bila perlu -> request resmi TikTok -> petakan hasil ke status aman. Respons UI yang direncanakan cukup metadata akun dan status seperti has_token; has_api_key tetap untuk pengaturan AI. Contoh respons API rencana:

```json
{ "data": { "status": "connected", "has_token": true }, "meta": {} }
```

Tidak ada endpoint baru pada perubahan SQL ini. GET /api/accounts/tiktok dan operasi OAuth/tes koneksi tetap perlu diimplementasikan Novan. Jangan menganggap contoh respons sebagai API yang sudah aktif.

### Disconnect dan penghapusan rahasia lokal

```sql
select nobnob_tiktok.disconnect($1::uuid) as result;
```

```json
{ "status": "disconnected", "has_token": false }
```

Disconnect mengosongkan reference, expiry dan sync_state, menghapus secret Vault terkait, serta mempertahankan baris accounts dan seluruh Post. Pemanggilan berulang aman. Ini penghapusan token lokal; pencabutan izin/token pada TikTok memerlukan request provider tersendiri di backend saat integrasi OAuth dikerjakan.

### Error

- PT422: parameter token tidak valid.
- PT409: profil belum tersedia, koneksi belum aktif/berubah, identitas tidak cocok, atau konflik koneksi.
- PT503: secret terkait hilang/tidak tersedia.
- 42501: caller tidak memiliki izin SQL.

Route Handler nantinya memetakan error ke format {error:{code,message}} aplikasi. Jangan mengembalikan detail driver/SQL yang mungkin mengandung token.

## Contoh pemanggilan dari kode server

Contoh berikut merupakan pola integrasi untuk Novan, **bukan helper yang sudah tersedia di aplikasi**. tiktokDb adalah pool PostgreSQL khusus server yang perlu dibuat memakai TIKTOK_DATABASE_URL; ia bukan client supabase-js bersesi.

```js
// Hanya untuk modul server. user.id berasal dari requireUser().
async function readTikTokTokens(tiktokDb, userId) {
  const { rows } = await tiktokDb.query(
    "select nobnob_tiktok.read_tokens($1::uuid) as tokens",
    [userId],
  );
  return rows[0].tokens; // Pemakai fungsi ini harus tetap berada di server.
}
```

Contoh penyimpanan menggunakan parameter terikat:

```js
const { user } = await requireUser();
const { rows } = await tiktokDb.query(
  `select nobnob_tiktok.save_tokens(
    $1::uuid, $2::text, $3::text, $4::text,
    $5::timestamptz, $6::timestamptz,
    $7::text, $8::text, $9::text
  ) as account`,
  [
    user.id,
    verifiedTikTok.openId,
    verifiedTikTok.accessToken,
    verifiedTikTok.refreshToken,
    verifiedTikTok.expiresAt,
    verifiedTikTok.refreshExpiresAt,
    verifiedTikTok.displayName ?? null,
    verifiedTikTok.avatarUrl ?? null,
    previousRefreshToken ?? null,
  ],
);
// Hasil save_tokens sudah berupa metadata aman; bukan hasil read_tokens.
return success(rows[0].account);
```

verifiedTikTok pada contoh adalah hasil pertukaran OAuth/refresh yang diverifikasi server, bukan request body browser. previousRefreshToken null untuk callback awal/reconnect; pada refresh gunakan token lama yang baru dipakai menghubungi TikTok.

Fungsi SQL mengembalikan JSON mentah. Pembungkus { data, meta } hanya dibuat Route Handler melalui success(). Jangan melakukan return success(tokens), menyebarkan objek tokens ke respons, ataupun mencatatnya ke log. Pada jalur uji koneksi, baca token hanya untuk memanggil TikTok dan kembalikan hasil pengecekan yang dipilih secara eksplisit.

Tidak perlu menerima API key TikTok per pengguna pada halaman Accounts. Pengguna mengotorisasi akun melalui OAuth; credential aplikasi TikTok milik NobNob, jika diperlukan produk yang dipilih, juga tetap menjadi konfigurasi server terpisah.

## Checklist serah terima

- [ ] Mada mengonfirmasi project/environment tujuan dan migrasi terbaru berhasil sampai COMMIT.
- [ ] Role backend aktif tanpa SUPERUSER/BYPASSRLS/membership ke role lain.
- [ ] TIKTOK_DATABASE_URL tersedia hanya pada environment server yang memerlukan akses.
- [ ] Novan memakai koneksi PostgreSQL khusus; tidak memanggil read_tokens melalui RPC browser.
- [ ] Guard server menentukan UUID pemilik dan memeriksa onboarding.
- [ ] Akses browser ke reference/token/fungsi privat ditolak.
- [ ] Save, refresh, konflik, disconnect dan pengulangan diuji pada akun uji.
- [ ] Respons UI, log dan network browser tidak memuat token atau reference Vault.
- [ ] Hasil pengujian staging dicatat tanpa menyertakan credential/token.

## Pemeriksaan staging tanpa membaca secret

```sql
select extname from pg_extension where extname = 'supabase_vault';

select rolname, rolcanlogin, rolsuper, rolcreaterole, rolcreatedb, rolbypassrls
from pg_roles where rolname = 'nobnob_tiktok_backend';

select
  has_schema_privilege('authenticated', 'nobnob_tiktok', 'USAGE') as browser_schema,
  has_function_privilege('authenticated', 'nobnob_tiktok.read_tokens(uuid)', 'EXECUTE') as browser_read,
  has_function_privilege('nobnob_tiktok_backend', 'nobnob_tiktok.read_tokens(uuid)', 'EXECUTE') as backend_read,
  has_table_privilege('nobnob_tiktok_backend', 'vault.decrypted_secrets', 'SELECT') as backend_direct_vault;

select pg_has_role('authenticated', 'nobnob_tiktok_backend', 'MEMBER') as browser_member;
```

Hasil yang diharapkan: ekstensi tersedia; superuser/createrole/createdb/bypassrls false; browser_schema/browser_read/browser_member/backend_direct_vault false; backend_read true. rolcanlogin false sebelum aktivasi credential dan true setelah langkah aktivasi.

Tes staging berikutnya memakai parameter dari backend dan akun uji sendiri: simpan -> baca di server tanpa log -> refresh -> disconnect -> pastikan baca ditolak. Uji juga dua pemilik, akses REST/RPC browser ditolak, serta kegagalan token yang tidak menjadi respons sukses. Jangan mencetak vault.decrypted_secrets ke terminal atau membagikan screenshot hasil token.

## Pengujian lokal dan keterbatasan

Perintah: node --test tests/tiktok-vault.test.mjs.

PGlite memakai pengganti kontrak Vault di database terisolasi untuk menguji SQL, izin, dua pemilik, refresh yang terlambat, reconnect, disconnect idempoten, secret hilang, dan rollback transaksi. Pengganti tersebut hanya ada di tests yang diabaikan Git; tidak digunakan pada migrasi produksi.

Pengujian ini tidak membuktikan pemasangan ekstensi/enkripsi Vault di Supabase. Docker lokal belum aktif saat pengerjaan, sehingga ekstensi Vault asli belum diuji. Status S1-10 belum dapat dinyatakan selesai diterapkan sampai Mada menjalankan migrasi, mengaktifkan credential backend, dan tes staging lulus.

Sumber: [Supabase Vault](https://supabase.com/docs/guides/database/vault), [Database Functions](https://supabase.com/docs/guides/database/functions), [Postgres Roles](https://supabase.com/docs/guides/database/postgres/roles).

### Koreksi izin internal Vault

Jika versi awal migrasi gagal dengan permission denied for function _crypto_aead_det_noncegen saat pemasangan, jalankan ROLLBACK; kemudian jalankan ulang seluruh file migrasi yang sudah diperbarui. Penyebabnya adalah REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA vault pada versi awal. Versi yang dikoreksi tidak mengubah ACL extension, hanya mengatur schema/fungsi NobNob dan memeriksa izin baca Vault. Jangan memberikan EXECUTE fungsi kriptografi internal ke browser/backend sebagai solusi.
