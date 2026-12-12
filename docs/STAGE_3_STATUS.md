# Tahap 3 — akun dan MocCash

## Implementasi kode

- Registrasi, login, sesi pengguna, verifikasi email, kirim ulang verifikasi, reset dan ganti kata sandi, serta nama tampilan. Token disimpan sebagai hash dan sesi lama dicabut setelah sandi diganti.
- Email transaksi memakai Resend REST API. Isi `RESEND_API_KEY` dan `ACCOUNT_EMAIL_FROM` dengan domain pengirim yang telah diverifikasi sebelum membuka registrasi. Tanpa dua variabel itu, registrasi ditolak. Tautan memakai `APP_URL`.
- Isi MocCash memakai nominal bebas dalam batas admin dan Midtrans Snap. Notifikasi Midtrans yang bertanda tangan dan diverifikasi ke Status API mengkredit ledger satu kali. Saldo dan riwayat dapat dilihat pengguna.
- Checkout Mobile Legends menerima MocCash dari akun beremail terverifikasi. Debit, status order berbayar, payment, dan outbox Digiflazz dibuat dalam satu transaksi database. Saldo dikunci sebelum debit. Pengiriman ulang form yang sama memakai kunci permintaan dan membuka order yang sudah dibuat. Pemilik akun dapat membuka status order lewat sesi login.
- Owner dapat mengubah batas isi saldo, menyesuaikan saldo dengan alasan, dan mengembalikan saldo untuk pesanan MocCash berbayar yang fulfillment-nya gagal atau perlu bantuan. Semua tindakan itu dicatat di audit. Pengembalian pesanan memakai kunci idempotensi tetap.

## Validasi lokal

- Migrasi `004` sampai `008` diterapkan pada PostgreSQL lokal `127.0.0.1:5433` pada 12 Desember 2026. Migrasi `007` dan `008` menambahkan kunci permintaan isi saldo dan order MocCash untuk menahan pengiriman form berulang. Tidak ada migrasi Tahap 3 yang diterapkan pada VPS.
- Typecheck, lint, dan build lulus. Smoke test saldo dengan Node.js 24 (`node --experimental-strip-types --env-file=.env.local scripts/smoke-wallet.mjs`) lulus: kredit/debit duplikat dan permintaan checkout duplikat tidak diproses dua kali; semua data uji di-rollback. Smoke test akun (`node --experimental-strip-types --env-file=.env.local scripts/smoke-account.mjs`) lulus untuk registrasi, verifikasi, login, reset, pencabutan sesi, dan logout; akun uji dibersihkan. Smoke test webhook (`node --experimental-strip-types --env-file=.env.local scripts/smoke-wallet-webhook.mjs`) menolak signature salah dan hanya mengkredit sekali untuk dua notifikasi settlement yang sama; data uji dibersihkan. Halaman login dan registrasi dibuka di browser lokal; tautan daftar bekerja, dan registrasi pada lebar 390 px tidak overflow.
- Pengiriman email lokal melalui Resend diterima API dan pemilik mengonfirmasi pesan tiba di kotak masuk. Pemilik menyatakan domain sending sudah Verified dan key yang terlanjur dibagikan di chat telah dicabut/diganti. `RESEND_API_KEY` dan `ACCOUNT_EMAIL_FROM` sudah ada di `.env.local`; environment VPS belum diubah. Langkah penyiapan ada di [EMAIL_SETUP.md](EMAIL_SETUP.md). Pembayaran/topup Production belum diuji karena kanal Midtrans Production masih menunggu aktivasi. Tidak ada transaksi uang nyata yang dibuat untuk Tahap 3.
- Salinan lokal ini berada pada branch `main` tanpa commit awal dan tanpa remote Git. Deploy VPS memerlukan jalur pengiriman kode yang ditetapkan terlebih dahulu; file lokal ini belum menjadi revisi VPS.

## Sebelum rilis Tahap 3

1. Isi variabel Resend yang sudah diuji lokal pada environment VPS tanpa memasukkannya ke repo. Uji satu registrasi, verifikasi, reset, dan kirim ulang email melalui halaman produksi setelah deploy.
2. Setelah backup VPS, jalankan migrasi `004`–`008` sebelum mengganti proses aplikasi. Periksa saldo awal akun lama dan status health.
3. Setelah kanal Midtrans Production aktif, uji satu isi saldo kecil dan cocokkan notifikasi, payment, ledger, serta saldo. Uji checkout MocCash hanya pada katalog yang sengaja dibuka untuk satu order uji.
4. Simulasikan callback duplikat, saldo tidak cukup, dan pengembalian pesanan gagal tanpa transaksi provider tambahan. Jangan mengaktifkan worker umum sampai gerbang Tahap 2 terpenuhi.
