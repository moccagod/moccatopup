# Tahap 2 — status produksi

## Implementasi

- Storefront Mobile Legends, validasi User ID dan Zone ID, katalog owner, snapshot SKU dan harga pada order.
- Midtrans Snap Production membuat checkout. Webhook memeriksa signature dan membaca status resmi sebelum mengubah order; pembayaran sah membuat satu outbox fulfillment.
- Worker Digiflazz Production memakai `ref_id` tetap. Respons dan webhook bertanda tangan memperbarui status; hasil pending atau timeout tidak otomatis dianggap gagal final.
- Status order publik memerlukan nomor order dan kode akses acak. Panel admin menampilkan katalog dan pesanan.

## Pemeriksaan VPS — 12 Desember 2026 (WIB)

- Branch `main` aktif di VPS. Storefront dan `/api/health` merespons HTTP 200; PostgreSQL, Nginx, dan `mocca-topup` aktif. Unit `mocca-fulfill` sudah terpasang, tetapi tetap disabled dan inactive. Periksa `git log -1` untuk commit terkini.
- `/etc/mocca-topup.env` memiliki `MIDTRANS_IS_PRODUCTION=true`, `DIGIFLAZZ_TESTING=false`, dan `APP_URL=https://moccatopup.com`. Semua nama variabel kredensial wajib terisi; nilainya tidak dicatat di sini.
- Dari VPS, Midtrans Production status API menerima kredensial dan mengembalikan HTTP 200 dengan `status_code=404` untuk nomor pemeriksaan yang memang tidak ada. Digiflazz Production cek saldo menerima autentikasi dan price list merespons HTTP 200. Respons HTTP 200 saja tidak membuktikan kanal pembayaran Midtrans telah aktif.
- IP keluar VPS `72.62.124.232`. Kecocokannya dengan whitelist **Production IP** di dashboard Digiflazz belum dapat dilihat langsung.
- Database VPS berisi satu produk Mobile Legends dan satu varian `MT-MLBB-5`, keduanya nonaktif. Modal varian Rp1.565, margin Rp79, harga jual Rp1.644. Digiflazz Production menampilkan SKU buyer/seller aktif dan saldo Rp14.853 pada pemeriksaan terakhir. Satu order baru `MC-D27B03BEA77315A3` dibuat dari storefront dengan total Rp1.644, tetapi belum dapat dibayar; payment `pending`, fulfillment `waiting`, outbox kosong. Katalog ditutup segera setelah order dibuat. Jangan buat order tambahan untuk diagnosis.
- Dump PostgreSQL berada di `.private/mocca-topup-20261212.dump` pada komputer lokal, di luar VPS. SHA-256: `d70c52c06fc0b4ab57b6fb0c1567880d52bd682e05d9c75cb6731dc4b12096c5`. Restore ke database sementara lulus; hasilnya satu produk, nol order, satu admin. Dump ini adalah salinan titik waktu, bukan jadwal backup berkala.
- Backup terbaru setelah order pending berada di `.private/mocca-topup-20261212-pending.dump` di luar VPS. SHA-256 lokal dan VPS cocok: `3b6e0e7c621b91f971d006f042a338cd0dbef6e6612ed3c5fa6dd4042a3abac2`. Restore terpisah lulus dengan satu produk, satu varian, satu order, dan nol outbox.
- Backup manual terbaru setelah akun produksi pertama dibuat berada di `.private/mocca-topup-20261212-post-account.dump` pada komputer lokal. SHA-256 lokal dan VPS cocok: `30839f6a140939bd93e5c3d1995c56d89deb90d4e47f06835acda69f0fea868e`. Restore terpisah pada VPS lulus dengan satu akun, satu order, dan satu produk. Database uji dan dump sementara di VPS telah dihapus. Salinan ini belum terenkripsi dan belum menjadi backup terjadwal.
- PostgreSQL port 5432 dan aplikasi port 3003 hanya mendengarkan di loopback. Sertifikat HTTPS `moccatopup.com` berlaku hingga 11 Maret 2027; `certbot.timer` aktif dan enabled. `ufw` tidak aktif pada VPS bersama ini; aturan firewall upstream belum diverifikasi. Backup offsite yang dibuat di sesi ini masih manual, belum ada jadwal backup rutin.
- Persiapan backup terenkripsi terjadwal ada di `deploy/BACKUP.md`: dump harian ke repositori restic S3 compatible di luar VPS, retensi, serta restore mingguan ke database sementara. `restic` 0.16.4, skrip root-owned, dan unit systemd sudah dipasang pada VPS; sintaks Bash, unit, dan jadwal lulus validasi. Pemilik belum memiliki bucket offsite, sehingga kedua timer tetap disabled. Komputer lokal tidak terlibat dalam rancangan jadwal ini.
- Browser dashboard provider tidak tersedia pada sesi ini. Pemilik mengonfirmasi bahwa Payment Notification URL Midtrans Production benar dan uji notifikasi mendapat HTTP 200; webhook Digiflazz Production, kecocokan secret, dan Production IP `72.62.124.232` juga benar. Pengaturan dashboard tersebut diverifikasi melalui konfirmasi pemilik, bukan pembacaan langsung oleh agen. Ping bertanda tangan Digiflazz sebelumnya berhasil melalui HTTPS.
- Checkout Midtrans Production untuk order baru menampilkan “no payment channel available”. Pemilik memastikan aktivasi akun masih diproses dan daftar Payment Channels Production belum memiliki kanal aktif. Status API order itu HTTP 200 dengan `status_code=404` (“Transaction doesn't exist”), konsisten dengan belum dipilihnya metode bayar. Tidak ada panggilan transaksi Digiflazz untuk order ini. Order ini **belum berhasil** dan tidak boleh ditandai sukses secara manual.

## Gerbang melanjutkan uji produksi

1. Di dashboard Midtrans Production, periksa status aktivasi akun serta **Settings → Snap Preferences → Payment Channels**. Pastikan setidaknya satu kanal yang disetujui berada pada daftar aktif dan pengaturan disimpan. Lihat [panduan kanal Snap](https://docs.midtrans.com/docs/switching-to-production-mode) dan [aktivasi kanal](https://docs.midtrans.com/docs/activation-of-payment-methods-that-havent-been-active-yet). Jangan beralih ke Sandbox.
2. Setelah kanal aktif, periksa apakah tautan pembayaran order `MC-D27B03BEA77315A3` masih berlaku dan menampilkan kanal. Jika tidak berlaku, jangan ulangi order secara otomatis; tinjau status Midtrans dan database sebelum memutuskan satu order uji pengganti.
3. Cek ulang saldo dan modal Digiflazz. Pemilik menyetujui harga jual uji Rp1.644. Untuk Mobile Legends, Digiflazz menjelaskan `customer_no` sebagai gabungan User ID dan Zone ID; worker menggabungkannya tanpa pemisah. Pola formulir saat ini hanya menerima User ID 5–20 digit dan Zone ID 3–10 digit. Lihat [daftar harga Digiflazz](https://digiflazz.com/daftar-harga/VDzZDM/prepaid).
4. Setelah pembayaran sah, awasi callback dan outbox. Jalankan worker `--production-order=MC-D27B03BEA77315A3` yang terbatas pada order tersebut, lalu cek status Digiflazz sampai final. Jangan kirim ulang order lama `MC-CECA03B7C1D0B596`.
5. Setelah transaksi sukses, aktifkan unit `mocca-fulfill` yang sudah terpasang dan buka nominal berikutnya secara bertahap. Uji gagal, pending, callback duplikat, dan timeout dengan simulasi atau notifikasi sah tanpa membuat topup tambahan. Atur jadwal backup ke lokasi di luar VPS sebelum menerima order rutin.

## Riwayat uji sebelum VPS Production

Order `MC-CECA03B7C1D0B596` pernah dibayar di Midtrans Sandbox dan berhasil di Digiflazz Production RC `00` pada lingkungan lokal. Ini bukan order pada database VPS; jangan gunakan ulang. Masalah autentikasi Digiflazz RC `41` saat itu selesai setelah mode akun Digiflazz diubah ke Production. Skrip `preflight-live-test.mjs` dan opsi `--live-test-order` adalah alat historis khusus kondisi Sandbox tersebut, bukan prosedur produksi saat ini.
