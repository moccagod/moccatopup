# Migrasi pembayaran ke DOKU Checkout

Kode mendukung `PAYMENT_GATEWAY=midtrans` atau `PAYMENT_GATEWAY=doku`. Nilai default tetap `midtrans` sampai pengujian DOKU selesai. Pilihan online di checkout topup game, joki, dan isi MocCash mengikuti nilai ini. MocCash sebagai metode bayar dengan saldo tetap terpisah.

Rilis kode dapat menampilkan QRIS DOKU dengan `PAYMENT_GATEWAY=doku` dan `DOKU_QRIS_ENABLED=false` sementara checkout ditutup. Aksi server menolak topup game, joki, dan isi saldo MocCash sampai flag itu `true`; isi saldo tidak beralih diam-diam ke Midtrans. Sebelum membuka checkout, aktifkan kanal QRIS di DOKU, pasang kredensial production, jalankan migrasi `018_doku_joki.sql`, verifikasi webhook, lalu ubah `DOKU_QRIS_ENABLED=true`.

Biaya MDR QRIS dan pajak atas biaya layanan DOKU merupakan biaya merchant. Jangan menambahkan biaya tersebut sebagai surcharge saat pelanggan memilih QRIS. [Bank Indonesia](https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-QRIS.aspx) menyatakan MDR tidak boleh dibebankan kepada konsumen. Nominal checkout dan callback tetap sama dengan harga pesanan atau nominal isi saldo; saldo MocCash yang dikreditkan adalah nominal isi saldo penuh.

Harga pesanan produk memiliki biaya layanan yang sama untuk semua metode bayar, termasuk MocCash: Rp1.000 bila subtotal setelah promo sampai Rp100.000, atau 1% dari subtotal bila lebih tinggi, dibulatkan ke atas ke rupiah penuh. Rincian produk, potongan, biaya layanan, dan total ditampilkan sebelum pelanggan melanjutkan pembayaran. Isi saldo MocCash bukan pembelian produk dan tidak dikenai biaya layanan ini.

## Hasil pemeriksaan production, 13 Desember 2026

- Client ID production diterima oleh Check Status API: invoice pemeriksaan yang tidak ada menghasilkan HTTP 404 `data_not_found`.
- Checkout production berhasil membuat tautan pada `checkout.doku.com` untuk invoice sintetis yang tidak ada di database dan **tidak dibayar**. Tautan itu tidak dibagikan ke pelanggan. Beberapa invoice sintetis dibuat selama penyesuaian parser respons dan akan kedaluwarsa sesuai batas Checkout.
- Respons Checkout dengan daftar kanal yang dibatasi ke QRIS, e-wallet, dan virtual account hanya memuat `EMONEY_DOKU` serta beberapa virtual account. QRIS, OVO, DANA, dan ShopeePay belum muncul. Checkout sintetis senilai Rp1.644 berhasil dibuat dengan kanal lain, tetapi percobaan **QRIS saja** mendapat HTTP 400 karena QRIS belum tersedia. Pemilik sedang mengurus aktivasi QRIS dan memilih **QRIS saja** untuk ketiga alur. Jangan aktifkan `PAYMENT_GATEWAY=doku` di produksi sampai QRIS muncul pada respons Checkout dan pembayaran nyata terverifikasi.
- Database lokal pada `127.0.0.1:5433` tidak berjalan; smoke test webhook yang memerlukan PostgreSQL belum dapat dijalankan. Build, typecheck, lint, serta uji signature tanpa database telah lulus.

Pemeriksaan ulang tanpa membuat pembayaran: `node --env-file=.env.local scripts/check-doku-connection.mjs --production`. Skrip `scripts/check-doku-checkout-production.mjs` membuat invoice sintetis baru di DOKU production; gunakan hanya bila memang perlu memeriksa kanal lagi setelah aktivasi.

## Konfigurasi sandbox

Simpan di `.env.local` (tidak masuk Git):

```dotenv
PAYMENT_GATEWAY=doku
DOKU_CLIENT_ID=<client-id-sandbox>
DOKU_SECRET_KEY=<secret-key-sandbox>
DOKU_IS_PRODUCTION=false
DOKU_PAYMENT_METHODS=QRIS
```

Gunakan Client ID dan Secret Key dari lingkungan yang sama. Di DOKU Back Office sandbox, atur HTTP Notification URL ke `https://<domain-https-yang-dapat-diakses-doku>/api/webhooks/doku`. `localhost` tidak dapat menerima notifikasi DOKU secara langsung. Jangan menaruh secret di chat, dokumen, atau Git. `APP_URL` menentukan URL kembali setelah pembayaran. Respons URL checkout dibatasi pada host DOKU yang dikenal.

`DOKU_PAYMENT_METHODS=QRIS` adalah pilihan saat ini. Jika kelak ingin membuka kanal lain, isi daftar ID DOKU yang diizinkan dipisahkan koma; teks pilihan bayar mengikuti kategori daftar tersebut. Aplikasi hanya mengirim kanal yang dipilih, dan DOKU tetap membatasi hasil ke kanal yang sudah aktif pada akun.

Jalankan migrasi `018_doku_joki.sql` sebelum membuka pemesanan joki dengan DOKU. Migrasi ini menambahkan nilai `doku` pada batasan `joki_requests.payment_method` tanpa menghapus nilai `midtrans`. Pembayaran baru menggunakan penanda `doku:<nomor>`; webhook Midtrans tetap bekerja untuk pembayaran lama. Untuk isi MocCash lama, kunci Midtrans tetap berupa nomor `WT-...` tanpa awalan.

Notifikasi DOKU pada `/api/webhooks/doku` memeriksa signature HMAC-SHA256, timestamp, Client ID, nomor tagihan, jumlah, dan penanda provider sebelum mengubah status. Hanya `SUCCESS` yang dianggap lunas. `FAILED` dari DOKU Checkout diabaikan karena pelanggan masih dapat mencoba metode lain pada halaman Checkout. Callback duplikat tidak menambah kredit MocCash atau outbox Digiflazz lagi. Rujukan: [integrasi Checkout](https://developers.doku.com/accept-payments/doku-checkout/integration-guide/backend-integration), [signature Non-SNAP](https://developers.doku.com/get-started-with-doku-api/signature-component/non-snap/signature-component-from-request-header), [praktik notifikasi](https://developers.doku.com/get-started-with-doku-api/notification/best-practice).

## Sebelum produksi

1. Uji satu checkout sandbox untuk topup game, joki, dan isi MocCash. Periksa callback sah, jumlah, status, tautan kembali, serta pengiriman ulang notifikasi. Jangan menjalankan worker Digiflazz untuk pembayaran sandbox.
2. Buat backup database terkini dan uji restore ke database terpisah. Arsip kode Midtrans lokal dan checksum tercatat di `PAYMENT_GATEWAY_BASELINE.md`.
3. Pasang Client ID dan Secret Key **production** ke `/etc/mocca-topup.env`, set `DOKU_IS_PRODUCTION=true`, dan atur URL notifikasi production ke `https://moccatopup.com/api/webhooks/doku`. Pertahankan variabel dan URL webhook Midtrans agar transaksi lama masih dapat diselesaikan.
4. Setelah pengujian sandbox lulus dan kanal DOKU production aktif, set `PAYMENT_GATEWAY=doku`, jalankan migrasi, deploy, lalu verifikasi satu transaksi produksi terkendali. Worker umum tetap nonaktif sampai pembayaran dan pemenuhan terbukti benar.

Untuk kembali ke Midtrans, set `PAYMENT_GATEWAY=midtrans` dan deploy kode yang sama. Jangan hapus webhook DOKU sampai seluruh transaksi DOKU yang tertunda selesai. Jangan restore database lama ke sistem yang telah menerima transaksi baru.
