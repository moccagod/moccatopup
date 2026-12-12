# Tahap 4 — Joki Mobile Legends

## Cakupan

- Satu jenis layanan: Joki Per Bintang, dengan delapan pilihan rank dan harga per bintang sesuai referensi di `docs/botakstore/halaman joki`.
- Halaman joki memakai banner dan struktur visual halaman topup Mobile Legends. Form mengikuti referensi: rank, jumlah bintang, metode login, identitas dan sandi akun game, nickname, hero, role, metode bayar, email, WhatsApp, dan catatan.
- Pilihan bayar memakai MocCash atau Midtrans Snap (QRIS, e-wallet, dan virtual account), seperti topup Mobile Legends. Ketersediaan kanal Midtrans Production masih menunggu aktivasi provider.
- Status permintaan publik memakai nomor `JK-...` dan kunci akses acak. Panel admin menampilkan permintaan, harga dan status layanan, riwayat kejadian, catatan internal, serta akses kredensial yang diaudit.
- Kredensial game dienkripsi dengan AES-256-GCM memakai `JOKI_CREDENTIALS_KEY` di environment server. Admin hanya bisa membukanya setelah pembayaran sah. Kredensial dihapus saat pesanan selesai atau dibatalkan; timer pembersihan juga disiapkan.
- Banner teks dan pengumuman beranda dapat dikelola owner. Panel order topup memiliki filter dan detail.

## Keadaan rilis

- Migrasi `010`–`012` dan kode Tahap 4 disiapkan. Migrasi sudah diterapkan pada database lokal.
- Sebelum rilis VPS, dump `.private/mocca-stage4-pre-20261212.dump` disalin ke komputer lokal. SHA-256 lokal dan VPS cocok: `e3b941523f0e11783cf4358d572f2a7758751b26a06d49c1b510268fb852faf0`. `pg_restore --exit-on-error` ke database sementara lulus; hasilnya satu pengguna, satu order, satu produk, dan sembilan migrasi lama. Dump tidak masuk Git.
- `JOKI_BOOKING_ENABLED=false` dan seluruh rank joki nonaktif secara bawaan. Jangan buka pemesanan sebelum key enkripsi, timer pembersihan, kanal pembayaran Production, dan prosedur pengembalian dana siap.
- Produk topup MLBB dan worker umum tetap nonaktif. Order Production `MC-D27B03BEA77315A3` tetap menunggu kanal Midtrans aktif. Jangan membuat order baru atau menjalankan Digiflazz untuk memeriksa Tahap 4.
- Backup offsite terjadwal belum aktif karena pemilik belum memiliki tujuan offsite. Persiapan di `deploy/BACKUP.md` tetap tersedia; backup manual tidak menggantikannya untuk order rutin.

## Validasi

- Sebelum penyesuaian banner dan urutan form, smoke lokal checkout, webhook, dan admin joki lulus dengan transaksi simulasi dan rollback. Tidak ada transaksi provider Production.
- Pemilik akan memeriksa tampilan sendiri; pemeriksaan visual otomatis tidak dijalankan pada penyesuaian terakhir.

## Sebelum membuka joki

1. Siapkan tujuan backup offsite, aktifkan jadwal, dan uji restore nyata sesuai `deploy/BACKUP.md`.
2. Pastikan kanal Midtrans Production aktif. Selesaikan dahulu gerbang order topup yang ada di `docs/STAGE_2_STATUS.md`.
3. Tetapkan `JOKI_CREDENTIALS_KEY` acak 32 byte dalam hex hanya di environment server; simpan salinan aman di luar VPS, terpisah dari dump database. Pasang dan aktifkan timer pembersihan kredensial.
4. Siapkan alur refund untuk pembatalan joki berbayar, lalu baru buka satu rank terpilih dan `JOKI_BOOKING_ENABLED=true` secara terkendali.
