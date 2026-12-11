# Design direction: Mocca Topup

## Arah visual

Ambil kemudahan menemukan produk dan menyelesaikan pembelian dari botakstore.com sebagai referensi kategori. Mocca Topup memakai susunan, komponen, copy, dan identitas sendiri. Jangan menyalin logo, ilustrasi, teks, atau tata letak spesifik situs referensi.

Tema visual Mocca Topup bergaya komik: judul ekspresif, panel dengan garis tebal, bayangan cetak yang tegas, dan aksen bentuk sederhana. Gunakan biru logo sebagai warna utama, dengan netral terang dan aksen hangat yang kontras. Terapkan bahasa visual yang sama pada beranda, detail topup, dan status pesanan; panel admin boleh lebih tenang agar tabel tetap mudah dibaca. Motif komik tidak boleh mengurangi keterbacaan harga, status, atau formulir.

Gunakan `logo transparan.png` sebagai aset utama tanpa menambahkan bidang latar ke file logo. `logo.png` menjadi pembanding jika diperlukan. Palet warna final ditetapkan dengan mengambil warna dominan dan aksen dari aset logo; jangan menebak nilai warna sebelum aset diukur. Pastikan warna teks dan tombol memenuhi kontras aksesibilitas.

## Prinsip antarmuka

- Produk dan harga mudah ditemukan; satu halaman fokus pada satu keputusan utama.
- Formulir game meminta hanya data yang diperlukan untuk SKU terpilih.
- Status order menyebut keadaan dan tindakan berikutnya, bukan kode provider mentah.
- Harga total, biaya, saldo yang dipakai, dan sisa pembayaran terlihat sebelum konfirmasi.
- Gunakan bahasa Indonesia yang langsung dan konsisten. Contoh CTA: “Lanjutkan pembayaran”, “Cek status pesanan”, “Isi MocCash”, dan “Kirim permintaan joki”.
- Layout beradaptasi dari ponsel ke desktop; kontrol mudah disentuh dan dapat digunakan dengan keyboard.

## Struktur halaman

### Publik

- **Beranda:** header dengan logo, navigasi kategori, pencarian, login; area promosi; kategori/game unggulan; produk ML; langkah transaksi; bantuan.
- **Katalog game:** filter kategori dan pencarian, kartu game dengan nama serta harga mulai jika data tersedia.
- **Detail topup:** pilihan nominal, input ID game, ringkasan total, metode pembayaran, dan tautan bantuan.
- **Checkout:** ringkasan order, kontak yang diperlukan, pilihan Midtrans atau login untuk MocCash, konfirmasi.
- **Status pesanan:** nomor order, status, waktu pembaruan, ringkasan item, serta tindakan sesuai status.
- **Joki ML:** deskripsi proses, formulir permintaan, dan penjelasan bahwa admin akan mengonfirmasi rincian.
- **Bantuan dan kebijakan:** panduan ID game, pembayaran, privasi, syarat, refund, dan kontak.

### Akun

- Registrasi, login, verifikasi email, dan reset password.
- Dashboard berisi saldo MocCash, aksi isi saldo, riwayat, dan daftar order akun.
- Form isi saldo menolak nilai di luar batas admin dan menjelaskan batas yang berlaku.

### Admin

- Navigasi samping: ringkasan, pesanan topup, pesanan joki, produk/harga, promo/banner, pelanggan/MocCash, pengaturan.
- Tabel dapat dicari dan difilter; detail order memperlihatkan riwayat status dan respons provider.
- Aksi sensitif seperti penyesuaian saldo meminta alasan dan konfirmasi.

## Komponen dan keadaan

- Kartu produk, pemilih nominal, input ID dengan label/contoh yang spesifik, ringkasan transaksi, metode bayar, lencana status, tabel order, dialog konfirmasi, notifikasi inline.
- Sediakan keadaan loading, kosong, sukses, validasi gagal, kegagalan jaringan, pembayaran menunggu, provider memproses, transaksi gagal, dan status perlu bantuan.
- Jangan hanya membedakan status dengan warna; gunakan label teks dan ikon yang konsisten.
- Untuk transaksi tertunda, tampilkan waktu pembaruan terakhir dan tautan bantuan. Hindari menjanjikan durasi selesai yang belum terbukti.

## Responsif dan aksesibilitas

- Rancang ponsel terlebih dahulu; satu kolom pada layar sempit dan grid pada layar lebar.
- Pertahankan urutan form, ringkasan harga, dan CTA utama yang jelas pada viewport ponsel.
- Gunakan label form persisten, pesan error yang terkait dengan input, fokus keyboard terlihat, dan target sentuh yang memadai.
- Uji kontras palet hasil ekstraksi logo sebelum implementasi visual.

## Pertanyaan visual yang menunggu aset/data

- Nilai warna final dan penggunaan warna logo terhadap latar netral.
- Font dan aset gambar game berlisensi yang akan digunakan.
- Banner/promo awal, nomor dukungan, serta foto/ilustrasi untuk layanan joki.
