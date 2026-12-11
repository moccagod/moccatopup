# Technical design: Mocca Topup MVP

## Arsitektur

Gunakan satu aplikasi Next.js berbasis TypeScript untuk storefront, akun, endpoint server, dan panel admin, dengan PostgreSQL pada satu VPS. Letakkan reverse proxy di depan aplikasi untuk TLS dan routing; jalankan aplikasi sebagai service terkelola dan PostgreSQL dengan akses jaringan privat/loopback saja. Detail OS, process manager, reverse proxy, domain registrar, serta VPS provider dipilih saat tahap deployment.

Integrasi eksternal:

- **Midtrans:** pembayaran order dan isi saldo. Server membuat transaksi dan memverifikasi notifikasi menggunakan mekanisme autentikasi resmi Midtrans.
- **Digiflazz:** pengiriman produk digital ML serta pembacaan status transaksi. Semua panggilan memakai server dan kredensial rahasia.
- **Email:** verifikasi akun dan reset password melalui provider SMTP/API yang dipilih.
- **WhatsApp:** kanal bantuan yang dibuka melalui tautan; penanganan kasus dilakukan admin manual.

## Modul aplikasi

- Katalog dan pricing: produk, SKU provider, harga dasar, margin, harga manual, ketersediaan.
- Orders: order topup, item, snapshot harga, data game, status pembayaran, status fulfillment, event provider.
- Payments: inisiasi Midtrans, callback, verifikasi, idempotensi, rekonsiliasi.
- Accounts and MocCash: akun, verifikasi email, ledger saldo, topup saldo, debit/pengembalian yang diaudit.
- Joki: permintaan, status manual, catatan internal, tindak lanjut admin.
- Admin: akses terbatas, operasi katalog/order/saldo, audit log.

## Model data inti

Entitas minimum: `User`, `EmailVerification`, `Product`, `ProductVariant`, `PriceRule`, `Order`, `OrderItem`, `Payment`, `ProviderTransaction`, `WalletAccount`, `WalletLedgerEntry`, `JokiRequest`, `Promotion`, `AdminAuditLog`.

Simpan snapshot nama produk, SKU, harga, margin terapan, dan total pada order agar perubahan harga tidak mengubah transaksi lama. Saldo MocCash diturunkan dari ledger append-only; koreksi dibuat sebagai entri baru, bukan mengedit riwayat lama. Nominal uang disimpan sebagai integer dalam satuan rupiah. Tambahkan indeks unik untuk referensi order/provider dan kunci idempotensi.

## Alur integrasi dan konsistensi

1. Buat order dengan status pembayaran menunggu dan snapshot harga.
2. Buat transaksi Midtrans dari server; simpan referensi dan waktu kedaluwarsa yang dikembalikan provider.
3. Terima callback, verifikasi signature/status di server, lalu proses dalam transaksi database dengan kunci idempotensi.
4. Setelah pembayaran sah, jadwalkan pengiriman Digiflazz satu kali. Jika belum memakai antrean eksternal, gunakan tabel outbox di PostgreSQL dan worker terpisah dalam deployment yang sama.
5. Simpan request/response yang aman, referensi provider, dan perubahan status. Jangan menganggap timeout sebagai kegagalan final; cek status provider sebelum tindakan ulang.
6. Untuk MocCash, lakukan validasi saldo dan debit ledger serta perubahan status order secara atomik. Gunakan idempotency key agar callback atau retry tidak menggandakan debit.
7. Untuk isi saldo, kredit ledger hanya setelah pembayaran terverifikasi dan callback diproses satu kali.
8. Untuk kegagalan yang butuh keputusan, tandai perlu bantuan dan serahkan ke admin. Refund atau kredit balik dilakukan sebagai transaksi ledger baru yang diaudit.

## Keamanan dan privasi

- Simpan secret Midtrans, Digiflazz, SMTP, session, dan database hanya di environment/secret file server dengan izin file ketat.
- Password di-hash dengan algoritma yang sesuai framework; verifikasi email memakai token acak sekali pakai dan kedaluwarsa.
- Gunakan proteksi CSRF sesuai pola framework, cookie sesi Secure/HttpOnly/SameSite, rate limiting, validasi input, dan otorisasi server-side untuk setiap aksi admin.
- Minimalkan penyimpanan data personal dan batasi akses admin. Jangan simpan password game untuk joki pada formulir biasa.
- Redaksi secret, token, data autentikasi, dan informasi personal dari log.

## Operasi satu VPS

- PostgreSQL bind ke loopback/private interface; jangan buka port DB ke internet.
- Terapkan TLS untuk domain publik dan konfigurasi firewall dengan port minimum.
- Buat backup terenkripsi terjadwal ke lokasi di luar VPS, atur retensi, dan lakukan uji pemulihan berkala.
- Pantau health aplikasi, kapasitas disk, proses backup, kegagalan callback/provider, order yang terlalu lama tertunda, dan error aplikasi.
- Dokumentasikan prosedur deploy, migrasi database, rollback, pemulihan backup, serta rotasi kredensial.
- Pisahkan environment development/staging/production dan akun sandbox/live provider.

## Keputusan teknis terbuka

- Versi Next.js/Node.js/PostgreSQL yang akan dipatok saat scaffolding.
- Skema autentikasi/session, email provider, worker/outbox runner, backup target, monitoring, dan lokasi staging.
- Pemetaan SKU Digiflazz ML, protokol status/callback aktual, masa berlaku Midtrans, serta aturan retry setelah verifikasi status.
- Kebijakan retensi data dan pemulihan transaksi setelah gangguan server.
