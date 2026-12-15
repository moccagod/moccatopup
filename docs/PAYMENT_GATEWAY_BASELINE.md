# Titik pemulihan gateway pembayaran: Midtrans

Dicatat pada 13 Desember 2026 (WIB), sebelum pekerjaan migrasi ke DOKU. Dokumen ini adalah peta kode dan prosedur pemulihan, bukan bukti bahwa DOKU sudah terpasang atau bahwa kondisi produksi sudah berubah.

## Versi dan batas arsip

- Commit terakhir yang diperiksa: `f450e44` (12 Desember 2026, 20:26 WIB). Commit ini dapat dipakai sebagai acuan kode terlacak, tetapi **tidak mencakup perubahan lokal yang belum di-commit**.
- Pada saat pencatatan, working tree berisi perubahan pada storefront, akun, joki, order, topup, CSS, dan `src/lib/topup.ts`, serta berkas baru termasuk halaman Free Fire, migrasi, aset gambar, dan paket rilis. Jangan menganggap `f450e44` sebagai salinan lengkap keadaan kerja saat ini.
- Sebelum mulai mengubah integrasi untuk DOKU, buat commit checkpoint atau arsip kode yang mencakup perubahan lokal yang hendak dipertahankan. Simpan di tempat terpisah dan verifikasi isinya. Jangan memasukkan `.env.local`, `/etc/mocca-topup.env`, dump database, kredensial, atau berkas `.private` ke Git atau arsip kode yang dibagikan.
- Backup database tetap pekerjaan terpisah dari backup kode. Catatan backup produksi terakhir yang diketahui ada di `docs/STAGE_2_STATUS.md`; itu adalah titik waktu 12 Desember, bukan salinan kondisi database terkini.
- Arsip kode lokal sebelum migrasi dibuat di `.private/midtrans-baseline-20261213.tar.gz` dari 160 berkas terlacak dan berkas sumber/aset baru, tanpa paket rilis `.tar`/`.tar.gz` yang sudah ada. Ukuran 6.368.797 byte; SHA-256 `57aba1847d1264b5d2b938ed72b79c5fac6d53cc86b9506f1e23d1e57d172fe5`. Arsip ini diabaikan Git; pindahkan salinan ke penyimpanan aman sebelum menghapus workspace. Berkas `docs/PAYMENT_GATEWAY_BASELINE.md` di dalam arsip merekam versi awal dokumen ini.

## Peta integrasi Midtrans saat ini

| Alur | Titik kode | Identitas pembayaran |
|---|---|---|
| Checkout topup game | `src/app/topup/actions.ts`, `src/lib/midtrans.ts` | Nomor `MC-...`; `payments.idempotency_key` memakai `midtrans:<nomor>` |
| Isi MocCash | `src/app/account/wallet-actions.ts`, `src/lib/midtrans.ts` | Nomor `WT-...`; `payments.idempotency_key` memakai nomor langsung |
| Checkout joki | `src/app/joki/actions.ts`, `src/lib/midtrans.ts` | Nomor `JK-...`; `joki_payments.idempotency_key` memakai `midtrans:<nomor>` |
| Notifikasi pembayaran | `src/app/api/webhooks/midtrans/route.ts` | Signature diverifikasi, lalu status dibaca dari API Midtrans sebelum mengubah database |
| Tautan dan label pembayaran | Halaman order, joki, akun, admin, serta formulir checkout | Sebagian memvalidasi domain redirect Midtrans secara khusus |
| Gerbang operasional | `src/app/admin/catalog/actions.ts`, `src/app/admin/joki/actions.ts`, `scripts/fulfill.mjs` | Masih memeriksa konfigurasi atau mode Midtrans |

Webhook memproses `MC-`, `WT-`, dan `JK-` secara terpisah. Pembayaran topup yang sah membuat outbox Digiflazz; isi MocCash mengkredit ledger sekali; joki mengubah status permintaan. Skema joki membatasi `payment_method` ke `midtrans` atau `moccash` pada `db/migrations/011_joki_checkout.sql`. Migrasi ke DOKU harus meninjau semua titik ini, bukan hanya mengganti URL checkout.

Konfigurasi Midtrans yang diperlukan: `MIDTRANS_SERVER_KEY`, `MIDTRANS_SIGNATURE_KEY`, `MIDTRANS_IS_PRODUCTION=true`, serta `APP_URL`. Contoh variabel ada di `.env.example` dan `deploy/production.env.example`; nilai rahasia tetap hanya di lingkungan aman. Endpoint notifikasi produksi yang tercatat: `https://moccatopup.com/api/webhooks/midtrans`. Panduan deployment saat ini ada di `deploy/PRODUCTION.md`.

## Kondisi produksi terakhir yang terdokumentasi

Menurut `docs/STAGE_2_STATUS.md` dan `docs/NEXT_SESSION_PROMPT.md`, kanal pembayaran Midtrans Production belum aktif pada pemeriksaan 12 Desember 2026. Order `MC-D27B03BEA77315A3` masih `pending`, fulfillment `waiting`, tanpa outbox. Worker umum `mocca-fulfill` nonaktif. Ini **catatan historis**; periksa ulang provider dan database sebelum keputusan operasional. Jangan menganggap order tersebut sudah dibayar atau membuat ulang transaksi secara otomatis.

## Saat berpindah ke DOKU

1. Simpan checkpoint kode lengkap dan backup database terkini; catat commit, tanggal, lokasi backup, dan hasil verifikasi restore. Jangan menyalin rahasia ke repositori.
2. Tambahkan identitas gateway pada pembayaran baru agar webhook dan pemeriksaan status dapat diarahkan ke provider yang benar. Pertahankan penanganan Midtrans untuk transaksi lama yang masih `pending` sampai statusnya final.
3. Ubah checkout game, isi MocCash, joki, validasi redirect, konfigurasi admin, dan gerbang worker secara konsisten. Petakan status dan idempotensi DOKU ke aturan bisnis yang sama.
4. Uji callback sah, duplikat, gagal, kedaluwarsa, dan status tertunda untuk ketiga alur. Pastikan satu pembayaran tidak menghasilkan kredit MocCash atau order Digiflazz ganda.
5. Baru ubah konfigurasi deployment dan endpoint notifikasi setelah kode dan database siap. Catat hasil uji produksi serta versi deploy.

## Jika ingin kembali ke Midtrans

1. Periksa transaksi DOKU yang masih tertunda dan pertahankan pemrosesan callback/statusnya sampai final. Jangan mengarahkan transaksi lama ke Midtrans atau membuat tagihan kedua untuk order yang sama.
2. Pulihkan kode dari checkpoint Midtrans yang dibuat tepat sebelum migrasi, atau aktifkan kembali jalur Midtrans bila kedua gateway dipertahankan dalam kode. `f450e44` hanya fallback untuk kode terlacak sebelum perubahan lokal 13 Desember.
3. Pulihkan variabel Midtrans Production dari penyimpanan rahasia yang aman, verifikasi kanal aktif dan Payment Notification URL, lalu deploy. Jangan mengganti database dengan dump lama pada sistem yang sudah menerima transaksi baru.
4. Uji satu checkout terkendali, callback, status order, MocCash, joki, dan outbox Digiflazz sebelum membuka transaksi umum.
