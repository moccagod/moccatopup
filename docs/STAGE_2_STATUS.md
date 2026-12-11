# Tahap 2 — implementasi lokal dan uji transaksi

## Selesai

- Katalog Mobile Legends dan nominal yang dikelola owner admin. Produk dan nominal dimulai nonaktif; harga jual memakai harga manual atau harga dasar ditambah margin.
- Form User ID, Zone ID, pemilihan nominal, total sebelum konfirmasi, dan snapshot produk/SKU/harga pada order.
- Pembuatan tautan Midtrans Snap sandbox dari server. Notifikasi memeriksa signature, lalu membaca status resmi Midtrans sebelum mengubah order. Callback berulang tidak menambah pekerjaan fulfillment.
- Worker outbox Digiflazz memakai `ref_id` tetap. Respons dan webhook tersignature memperbarui status. Status pending dicek ulang setelah dua menit; hasil tidak jelas tidak dianggap gagal final.
- Status order publik memerlukan nomor pesanan dan kode akses acak. Percobaan kode salah dibatasi. Panel admin menampilkan katalog, harga, dan daftar pesanan.
- Masalah autentikasi Production RC `41` selesai setelah mode akun pada dashboard Digiflazz diubah ke Production. Pesanan uji baru `MC-CECA03B7C1D0B596` dibayar melalui Midtrans Sandbox dan tercatat `success` di database dengan RC Digiflazz `00`; tidak ada outbox tertunda untuk pesanan ini. Nominal 5 Diamond dinonaktifkan lagi setelah uji.
- Webhook Digiflazz menolak body kosong tanpa signature dan status yang tidak dikenal.

## Verifikasi lokal terakhir — 11 Desember 2026

- `npm run typecheck`, `npm run lint`, `npm run build`, dan smoke HTTP untuk beranda, health database, login/logout admin, serta proteksi panel lulus.
- POST kosong ke webhook Digiflazz mendapat HTTP `401`.
- Dari terminal pengguna, `node --env-file=.env.local scripts/check-integrations.mjs` berhasil: Midtrans Sandbox HTTP `200`, Digiflazz Production cek saldo HTTP `200` dengan autentikasi diterima, dan daftar harga HTTP `200` dengan satu produk diterima. Pemeriksaan ini tidak membuat transaksi.
- `scripts/preflight-live-test.mjs` berhenti sebelum memanggil provider karena 5 Diamond nonaktif. Aktifkan nominal itu hanya bila memang akan membuat transaksi uji baru.
- Akses API provider dari lingkungan agen tertahan `EACCES` jaringan. Hasil transaksi sukses di atas diperiksa dari database lokal; panggilan provider baru oleh agen tidak dijalankan.

## Tindakan manual sebelum transaksi lain atau rilis

1. Saat IP keluar server berubah atau sebelum transaksi baru, cek mode akun Digiflazz **Production** dan whitelist **Production IP** terkini. Pemeriksaan koneksi dengan `scripts/check-integrations.mjs` sudah lulus dari terminal pengguna.
2. Pastikan SKU, harga dasar, serta format User ID dan Zone ID cocok dengan produk Digiflazz. Sebelum pesanan uji baru, aktifkan 5 Diamond di admin, jalankan `node --env-file=.env.local scripts/preflight-live-test.mjs` sampai `ready:true`, dan gunakan worker terbatas `--live-test-order=MC-...`. Nonaktifkan lagi nominal setelah uji.
3. Siapkan endpoint HTTPS publik, konfigurasi URL webhook Midtrans dan Digiflazz dengan secret, lalu verifikasi pengiriman callback melalui dashboard masing-masing. Worker umum tetap tidak boleh berjalan selama Midtrans Sandbox.
4. Uji secara terkontrol kasus pembayaran gagal, callback duplikat, pending lalu final, timeout, dan tampilan ponsel di browser. Jangan gunakan pesanan lama untuk mengulang topup. Pengujian penuh ini memerlukan akses dashboard provider dan perangkat/browser di luar lingkungan ini.

Referensi: [Midtrans Snap](https://docs.midtrans.com/docs/snap-snap-integration-guide), [notifikasi Midtrans](https://docs.midtrans.com/docs/https-notification-webhooks), [Digiflazz topup](https://developer.digiflazz.com/api/buyer/topup/), [cek status](https://developer.digiflazz.com/api/buyer/cek-status/), dan [webhook](https://developer.digiflazz.com/api/buyer/webhook/).
