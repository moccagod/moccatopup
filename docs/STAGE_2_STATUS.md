# Tahap 2 — status produksi

## Implementasi

- Storefront Mobile Legends, validasi User ID dan Zone ID, katalog owner, snapshot SKU dan harga pada order.
- Midtrans Snap Production membuat checkout. Webhook memeriksa signature dan membaca status resmi sebelum mengubah order; pembayaran sah membuat satu outbox fulfillment.
- Worker Digiflazz Production memakai `ref_id` tetap. Respons dan webhook bertanda tangan memperbarui status; hasil pending atau timeout tidak otomatis dianggap gagal final.
- Status order publik memerlukan nomor order dan kode akses acak. Panel admin menampilkan katalog dan pesanan.

## Pemeriksaan VPS — 12 Desember 2026 (WIB)

- Commit `634b3bb` aktif di VPS. Storefront dan `/api/health` merespons HTTP 200; PostgreSQL, Nginx, dan `mocca-topup` aktif. `mocca-fulfill` masih inactive dan belum terpasang sebagai service.
- `/etc/mocca-topup.env` memiliki `MIDTRANS_IS_PRODUCTION=true`, `DIGIFLAZZ_TESTING=false`, dan `APP_URL=https://moccatopup.com`. Semua nama variabel kredensial wajib terisi; nilainya tidak dicatat di sini.
- Dari VPS, Midtrans Production status API merespons HTTP 200, Digiflazz Production cek saldo menerima autentikasi, dan price list merespons HTTP 200.
- IP keluar VPS `72.62.124.232`. Kecocokannya dengan whitelist **Production IP** di dashboard Digiflazz belum dapat dilihat langsung.
- Database VPS berisi satu produk Mobile Legends nonaktif, tanpa varian, tanpa order dan tanpa outbox tertunda; satu admin aktif. `MT-MLBB-5` tersedia di Digiflazz Production dengan modal Rp1.565 dan status buyer/seller aktif. Saldo saat pemeriksaan Rp14.853. Aturan awal impor modal + 5% akan menghasilkan harga jual Rp1.644 (margin Rp79); nominal dan harga itu belum dibuat di database. Saldo dan modal harus dicek ulang sebelum membuka nominal.
- Dump PostgreSQL berada di `.private/mocca-topup-20261212.dump` pada komputer lokal, di luar VPS. SHA-256: `d70c52c06fc0b4ab57b6fb0c1567880d52bd682e05d9c75cb6731dc4b12096c5`. Restore ke database sementara lulus; hasilnya satu produk, nol order, satu admin. Dump ini adalah salinan titik waktu, bukan jadwal backup berkala.
- Browser dashboard provider tidak tersedia pada sesi ini. Pemilik mengonfirmasi bahwa Payment Notification URL Midtrans Production benar dan uji notifikasi mendapat HTTP 200; webhook Digiflazz Production, kecocokan secret, dan Production IP `72.62.124.232` juga benar. Pengaturan dashboard tersebut diverifikasi melalui konfirmasi pemilik, bukan pembacaan langsung oleh agen. Ping bertanda tangan Digiflazz sebelumnya berhasil melalui HTTPS.

## Gerbang sebelum membuka nominal

1. Verifikasi dashboard Midtrans Production: Payment Notification URL `https://moccatopup.com/api/webhooks/midtrans` dan uji notifikasi mendapat HTTP 200.
2. Verifikasi dashboard Digiflazz Production: webhook `https://moccatopup.com/api/webhooks/digiflazz`, secret cocok dengan server tanpa menyalin nilainya ke catatan, dan Production IP mencantumkan `72.62.124.232`.
3. Cek ulang saldo dan modal Digiflazz, lalu pastikan User ID dan Zone ID dari akun tujuan yang akan dipakai. Pemilik menyetujui harga jual uji Rp1.644. Untuk Mobile Legends, Digiflazz menjelaskan `customer_no` sebagai gabungan User ID dan Zone ID; worker menggabungkannya tanpa pemisah. Pola formulir saat ini hanya menerima User ID 5–20 digit dan Zone ID 3–10 digit. Periksa ID tujuan nyata sebelum checkout. Lihat [daftar harga Digiflazz](https://digiflazz.com/daftar-harga/VDzZDM/prepaid).
4. Setelah gerbang di atas, buka hanya nominal uji kecil, buat satu order **baru** dari storefront, dan minta pemilik membayar di Midtrans Production. Awasi callback, outbox, worker `--production-order=MC-...` yang terbatas pada order baru, dan status Digiflazz sampai final. Jangan kirim ulang order lama.
5. Setelah transaksi sukses, aktifkan `mocca-fulfill` dan buka nominal berikutnya secara bertahap. Uji gagal, pending, callback duplikat, dan timeout dengan simulasi atau notifikasi sah tanpa membuat topup tambahan.

## Riwayat uji sebelum VPS Production

Order `MC-CECA03B7C1D0B596` pernah dibayar di Midtrans Sandbox dan berhasil di Digiflazz Production RC `00` pada lingkungan lokal. Ini bukan order pada database VPS; jangan gunakan ulang. Masalah autentikasi Digiflazz RC `41` saat itu selesai setelah mode akun Digiflazz diubah ke Production. Skrip `preflight-live-test.mjs` dan opsi `--live-test-order` adalah alat historis khusus kondisi Sandbox tersebut, bukan prosedur produksi saat ini.
