# Product requirements: Mocca Topup

## Ringkasan

Mocca Topup adalah toko digital untuk pembeli game di Indonesia. MVP berfokus pada topup Mobile Legends yang diproses otomatis melalui Digiflazz. Pembeli dapat memesan tanpa membuat akun dan melacak pesanan dengan nomor transaksi serta data verifikasi yang ditetapkan saat implementasi. Pengguna terdaftar dengan email terverifikasi dapat menggunakan MocCash. Toko juga menerima pesanan joki rank Mobile Legends yang diproses manual oleh admin.

Domain `moccatopup.com` dan VPS masih rencana. Dokumen ini menjelaskan produk yang akan dibangun, bukan layanan yang sudah beroperasi.

## Tujuan dan batas MVP

- Menyediakan pembelian topup Mobile Legends dengan alur ringkas dan status yang dapat diperiksa.
- Mendukung pembayaran melalui Midtrans dan MocCash untuk pengguna yang login.
- Memberi admin kendali atas katalog, margin/harga, promo, banner, pesanan, saldo, dan penanganan masalah.
- Menerima pesanan joki ML melalui alur manual yang terpisah dari Digiflazz.
- Menyiapkan dasar untuk menambah game lain setelah MVP.

Di luar MVP: integrasi otomatis joki, aplikasi mobile native, katalog banyak game saat peluncuran, serta pemulihan otomatis transaksi gagal dengan Digiflazz. Admin menangani kasus bermasalah secara manual melalui WhatsApp.

## Pengguna dan kebutuhan

| Pengguna | Kebutuhan |
| --- | --- |
| Pembeli tanpa akun | Memilih produk, memasukkan data akun game, membayar, dan memeriksa status tanpa registrasi. |
| Pengguna MocCash | Mendaftar, memverifikasi email, mengisi saldo, melihat riwayat, dan membayar pesanan dengan saldo. |
| Pembeli joki | Mengirim detail permintaan joki dan menerima tindak lanjut admin. |
| Admin | Mengelola katalog dan harga, memantau pesanan, menyelesaikan kasus gagal, mengelola promo, dan menghubungi pelanggan. |

## Fitur MVP

### Storefront dan topup

- Halaman utama, daftar produk, detail produk, bantuan, dan panduan transaksi.
- Produk awal wajib: Mobile Legends. Produk berikutnya dapat mencakup Magic Chess, Free Fire, PUBG, dan Valorant setelah data produk dan operasional siap.
- Formulir meminta User ID dan Zone ID sesuai kebutuhan produk; validasi mengikuti format yang dikonfigurasi admin.
- Pembeli memilih nominal/produk dan metode pembayaran Midtrans. Akun tidak diperlukan.
- Sistem menyimpan order dan menampilkan instruksi/status pembayaran. Setelah pembayaran terkonfirmasi, order diteruskan ke Digiflazz.
- Pembeli dapat mencari status order tanpa akun menggunakan nomor order dan mekanisme verifikasi yang dirancang agar data order tidak mudah ditebak.
- Tampilkan status yang mudah dipahami: menunggu pembayaran, diproses, berhasil, gagal/perlu bantuan, dan kedaluwarsa bila relevan.

### MocCash dan akun

- Registrasi dan login dengan email serta password; verifikasi email wajib sebelum fitur MocCash aktif.
- Pengguna mengisi MocCash dengan nominal bebas dalam rentang minimum dan maksimum yang ditentukan admin, dibayar lewat Midtrans.
- Saldo hanya dapat digunakan oleh pengguna login. Histori mencatat kredit isi saldo, pemakaian, dan penyesuaian admin.
- Pembayaran order dengan MocCash mengurangi saldo secara konsisten dan mencegah pemakaian saldo ganda pada permintaan bersamaan.
- Jika pemenuhan gagal atau status provider tidak jelas, admin menyelidiki dan menyelesaikan kasus melalui WhatsApp. Kebijakan pengembalian saldo mengikuti tindakan admin dan harus tercatat.

### Joki rank ML

- Halaman layanan dan formulir permintaan joki dipisahkan dari produk topup.
- Formulir mengumpulkan detail minimum yang diperlukan untuk estimasi dan tindak lanjut. Hindari meminta kata sandi akun di formulir awal; tata cara akses ditetapkan melalui proses admin yang aman.
- Admin mengonfirmasi harga, jadwal, dan detail pengerjaan melalui kanal yang disediakan.
- Status joki dikelola manual di panel admin. Tidak ada pemanggilan Digiflazz untuk layanan ini.

### Admin

- Login admin dengan akses terbatas berdasarkan peran.
- Kelola produk/kategori, status ketersediaan, pemetaan SKU Digiflazz, harga jual, margin, dan harga manual.
- Kelola banner dan promo dasar.
- Lihat dan cari order berdasarkan nomor order, status, waktu, atau produk.
- Lihat respons provider dan riwayat perubahan status; lakukan tindakan koreksi yang tercatat.
- Kelola pesanan joki, pengguna MocCash, batas isi saldo, serta penyesuaian saldo dengan alasan wajib.
- Akses tautan WhatsApp bantuan dengan konteks order yang tidak membocorkan rahasia.

## Alur utama

1. Pembeli memilih produk ML, memasukkan ID game, lalu memilih metode bayar.
2. Sistem membuat order dan sesi pembayaran Midtrans. Order berstatus menunggu pembayaran.
3. Notifikasi pembayaran diverifikasi di server. Sistem mengirim transaksi ke Digiflazz secara idempoten.
4. Status provider memperbarui order. Pembeli melihat hasil melalui halaman status; kasus gagal/tertunda masuk antrean admin.
5. Pengguna MocCash yang login dapat memilih saldo sebagai metode bayar. Sistem mencatat debit dan order dalam transaksi database yang aman.
6. Untuk joki, pembeli mengirim formulir, admin meninjau dan menghubungi pelanggan, lalu memperbarui status secara manual.

## Kebutuhan nonfungsional

- Jangan pernah mempercayai status pembayaran dari browser; verifikasi notifikasi Midtrans di server.
- Lindungi kredensial Digiflazz, Midtrans, email, dan database di konfigurasi server, bukan source control.
- Simpan jejak audit untuk perubahan harga, status order, dan saldo MocCash.
- Sediakan backup PostgreSQL terjadwal di luar direktori data utama VPS dan dokumentasikan prosedur pemulihan.
- Gunakan HTTPS untuk domain publik, pembatasan akses admin, rate limit pada login dan pencarian order, serta validasi semua input.
- Catat error integrasi tanpa menyimpan rahasia atau data sensitif yang tidak diperlukan.

## Keputusan yang masih terbuka

- Batas minimum/maksimum MocCash, nominal minimum transaksi, margin awal, serta aturan promo.
- Data game tepatnya dan aturan validasi ID yang dipakai untuk SKU Digiflazz ML.
- Kapan order dikirim ke provider, masa berlaku pembayaran, strategi polling/webhook provider, dan penanganan status provider yang tidak final.
- Kebijakan refund, pembatalan, dan kompensasi untuk pembayaran tunai maupun MocCash.
- Provider email verifikasi, nomor WhatsApp dukungan, syarat layanan, privasi, dan kebijakan joki.
- Versi runtime, provider VPS/domain, retensi backup, dan target pemulihan.

## Kriteria penerimaan MVP

- Pembeli dapat membeli produk ML tanpa akun, membayar melalui Midtrans, dan memeriksa status order.
- Callback pembayaran yang terulang tidak membuat pengiriman provider atau debit saldo ganda.
- Order berbayar diteruskan ke Digiflazz dan responsnya terlihat oleh admin serta tercermin di halaman status.
- Pengguna belum terverifikasi tidak dapat mengisi atau memakai MocCash.
- Pengguna terverifikasi dapat mengisi nominal valid dalam batas admin dan membayar order memakai saldo.
- Admin dapat mengelola harga/margin, promo dasar, pesanan topup, kasus gagal, dan order joki manual.
- Semua perubahan saldo manual memiliki alasan dan jejak audit.
