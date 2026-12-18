# Analytics

Analytics menampilkan tayangan, suka, komentar, dan bagikan dari Post **Sudah Upload** yang sudah ditautkan ke video TikTok. Pilih **7 Hari**, **30 Hari**, atau **Rentang Khusus**. Untuk memeriksa sebuah video, pilih periode yang memuat tanggal publikasinya dalam WIB.

## Membaca hasil

- Kartu merangkum metrik video yang masuk periode terpilih. Grafik mengelompokkan metrik terkini berdasarkan **tanggal publikasi video**. Peringkat konten mengurutkan video tertaut menurut metrik yang dipilih.
- Metrik berasal dari TikTok Display API. Nilai nol menunjukkan metrik tersedia dengan nilai nol. Metrik yang belum tersedia tetap kosong. Video tanpa tanggal publikasi yang valid tidak masuk agregasi periode.
- Ringkasan performa di [Dashboard](dashboard.md) memakai layanan yang sama. Perubahan metrik antarwaktu memerlukan histori pengukuran tersendiri.

## Endpoint dan implementasi

| Bagian | Cara kerja | Rujukan |
| --- | --- | --- |
| Permintaan | `GET /api/analytics` menerima `period=7d`, `30d`, atau `custom`. Untuk `custom`, isi `from` dan `to` dalam format `YYYY-MM-DD` dengan rentang maksimal 90 hari. Periode awal adalah 30 hari. | [Route](../../src/app/api/analytics/route.js) · [Validasi permintaan](../../src/utils/analytics/service.js) |
| Akses data | Server mengambil Post tertaut milik pengguna dari sesi dan menggabungkan metrik TikTok berdasarkan ID video. | [Layanan Analytics](../../src/utils/analytics/service.js) · [Accounts TikTok](accounts-tiktok-history.md) |
| Agregasi | Layanan mengelompokkan metrik dalam WIB untuk membentuk total, grafik per tanggal publikasi, dan peringkat. | [Agregasi](../../src/utils/analytics/aggregation.js) · [Waktu WIB](../../src/utils/time/wib.js) |
| Antarmuka | Halaman menyediakan filter periode, keadaan memuat, ringkasan metrik, grafik, dan peringkat. | [Antarmuka Analytics](../../src/components/analytics/AnalyticsWorkspace.jsx) |

## Data aktual dan simulasi

Endpoint memakai `source=live` secara default. Saat `source=simulation` diminta, endpoint memakai [fixture Analytics](../../src/utils/analytics/fixtures/analytics-simulation.json) dan menandai respons dengan `meta.isSimulation`. Untuk bukti statistik aktual, gunakan akun TikTok yang terhubung dengan Post yang sudah tertaut.

## Verifikasi Capstone

| Skenario | Hasil yang diperiksa |
| --- | --- |
| Video tertaut masuk periode | Video muncul saat tanggal publikasinya masuk rentang dan keluar dari agregasi saat filter dipindah ke periode lain. |
| Metrik nol dan belum tersedia | Nilai nol tetap terlihat sebagai angka. Metrik yang belum diperoleh tampil kosong. |
| Periode kosong | Halaman menunjukkan bahwa belum ada video tertaut yang dipublikasikan pada rentang itu. |
| Rentang khusus tidak valid | Endpoint menolak input dan antarmuka menampilkan pesan yang dapat ditindaklanjuti. |
| Mode simulasi | Respons memakai contoh data dan menandai sumbernya sebagai simulasi. |

Catat akun, periode, sumber data dan versi aplikasi pada bukti yang ditautkan ke [status akhir](capstone-status-akhir.md) dan [checklist teknis](capstone-checklist-teknis.md). [Riwayat kontrak dan payload sprint Analytics](https://github.com/NobNobAI/nobnob-ai/blob/46d9ac4bf36da1adc7a389bd624c5ebf7d31ae98/docs/features/s2-07-analytics.md).

## Bukti uji Dashboard dan Analytics

Uji lokal pada 17 Desember 2026 menggunakan kode fitur commit `002bb7e`. Kode terkait Dashboard dan Analytics sama dengan `main` (`2c6d556`) yang diperiksa saat uji. Statistik TikTok di tes berasal dari fixture yang mengikuti bentuk respons Display API.

```sh
node --test tests/dashboard.test.mjs tests/analytics-dashboard.test.mjs
```

**Hasil:** 16 lulus, 0 gagal. Dashboard mencakup sembilan tes dan Analytics mencakup tujuh tes. Perintah berlaku pada checkout tim yang memuat suite tes lokal.

| Skenario | Hasil yang terverifikasi |
| --- | --- |
| Saring pemilik, status, dan tautan video | Layanan membatasi query pada pemilik sesi, status Sudah Upload, dan tautan TikTok. Fixture dua halaman memuat 501 Post tertaut dengan total 501 tayangan. |
| Dasar pengelompokan periode | Timestamp publikasi asli dikonversi ke WIB. Video tanpa tanggal publikasi yang valid dikeluarkan dari agregasi periode. |
| Nilai nol dan metrik kosong | Respons fixture dengan 200 tayangan dan 0 suka mempertahankan kedua angka. Komentar yang tidak tersedia tetap `null`. |
| Gagal membaca halaman lanjutan | Layanan mengembalikan kegagalan 503 ketika halaman kedua gagal, sehingga total terpotong tidak ditampilkan sebagai total lengkap. |
| Periode dan ringkasan bersama | Query key cocok untuk pemilik dan periode yang sama, serta berbeda saat pemilik atau periode berubah. Tes Dashboard juga memeriksa batas hari WIB dan agenda mendatang atau terlewat. |

### Cakupan terhadap Project Plan

Project Plan menetapkan Dashboard dan Analytics sebagai fitur wajib dengan indikator video tertaut, total terkini, serta perubahan berdasarkan snapshot. Implementasi yang diuji memenuhi bagian ringkasan, agenda, dan metrik terkini dari video tertaut. Grafik mengelompokkan **nilai terkini berdasarkan tanggal publikasi video**. [Route Analytics](../../src/app/api/analytics/route.js) mengambil metrik melalui layanan Accounts dan [agregasi](../../src/utils/analytics/aggregation.js) mengolahnya untuk periode terpilih.

Cakupan akhir yang digunakan tim adalah **metrik terkini video tertaut**. Laporan dibentuk saat diminta dengan data TikTok Display API, dan backend dapat menggunakan cache sementara yang masih segar. NobNob tidak menyimpan rangkaian snapshot statistik untuk menghitung selisih antar-pengambilan. Perbedaan ini dicatat terhadap Project Plan internal. Bagi mitra, hasil yang terlihat adalah jumlah tayangan, suka, komentar, dan bagikan terkini dari video tertaut. Komunikasi sebelumnya kepada PIC tidak membahas mekanisme pengambilan data. Statistik pada uji lokal di atas berasal dari fixture.

## Bukti uji Analytics pada deployment

Pada 17 Desember 2026, pengujian melalui Chrome di `nobnob.vercel.app` memakai video publik yang sebelumnya ditautkan ke Post **Uji Capstone — Penautan TikTok Produksi**. Tanggal publikasi aktual video adalah **27 Desember 2025 pukul 22.38 WIB**. [Bukti penautan pada deployment](accounts-tiktok-history.md#bukti-uji-tandai-sudah-upload-pada-deployment).

1. Buka Analytics dan pilih **Rentang Khusus**.
2. Isi **Dari** dan **Sampai** dengan **27 Desember 2025**, lalu pilih **Terapkan**.
3. Ringkasan menampilkan statistik lengkap untuk **1 video tertaut**. Peringkat Konten menampilkan tepat satu baris dengan judul Post uji dan tanggal publikasi yang sama dengan detail Post.

| Metrik | Nilai saat pengujian |
| --- | ---: |
| Views | 413 |
| Likes | 9 |
| Comments | 0 |
| Shares | 1 |

Nilai **0 komentar** tampil sebagai angka yang tersedia. Grafik menampilkan **413 tayangan dari satu video** pada tanggal publikasi tersebut. Angka mencerminkan metrik yang tersedia saat uji, sesuai cakupan statistik terkini video tertaut.

![Analytics menampilkan Rentang Khusus 27 Desember 2025 serta 413 views, 9 likes, 0 comments, dan 1 share](bukti/analytics/metrik-rentang-27-desember-2025.jpg)

![Peringkat Konten menampilkan Post uji tertaut dengan metrik 413 views, 9 likes, 0 comments, dan 1 share](bukti/analytics/peringkat-post-uji-27-desember-2025.jpg)

## Referensi kontrak awal Analytics

Bagian di bawah mempertahankan contoh respons, struktur agregasi, dan catatan sprint untuk penelusuran. Gunakan kontrak pada bagian Endpoint dan implementasi di atas ketika memeriksa aplikasi saat ini.

## 1. Ringkasan Arsitektur & File

Implementasi backend dan modul agregasi murni untuk **S2-07 Analytics** (Wave 1) menyediakan:

1. **`src/utils/analytics/aggregation.js`** — Modul agregasi murni (zero side effects) yang dapat diimpor langsung oleh halaman/service **Analytics (`Cleo`, `S2-07`)** maupun **Dashboard (`Mada`, `S2-05`)** agar menghasilkan angka total, seri harian WIB, peringkat video tertaut, dan status cakupan yang identik pada rentang tanggal yang sama.
2. **`src/utils/analytics/service.js`** — Parser query WIB (`parseAnalyticsQuery`), builder data simulasi deterministik (`buildSimulationAnalyticsItems`), dan service terisolasi pemilik (`createAnalyticsService(supabase, userId, { fetchLiveMetrics })`) dengan filter eksplisit `.eq("user_id", userId)` di samping RLS PostgreSQL.
3. **`src/app/api/analytics/route.js`** — Route Handler `GET /api/analytics` menggunakan `await connection()`, `requireUser()`, `success()`, dan `failure()` dengan header `Cache-Control: private, no-store`.
4. **`src/utils/analytics/analyticsApi.js`** — Helper fetch klien `analyticsRequest(params, { signal })` yang kompatibel dengan `WorkspaceQueryProvider` dan `queryKeys.analytics` (`[userId, "analytics"]`).
5. **`tests/analytics.test.mjs`** — Suite pengujian `node:test` untuk konversi angka/null, batas tengah malam WIB, agregasi `totals` + `dailySeries` + `topPosts` + `coverage`, deduplikasi `videoId`, scoping `user_id`, validasi query `422`, dan pemisahan `source=live` vs `source=simulation`.

---

## 2. Kontrak Fungsi Agregasi Bersama (`src/utils/analytics/aggregation.js`)

Dirancang untuk diimpor langsung oleh **Dashboard (`S2-05` Mada)** maupun **Analytics UI (`S2-07` Cleo)**:

```js
import {
  CORE_METRIC_KEYS,
  extractTikTokVideoId,
  toSafeMetricNumber,
  resolveVideoMetricsStatus,
  normalizeLinkedVideoRecord,
  deduplicateAnalyticsItems,
  filterAnalyticsItemsByUploadDate,
  resolveAnalyticsPeriodRange,
  buildContinuousDailySeries,
  sortTopAnalyticsPosts,
  aggregateLinkedVideoStats,
} from "@/utils/analytics/aggregation";
```

### Tanda Tangan Fungsi Utama

- **`toSafeMetricNumber(val)`**
  - Menerima `number | string | null | undefined`.
  - Mengembalikan integer aman `>= 0` (mendukung angka string dari `src/lib/tiktok/parser.mjs` seperti `"12400"` atau `"0"`).
  - Mempertahankan `0` dan `"0"` sebagai angka sah `0` (`0 !== null` sesuai `S1-07`).
  - Mengembalikan `null` untuk `null`, `undefined`, string kosong, boolean, angka negatif, pecahan, `NaN`, atau integer di luar `Number.MAX_SAFE_INTEGER`.

- **`normalizeLinkedVideoRecord(post, liveVideoMetrics = null)`**
  - Menggabungkan baris `public.posts` (berstatus `uploaded` dan memiliki `video_url`) dengan payload metrik TikTok opsional menjadi bentuk terstandar:
    ```json
    {
      "postId": "22222222-2222-4222-8222-222222222222",
      "title": "Review Menu Baru Kopi Susu",
      "status": "uploaded",
      "statusLabel": "Sudah Upload",
      "href": "/dashboard/posts/22222222-2222-4222-8222-222222222222",
      "videoId": "7438291045678901234",
      "videoUrl": "https://www.tiktok.com/@kedainobnob/video/7438291045678901234",
      "uploadedAt": "2026-11-18T19:00:00+07:00",
      "uploadDateWib": "2026-11-18",
      "uploadDateLabelId": "Rabu, 18 Nov 2026",
      "metrics": {
        "views": 12400,
        "likes": 850,
        "comments": 42,
        "shares": 19,
        "durationSeconds": 60
      },
      "metricsStatus": "available"
    }
    ```
  - `videoId` selalu bertipe `string` (ID 64-bit TikTok).
  - `metricsStatus` bernilai `"available"` (4 metrik inti tersedia), `"partial"` (1–3 metrik inti tersedia), atau `"unavailable"` (keempat metrik inti `null`).

- **`filterAnalyticsItemsByUploadDate(items, { from, to })`**
  - Menyaring item secara ketat berdasarkan **tanggal unggah WIB** (`uploadDateWib` berada di dalam `[from, to]` inklusif).

- **`aggregateLinkedVideoStats(items, { period, from, to, now })`**
  - Melakukan deduplikasi `videoId`, memfilter berdasarkan tanggal unggah WIB `[from, to]`, dan mengembalikan:
    - `period`: `{ period, from, to, fromWib, toWib, daysCount, timezone: "Asia/Jakarta" }`
    - `totals`: `{ linkedPostsCount, postsWithMetricsCount, views, likes, comments, shares }`
      - **Semantik `null` vs `0`:** Untuk setiap metrik (`views`, `likes`, `comments`, `shares`), bila minimal 1 Post tertaut pada periode memiliki angka valid (`>= 0`), nilainya adalah hasil penjumlahan integer (termasuk `0` jika angkanya memang `0`). Bila 0 Post pada periode memiliki angka untuk metrik tersebut (`linkedPostsCount === 0` atau seluruhnya `null`), nilainya adalah `null` (bukan `0` palsu).
    - `dailySeries`: array berurutan per hari kalender WIB dari `from` s.d. `to` (`{ dateWib, labelId, shortLabelId, views, likes, comments, shares, uploadsCount, postsWithMetricsCount, hasMetrics }`).
    - `topPosts`: daftar Post tertaut pada periode yang telah diurutkan berdasarkan `views` menurun (tie-breaker: `likes`, `comments`, `shares`, `uploadedAt` terbaru, `videoId` menaik; angka `0` selalu di atas `null`), lengkap dengan `rank`, `status`, `statusLabel`, dan `href: "/dashboard/posts/[id]"`.
    - `coverage`:
      - `status`: `"complete" | "partial" | "unavailable" | "empty"`
      - `totalLinkedPostsCount`, `linkedPostsCount`, `postsWithMetricsCount`, `completePostsCount`, `partialPostsCount`, `unavailablePostsCount`, `excludedOutsidePeriodCount`, `unresolvedDateCount`, `isComplete`, `labelId`, dan `metrics` (rincian `value`, `status`, `availableCount`, `missingCount` per metrik).
    - `coverageStatus`: alias string langsung dari `coverage.status`.
    - `items`: daftar item ternormalisasi yang lolos filter periode.

---

## 3. Kontrak Endpoint `GET /api/analytics`

### Parameter Query

| Parameter | Nilai yang didukung | Default | Aturan validasi |
| --- | --- | --- | --- |
| `period` (atau alias `preset`) | `"7d"` \| `"30d"` \| `"custom"` | `"30d"` | `7d` = `todayWib - 6 hari` s.d. `todayWib` (7 hari WIB inklusif); `30d` = `todayWib - 29 hari` s.d. `todayWib` (30 hari WIB inklusif). |
| `from` | `YYYY-MM-DD` | Otomatis untuk `7d`/`30d` | Wajib diisi dan valid saat `period=custom`. |
| `to` | `YYYY-MM-DD` | Otomatis untuk `7d`/`30d` | Wajib diisi dan valid saat `period=custom`. Wajib `from <= to` dan rentang maksimal `90` hari (`MAX_ANALYTICS_RANGE_DAYS`). |
| `source` | `"live"` \| `"simulation"` | `"live"` | `"live"` membaca `public.posts` milik pengguna sesi (`user_id = user.id`, `status = 'uploaded'`, `video_url IS NOT NULL`). `"simulation"` memuat fixture deterministik `S1-07` untuk pratinjau UI dengan penanda eksplisit `meta.isSimulation = true`. |

### Pemisahan Data Nyata vs Simulasi (`S2-11` & `S1-07`)

- **`source=live` (default):**
  - Membaca Post tertaut nyata milik pengguna dari tabel `public.posts`.
  - Apabila adapter sinkronisasi TikTok Novan (`S2-10`) belum terhubung (`fetchLiveMetrics` belum disuplai), endpoint **tidak mengarang angka palsu**: Post nyata pengguna dikembalikan dengan `metricsStatus: "unavailable"`, nilai metrik `null`, dan `meta.dataSource = "pending_sync"` (atau `"empty"` bila pengguna belum memiliki Post berstatus `uploaded`).
  - Apabila `fetchLiveMetrics` tersedia, metrik nyata digabungkan berdasarkan `videoId` dan `meta.dataSource = "tiktok_live"`.
- **`source=simulation`:**
  - Hanya aktif bila diminta secara eksplisit (`?source=simulation`).
  - Memuat item simulasi dari `src/utils/analytics/fixtures/analytics-simulation.json`, memfilternya sesuai rentang WIB `[from, to]` yang diminta, serta menandai `meta.dataSource = "simulation"`, `meta.isSimulation = true`, dan `meta.notice` berbahasa Indonesia.

### Contoh Respons Sukses (`200 OK`, `Cache-Control: private, no-store`)

```json
{
  "data": {
    "period": {
      "period": "7d",
      "from": "2026-11-13",
      "to": "2026-11-19",
      "fromWib": "2026-11-13",
      "toWib": "2026-11-19",
      "daysCount": 7,
      "timezone": "Asia/Jakarta"
    },
    "totals": {
      "linkedPostsCount": 3,
      "postsWithMetricsCount": 3,
      "views": 12700,
      "likes": 850,
      "comments": 42,
      "shares": 19
    },
    "dailySeries": [
      {
        "dateWib": "2026-11-13",
        "labelId": "Jumat, 13 Nov 2026",
        "shortLabelId": "13 Nov",
        "views": 0,
        "likes": 0,
        "comments": 0,
        "shares": 0,
        "uploadsCount": 0,
        "postsWithMetricsCount": 0,
        "hasMetrics": true
      }
    ],
    "topPosts": [
      {
        "rank": 1,
        "postId": "22222222-2222-4222-8222-222222222222",
        "title": "Review Menu Baru Kopi Susu",
        "status": "uploaded",
        "statusLabel": "Sudah Upload",
        "href": "/dashboard/posts/22222222-2222-4222-8222-222222222222",
        "videoId": "7438291045678901234",
        "videoUrl": "https://www.tiktok.com/@kedainobnob/video/7438291045678901234",
        "uploadedAt": "2026-11-18T19:00:00+07:00",
        "uploadDateWib": "2026-11-18",
        "uploadDateLabelId": "Rabu, 18 Nov 2026",
        "metrics": {
          "views": 12400,
          "likes": 850,
          "comments": 42,
          "shares": 19,
          "durationSeconds": 60
        },
        "metricsStatus": "available"
      }
    ],
    "coverage": {
      "status": "partial",
      "state": "partial",
      "totalLinkedPostsCount": 4,
      "linkedPostsCount": 3,
      "postsWithMetricsCount": 3,
      "completePostsCount": 2,
      "partialPostsCount": 1,
      "unavailablePostsCount": 0,
      "excludedOutsidePeriodCount": 1,
      "unresolvedDateCount": 0,
      "isComplete": false,
      "labelId": "Statistik tersedia sebagian (3 dari 3 video tertaut)."
    },
    "coverageStatus": "partial",
    "items": []
  },
  "meta": {
    "timezone": "Asia/Jakarta",
    "period": "7d",
    "from_wib": "2026-11-13",
    "to_wib": "2026-11-19",
    "days_count": 7,
    "range_start": "2026-11-13T00:00:00+07:00",
    "range_end_exclusive": "2026-11-20T00:00:00+07:00",
    "source": "simulation",
    "dataSource": "simulation",
    "isSimulation": true,
    "fetchedAt": "2026-11-19T16:00:00+07:00",
    "notice": "Menampilkan data simulasi kontrak S1-07 untuk pratinjau UI. Data ini terpisah dari statistik akun TikTok nyata milik usaha Anda."
  }
}
```

### Contoh Respons Error (`422 Unprocessable Entity`)

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Parameter query analitik tidak valid.",
    "fields": {
      "from": "Parameter 'from' wajib diisi dengan format YYYY-MM-DD yang valid untuk rentang khusus.",
      "to": "Parameter 'to' wajib diisi dengan format YYYY-MM-DD yang valid untuk rentang khusus."
    }
  },
  "requestId": "c3b9f1d0-0000-4000-8000-000000000000"
}
```
