# Login, Onboarding, dan Profil Usaha

Pengelola masuk dengan akun Google dan melengkapi satu profil usaha sebelum memakai ruang kerja. Nama usaha wajib. Pengguna dapat memperbarui deskripsi serta preferensi konten melalui Settings.

## Rujukan implementasi

| Bagian | Yang diperiksa | File kode |
| --- | --- | --- |
| Login Google | Route login memulai otorisasi Supabase. Callback menyelesaikan sesi dan mengarahkan pengguna ke onboarding atau ruang kerja. | [Route login](../../src/app/api/auth/login/route.js) · [Callback Google](../../src/app/auth/callback/route.js) · [Layanan autentikasi](../../src/lib/auth/authService.js) |
| Onboarding dan Settings | Formulir memanggil API untuk membuat profil awal. Route profil menyimpan perubahan setelah pengguna masuk. | [Form onboarding](../../src/features/auth/OnboardingForm.jsx) · [Route onboarding](../../src/app/api/onboarding/route.js) · [Validasi profil](../../src/lib/auth/businessProfile.js) · [Route profil usaha](../../src/app/api/settings/business/route.js) |
| Akses ruang kerja | Guard API dan layout memakai sesi pengguna. Kebijakan PostgreSQL membatasi akses ke objek milik akun tersebut. | [Guard sesi](../../src/lib/auth/requireUser.js) · [Layout ruang kerja](../../src/app/dashboard/layout.jsx) · [Skema dan RLS](../../sql/nobnob_bootstrap.sql) |

Untuk bukti Capstone, demonstrasikan login akun baru hingga profil tersimpan. Uji dua akun jika ingin menunjukkan isolasi data. [Setup Google dan Supabase](../../README.md#supabase-dan-login-google) · [Status akhir Capstone](capstone-status-akhir.md).
