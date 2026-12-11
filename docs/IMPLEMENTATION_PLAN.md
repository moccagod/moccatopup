# Implementation plan: Mocca Topup

## Tahap 1: Fondasi

- Buat aplikasi Next.js TypeScript, konfigurasi lint/typecheck, pola environment, dan kerangka deploy.
- Siapkan PostgreSQL, migrasi awal, sesi admin, layout storefront/admin, serta logging tanpa rahasia.
- Tetapkan palet dari logo, token desain, komponen form/status, dan layout responsif.

## Tahap 2: Katalog dan topup ML

- Bangun katalog, SKU/nominal ML, input ID game, aturan harga margin/manual, dan snapshot harga order.
- Integrasikan Midtrans Production untuk membuat pembayaran dan memproses notifikasi idempoten.
- Integrasikan Digiflazz Production untuk fulfillment, penyimpanan status, retry aman, dan tampilan status order publik.
- Tambahkan pencarian order dengan kontrol akses yang tidak mengandalkan nomor order saja.

## Tahap 3: Akun dan MocCash

- Implementasikan registrasi, verifikasi email, login, reset password, dan pengaturan profil dasar.
- Implementasikan topup nominal bebas dengan batas admin, pembayaran Midtrans, ledger, histori, dan checkout saldo.
- Tambahkan audit untuk penyesuaian saldo dan alur manual kasus gagal.

## Tahap 4: Admin dan joki

- Lengkapi pengelolaan produk/harga, promo/banner, pesanan, pencarian, filter, dan audit.
- Buat formulir joki ML, status manual, catatan admin, serta alur kontak WhatsApp.
- Tambahkan layar kasus gagal/tertunda dan panduan tindakan admin.

## Tahap 5: Kesiapan rilis

- Uji aman callback duplikat, timeout, status tidak final, pembayaran gagal, dan koreksi saldo tanpa membuat topup tambahan.
- Siapkan VPS, domain saat tersedia, TLS, firewall, environment production, backup offsite, monitoring, dan prosedur restore.
- Jalankan transaksi uji dari storefront sampai status akhir, tinjau akses admin dan data yang masuk log, lalu rilis bertahap.
- Setelah operasi ML stabil, tinjau kebutuhan menambah game lain dan otomatisasi penanganan.

## Gerbang rilis

- Tidak ada order atau debit MocCash ganda saat callback/retry berulang.
- Pembeli tanpa akun dapat menyelesaikan dan melacak order tanpa mengekspos order orang lain.
- Admin dapat menemukan order bermasalah dan melakukan tindakan yang tercatat.
- Backup berhasil dibuat dan prosedur pemulihan telah dicoba.
- Secret live tidak berada di source control; endpoint publik memakai HTTPS.

## Urutan keputusan sebelum implementasi integrasi

1. Tetapkan batas saldo, margin default, kebijakan refund/pembatalan, dan kontak bantuan.
2. Cocokkan produk ML dengan SKU Digiflazz dan aturan validasi ID game.
3. Pilih konfigurasi VPS, email, backup, dan monitoring.
4. Catat status Midtrans/Digiflazz yang mungkin ditemui serta prosedur admin untuk keadaan tertunda.
