# Deployment VPS: moccatopup.com

Jalankan langkah berikut di Ubuntu VPS. Jangan unggah `.env.local` ke GitHub. Simpan kunci hanya di `/etc/mocca-topup.env` dengan editor interaktif.

## Kode dan database

1. Arahkan record A `@` dan `www` ke `72.62.124.232` di penyedia DNS. Hapus record A/AAAA yang bertentangan. Pastikan `dig +short moccatopup.com` dan `dig +short www.moccatopup.com` menunjukkan IP tersebut.
2. Pasang Node.js 20.9+, PostgreSQL 15+, Nginx, dan Certbot dengan plugin Nginx. Buka port 22, 80, dan 443 pada firewall VPS.
3. Buat user layanan: `useradd --system --home /opt/mocca-topup --shell /usr/sbin/nologin mocca`. Clone repo GitHub ke `/opt/mocca-topup/current` dan jalankan `chown -R mocca:mocca /opt/mocca-topup`.
4. Buat role PostgreSQL `mocca` dengan password acak dan database `mocca_topup` miliknya. Batasi PostgreSQL ke loopback; jangan buka port 5432 ke internet.
5. Salin `deploy/production.env.example` ke `/etc/mocca-topup.env`. Isi URL database VPS, Midtrans **Production Server Key**, **Production Signature Secret Key**, dan Digiflazz **Production Key**. Pertahankan `APP_URL=https://moccatopup.com`, `MIDTRANS_IS_PRODUCTION=true`, dan `DIGIFLAZZ_TESTING=false`. Jalankan `chown root:mocca /etc/mocca-topup.env` dan `chmod 640 /etc/mocca-topup.env`. Jangan simpan `ADMIN_PASSWORD` di file runtime ini.
6. Jalankan `npm ci` di direktori proyek, kemudian muat environment dengan `set -a; . /etc/mocca-topup.env; set +a` dan jalankan `node scripts/migrate.mjs`. Buat admin pertama dengan `ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/create-admin.mjs`. Password minimal 16 karakter; masukkan lewat shell interaktif tanpa menyimpannya di riwayat perintah.

## Aplikasi dan TLS

1. Jalankan `npm run typecheck`, `npm run lint`, dan `npm run build` sebagai user `mocca` di `/opt/mocca-topup/current`.
2. Salin dua contoh service di folder ini ke `/etc/systemd/system/` tanpa akhiran `.example`. Periksa path Node dengan `command -v node`, lalu sesuaikan `ExecStart` bila bukan `/usr/bin/node`.
3. Jalankan `systemctl daemon-reload`, `systemctl enable --now mocca-topup`, lalu `curl -fsS http://127.0.0.1:3003/api/health`.
4. Salin `deploy/nginx.conf.example` ke `/etc/nginx/sites-available/mocca-topup`, aktifkan symlink di `sites-enabled`, uji dengan `nginx -t`, lalu reload Nginx. Setelah DNS mengarah ke VPS, jalankan `certbot --nginx -d moccatopup.com -d www.moccatopup.com`. Periksa `https://moccatopup.com/api/health` dari luar VPS.

## Pembayaran dan topup

1. Di dashboard Midtrans **Production**, atur Payment Notification URL ke `https://moccatopup.com/api/webhooks/midtrans`. Aplikasi memakai Snap Redirect dan mengisi finish URL per transaksi. Periksa uji notifikasi dashboard sampai respons HTTP 200. Periksa juga status aktivasi akun dan **Settings → Snap Preferences → Payment Channels**: kanal yang disetujui harus ada dalam daftar aktif. Pembuatan tautan Snap dapat berhasil meski checkout kemudian menampilkan “no payment channel available”.
2. Di Digiflazz, pilih mode **Production**, masukkan IP keluar VPS ke **Production IP**, dan atur webhook `https://moccatopup.com/api/webhooks/digiflazz` dengan secret yang sama seperti `DIGIFLAZZ_WEBHOOK_SECRET`. Jalankan `curl -4 https://api.ipify.org` dari VPS untuk melihat IP keluar; IP itu belum tentu sama dengan IP SSH.
3. Jalankan `node scripts/check-integrations.mjs` dengan environment produksi yang sudah dimuat. Pemeriksaan ini hanya membaca status order fiktif Midtrans, saldo Digiflazz, dan daftar harga; tidak membuat transaksi.
4. Setelah SKU, harga, saldo, dan kanal pembayaran dicek, buka hanya satu nominal uji untuk membuat satu order baru, lalu tutup kembali katalog. Setelah pembayaran sah, jalankan `node scripts/fulfill.mjs --production-order=MC-...` dengan environment server untuk memproses hanya order itu. Worker ini membatasi SKU ke `MT-MLBB-5` dan modal maksimal Rp2.500. Setelah status topup final sukses, aktifkan service `mocca-fulfill` untuk order rutin; buka produk dan nominal lain secara bertahap.

## Operasional

- Periksa `systemctl status mocca-topup mocca-fulfill` dan `journalctl -u mocca-topup -u mocca-fulfill -n 100 --no-pager`.
- Buat backup PostgreSQL berkala ke lokasi terpisah dari VPS, lalu uji pemulihannya. Pantau sertifikat dengan `systemctl status certbot.timer`.
- Saat update kode: tarik commit yang dipilih, `npm ci`, `npm run build`, jalankan migrasi, lalu restart dua service. Simpan backup database sebelum migrasi.

## Tahap 4: joki

- Migrasi `010`–`012` menambah layanan joki, checkout, pembayaran, kredensial terenkripsi, pengumuman, dan catatan admin. Buat dump PostgreSQL baru dan uji restore sebelum menerapkannya pada VPS.
- Biarkan `JOKI_BOOKING_ENABLED=false` saat rilis awal. Semua rank joki juga nonaktif di database. Halaman dan panel dapat ditinjau tanpa menerima pesanan.
- Sebelum membuka pemesanan, isi `JOKI_CREDENTIALS_KEY` dengan 32 byte acak dalam format hex (64 karakter) di `/etc/mocca-topup.env`. Simpan salinan kunci di tempat aman di luar VPS, terpisah dari backup database. Jangan menaruhnya di Git atau log.
- Pasang `deploy/mocca-joki-purge.service.example` dan `deploy/mocca-joki-purge.timer.example` sebagai unit systemd, periksa path Node dan direktori kerja, lalu aktifkan timer. Skrip menghapus kredensial permintaan pending lebih dari dua hari dan kredensial tersisa lebih dari 30 hari.
- Pastikan kanal Midtrans Production, backup offsite terjadwal beserta restore, dan prosedur refund pembatalan joki berbayar siap sebelum mengaktifkan `JOKI_BOOKING_ENABLED` atau rank. Pembukaan joki tidak mengubah mode Midtrans/Digiflazz, produk topup, maupun worker fulfillment.

Rujukan: [Midtrans Access Keys](https://docs.midtrans.com/docs/access-keys), [Midtrans notification](https://docs.midtrans.com/docs/https-notification-webhooks), [Digiflazz buyer setup](https://developer.digiflazz.com/api/buyer/persiapan/), [Digiflazz webhook](https://developer.digiflazz.com/api/buyer/webhook/).
