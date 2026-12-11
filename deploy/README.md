# Kerangka deploy VPS

Untuk VPS `72.62.124.232` dan domain `moccatopup.com`, gunakan panduan lengkap di [PRODUCTION.md](PRODUCTION.md).

File service ini contoh untuk VPS Linux yang memakai systemd. Sesuaikan user, lokasi Node.js, dan direktori aplikasi saat VPS dipilih.

1. Sediakan PostgreSQL yang hanya menerima koneksi loopback atau jaringan privat.
2. Letakkan `DATABASE_URL` dan `APP_URL` di `/etc/mocca-topup.env` dengan izin baca untuk service saja. Jangan taruh `ADMIN_PASSWORD` di environment runtime.
3. Jalankan migrasi dari artefak rilis sebelum mengganti service. Buat admin pertama dengan skrip `admin:create` dan environment sementara.
4. Salin `.next/standalone`, `.next/static`, serta `public` ke direktori rilis sesuai [panduan output standalone Next.js](https://nextjs.org/docs/app/api-reference/config/next-config-js/output).
5. Jalankan aplikasi di loopback; tempatkan reverse proxy dengan TLS di depannya. Periksa `/api/health` setelah restart.

Konfigurasi reverse proxy, firewall, backup, dan monitoring final disiapkan pada tahap kesiapan rilis setelah VPS dan domain ditentukan.

## Topup Mobile Legends (Tahap 2)

- Tambahkan `MIDTRANS_SERVER_KEY`, `MIDTRANS_SIGNATURE_KEY`, `DIGIFLAZZ_USERNAME`, `DIGIFLAZZ_API_KEY`, dan `DIGIFLAZZ_WEBHOOK_SECRET` pada environment server. Gunakan Digiflazz Production Key dan `DIGIFLAZZ_TESTING=false`. Worker umum membutuhkan `MIDTRANS_IS_PRODUCTION=true`; saat Midtrans masih Sandbox, hanya mode satu pesanan `--live-test-order` yang boleh mengirim topup nyata.
- Jalankan migrasi `003_ml_topup.sql` sebelum menjalankan versi aplikasi ini. Di panel admin, masukkan SKU dan harga dasar sesuai akun Digiflazz, aktifkan nominal, lalu buka produk.
- Atur URL notifikasi Midtrans ke `https://DOMAIN/api/webhooks/midtrans`. Atur webhook Digiflazz dengan secret ke `https://DOMAIN/api/webhooks/digiflazz`. Tautan selesai pembayaran Midtrans diarahkan ke `/order`, tempat pembeli memasukkan nomor dan kode akses.
- Jalankan worker terpisah memakai contoh `mocca-fulfill.service.example`. Worker mengirim order berbayar dengan `ref_id` tetap, lalu mengecek status pending paling cepat setiap dua menit. Jangan jalankan transaksi live sebelum uji sandbox dan verifikasi SKU selesai.
