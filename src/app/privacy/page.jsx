import Link from "next/link";
import LegalPage from "@/components/LegalPage";

export const metadata = {
  title: "Kebijakan Privasi | NobNob",
  description:
    "Kebijakan NobNob tentang pengumpulan, penggunaan, penyimpanan, dan perlindungan data pribadi serta hak pengguna.",
};

const sections = [
  {
    id: "pengelola",
    title: "Pengelola dan cakupan kebijakan",
    content: (
      <>
        <p>
          Tim NobNob mengelola layanan NobNob untuk membantu pelaku UMKM
          merencanakan dan mengelola konten media sosial. Kebijakan ini
          menjelaskan bagaimana kami memperlakukan data pribadi dan informasi
          usaha ketika Anda menggunakan layanan kami.
        </p>
        <p>
          Kebijakan ini berlaku bersama{" "}
          <Link href="/terms">Syarat & Ketentuan</Link>. Untuk pertanyaan atau
          permintaan terkait privasi, hubungi{" "}
          <a href="mailto:nobnob@madaputra.my.id">nobnob@madaputra.my.id</a>.
        </p>
      </>
    ),
  },
  {
    id: "data",
    title: "Informasi yang kami kumpulkan",
    content: (
      <>
        <ul>
          <li>
            <strong>Informasi akun:</strong> alamat email serta nama dan foto
            profil yang diberikan Google sesuai izin Anda ketika masuk. Kami
            tidak meminta atau menerima kata sandi akun Google Anda.
          </li>
          <li>
            <strong>Informasi usaha:</strong> nama usaha, deskripsi, dan
            preferensi konten yang Anda berikan.
          </li>
          <li>
            <strong>Materi konten:</strong> judul, konsep, script, durasi,
            caption, hashtag, jadwal, status unggahan, dan tautan postingan yang
            Anda masukkan.
          </li>
          <li>
            <strong>Informasi postingan publik:</strong> keterangan, tanggal
            unggah, gambar sampul, dan statistik interaksi yang tersedia ketika
            Anda meminta informasi postingan TikTok.
          </li>
          <li>
            <strong>Komunikasi:</strong> informasi yang Anda sampaikan ketika
            menghubungi kami untuk bantuan, pertanyaan, atau permintaan terkait
            data.
          </li>
          <li>
            <strong>Informasi penggunaan:</strong> informasi akses dan perangkat
            yang diperlukan untuk mengoperasikan layanan, menjaga keamanan,
            serta menangani gangguan.
          </li>
        </ul>
        <p>
          Jangan memasukkan data pribadi pelanggan, informasi pembayaran, kata
          sandi, atau informasi sensitif lain yang tidak diperlukan untuk
          pengelolaan konten usaha.
        </p>
      </>
    ),
  },
  {
    id: "tujuan",
    title: "Tujuan penggunaan informasi",
    content: (
      <>
        <p>
          Kami menggunakan informasi untuk menyediakan layanan yang Anda minta,
          mengenali akun Anda, menyimpan profil usaha dan materi konten,
          menampilkan informasi postingan, serta membantu Anda mengatur rencana
          unggahan.
        </p>
        <p>
          Informasi juga digunakan untuk memberikan dukungan, menangani
          permintaan terkait data, mencegah penyalahgunaan, menjaga keamanan
          layanan, dan memenuhi kewajiban hukum yang berlaku.
        </p>
        <p>
          Kami membatasi penggunaan informasi pada tujuan yang dijelaskan dalam
          kebijakan ini. Apabila penggunaan baru memerlukan persetujuan atau
          izin tambahan, kami akan memintanya sebelum penggunaan tersebut
          dilakukan.
        </p>
      </>
    ),
  },
  {
    id: "kerahasiaan",
    title: "Kerahasiaan informasi usaha",
    content: (
      <>
        <p>
          Profil usaha dan materi konten yang disimpan di NobNob tidak
          dipublikasikan kepada pengguna lain. Setiap akun digunakan untuk
          mengelola satu usaha; berbagi akses dengan anggota lain belum
          tersedia.
        </p>
        <p>
          Kami tidak menjual data pribadi atau materi usaha Anda. Tim NobNob
          dapat menangani informasi sejauh diperlukan untuk dukungan,
          pengoperasian layanan, keamanan, atau pemenuhan kewajiban hukum.
        </p>
      </>
    ),
  },
  {
    id: "tiktok",
    title: "Informasi dari TikTok",
    content: (
      <>
        <p>
          Ketika Anda memberikan tautan postingan dan meminta informasinya,
          NobNob dapat memperoleh informasi yang tersedia secara publik pada
          TikTok. Tautan yang Anda tambahkan ke Post dapat disimpan bersama
          materi konten Anda. Informasi dan statistik yang ditampilkan saat
          pengambilan belum menjadi arsip permanen di NobNob.
        </p>
        <p>
          Ketersediaan informasi mengikuti pengaturan privasi dan kebijakan
          TikTok. NobNob tidak meminta kata sandi TikTok dan tidak memberikan
          akses ke postingan privat melalui tautan publik.
        </p>
        <p>
          Jika fitur koneksi tersedia untuk akun Anda, Anda dapat memberikan izin
          melalui TikTok agar NobNob membaca nama, foto profil, video publik, dan
          statistiknya untuk pemantauan serta penyusunan histori performa.
          Informasi koneksi yang diperlukan disimpan dengan perlindungan dan
          akses terbatas. Anda dapat memutus koneksi melalui NobNob dan mencabut
          izin melalui pengaturan TikTok. Setelah koneksi diputus, NobNob berhenti
          menggunakan akses dari koneksi tersebut.
          Pengujian koneksi dilakukan secara terbatas; ketersediaan mengikuti
          izin TikTok. Memutus koneksi tidak menghapus Post di NobNob maupun
          postingan asli di TikTok.
        </p>
      </>
    ),
  },
  {
    id: "ai",
    title: "Percakapan dan penggunaan AI",
    content: (
      <>
        <p>
          AI Studio menyimpan pesan yang Anda kirim, judul percakapan, dan waktu
          percakapan pada akun Anda agar dapat dibuka kembali. Anda dapat
          mengganti judul percakapan. Ketikan yang belum dikirim hanya tersedia
          sementara selama halaman digunakan dan tidak menjadi riwayat
          tersimpan.
        </p>
        <p>
          Ketika AI Studio aktif, penyedia AI memproses pesan Anda, riwayat
          percakapan yang relevan, profil usaha, dan informasi konten untuk
          menghasilkan jawaban. Saat Anda meminta prediksi, layanan prediksi
          memproses informasi rencana unggahan dan ringkasan statistik video
          akun TikTok yang Anda hubungkan.
        </p>
        <p>
          Data usaha pengguna lain tidak digunakan sebagai bahan percakapan
          Anda.
        </p>
      </>
    ),
  },
  {
    id: "penyedia",
    title: "Pembagian informasi dengan pihak lain",
    content: (
      <>
        <p>
          Kami menggunakan penyedia layanan untuk menjalankan NobNob. Informasi
          dapat diproses oleh pihak berikut sesuai kebutuhan layanan:
        </p>
        <ul>
          <li>
            <strong>Google,</strong> untuk proses masuk menggunakan akun Google.
            Lihat{" "}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
            >
              Kebijakan Privasi Google
            </a>
            .
          </li>
          <li>
            <strong>Supabase,</strong> untuk layanan akun dan penyimpanan
            informasi aplikasi. Lihat{" "}
            <a
              href="https://supabase.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
            >
              Kebijakan Privasi Supabase
            </a>
            .
          </li>
          <li>
            <strong>TikTok,</strong> ketika Anda meminta informasi postingan
            dari layanannya. Lihat{" "}
            <a
              href="https://www.tiktok.com/legal/page/row/privacy-policy/en"
              target="_blank"
              rel="noopener noreferrer"
            >
              Kebijakan Privasi TikTok
            </a>
            .
          </li>
          <li>
            <strong>Penyedia hosting,</strong> untuk menyajikan situs dan
            menjaga operasional layanan.
          </li>
        </ul>
        <p>
          Kami dapat mengungkapkan informasi apabila diwajibkan oleh hukum atau
          permintaan yang sah dari pihak berwenang, dengan membatasi
          pengungkapan pada informasi yang diperlukan.
        </p>
        <p>
          Penyedia tersebut dapat memproses informasi di negara lain. Lokasi dan
          perlakuan informasi mengikuti layanan serta kebijakan masing-masing
          penyedia; kami tidak menjanjikan seluruh informasi disimpan di
          Indonesia.
        </p>
      </>
    ),
  },
  {
    id: "cookie",
    title: "Cookie dan pilihan pengguna",
    content: (
      <>
        <p>
          NobNob menggunakan cookie yang diperlukan agar Anda dapat masuk dan
          tetap menggunakan akun dengan aman. Membatasi cookie tersebut melalui
          pengaturan browser dapat menyebabkan sebagian layanan tidak berfungsi.
        </p>
        <p>
          Pilihan bahasa dapat diingat pada browser agar tetap digunakan saat
          Anda membuka kembali halaman kebijakan.
        </p>
        <p>
          Anda dapat memilih informasi usaha dan materi konten yang dimasukkan.
          Anda juga dapat berhenti menggunakan layanan atau keluar dari akun.
          Keluar dari akun tidak menghapus informasi yang sudah Anda simpan.
        </p>
      </>
    ),
  },
  {
    id: "penyimpanan",
    title: "Penyimpanan dan perlindungan informasi",
    content: (
      <>
        <p>
          Kami menyimpan informasi selama diperlukan untuk menyediakan layanan,
          menangani permintaan pengguna, menjaga keamanan, atau memenuhi
          kewajiban hukum yang berlaku. Lama penyimpanan dapat berbeda
          berdasarkan jenis informasi dan tujuan penggunaannya. Saat ini belum
          ada jangka penghapusan otomatis yang sama untuk seluruh informasi.
        </p>
        <p>
          Kami menerapkan pembatasan akses dan langkah pengamanan untuk
          melindungi informasi dari akses atau penggunaan tanpa izin. Meskipun
          demikian, tidak ada layanan yang dapat menjamin keamanan sepenuhnya.
          Jagalah keamanan akun dan perangkat Anda serta segera laporkan dugaan
          penyalahgunaan.
        </p>
        <p>
          Penghapusan informasi dari layanan aktif tidak selalu langsung
          menghapus salinan cadangan atau catatan yang masih perlu disimpan oleh
          penyedia untuk tujuan yang sah.
        </p>
      </>
    ),
  },
  {
    id: "permintaan",
    title: "Hak dan permintaan terkait data pribadi",
    content: (
      <>
        <p>
          Anda dapat menghubungi kami untuk meminta penjelasan tentang
          pengolahan data pribadi, akses atau salinan data Anda, perbaikan
          informasi yang tidak tepat, pembatasan atau penghentian penggunaan,
          serta penghapusan data atau akun. Anda juga dapat menarik persetujuan
          apabila pengolahan tertentu bergantung pada persetujuan Anda.
          Permintaan ditangani sesuai hak dan kewajiban yang berlaku.
        </p>
        <p>
          Kirim permintaan ke{" "}
          <a href="mailto:nobnob@madaputra.my.id">nobnob@madaputra.my.id</a>,
          sebaiknya menggunakan email akun yang terdaftar, dengan penjelasan
          permintaan Anda. Jangan menyertakan kata sandi atau informasi rahasia
          lainnya. Kami dapat meminta informasi tambahan yang diperlukan untuk
          memastikan identitas dan kewenangan pemohon.
        </p>
        <p>
          Kami akan memberikan penjelasan mengenai tindak lanjut dan pembatasan
          yang berlaku. Sebagian informasi mungkin perlu dipertahankan untuk
          memenuhi kewajiban hukum atau menangani sengketa. Permintaan atas akun
          Google dan postingan TikTok asli perlu disampaikan kepada platform
          yang bersangkutan.
        </p>
      </>
    ),
  },
  {
    id: "perubahan",
    title: "Perubahan kebijakan",
    content: (
      <>
        <p>
          Kami dapat memperbarui kebijakan ini ketika layanan atau cara
          pengolahan informasi berubah. Tanggal pembaruan ditampilkan pada
          halaman ini. Perubahan penting akan diinformasikan melalui layanan
          atau kontak yang tersedia; persetujuan baru akan diminta jika
          diperlukan.
        </p>
      </>
    ),
  },
  {
    id: "kontak",
    title: "Kontak privasi",
    content: (
      <>
        <p>
          Pengelola: <strong>Tim NobNob</strong>.
        </p>
        <p>
          Pertanyaan, keluhan, dan permintaan terkait privasi dapat dikirim ke{" "}
          <a href="mailto:nobnob@madaputra.my.id">nobnob@madaputra.my.id</a>.
        </p>
      </>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Kebijakan Privasi"
      description="Cara kami mengumpulkan, menggunakan, menyimpan, dan melindungi informasi Anda, serta pilihan dan hak Anda atas informasi tersebut."
      current="privacy"
      sections={sections}
    />
  );
}
