# Mocca Topup

Storefront Mobile Legends, panel katalog, checkout Midtrans, dan fulfillment Digiflazz. Saat ini Midtrans memakai Sandbox, sedangkan Digiflazz dikonfigurasi untuk Production. Transaksi Digiflazz Production memotong saldo nyata.

## Menjalankan lokal

1. Gunakan Node.js 20.9+ dan PostgreSQL 15+.
2. `npm install`
3. Salin `.env.example` ke `.env.local`, lalu isi `DATABASE_URL` dengan database lokal. Jika memakai Docker Desktop, jalankan `docker compose --env-file .env.local -f compose.dev.yaml up -d` untuk PostgreSQL lokal di port host `5433`. Untuk skrip Node, muat variabel dari file itu dengan `node --env-file=.env.local scripts/migrate.mjs` dan `node --env-file=.env.local scripts/create-admin.mjs`. Isi `ADMIN_EMAIL` serta `ADMIN_PASSWORD` minimal 16 karakter sebelum membuat admin.
4. `npm run dev`, buka `http://localhost:3000`.

`APP_URL` menentukan halaman status yang dibuka setelah pelanggan selesai dari Midtrans Snap. Untuk pengujian di komputer yang sama, gunakan `http://localhost:3000`. Jika pelanggan membuka situs lewat tunnel atau domain lain, isi `APP_URL` dengan origin publik tersebut lalu mulai ulang server sebelum membuat pesanan baru. URL webhook Midtrans tetap diatur terpisah pada dashboard Midtrans.

Jalankan `npm run typecheck`, `npm run lint`, dan `npm run build` sebelum deploy. `npm run start:local` menjalankan hasil build standalone dengan `.env.local`; `npm run start` dipakai oleh service production yang memasok environment sendiri. Endpoint `/api/health` memeriksa koneksi database. Migrasi bersifat berurutan, transaksional, dan menolak perubahan file yang sudah diterapkan. Untuk uji alur admin lokal, jalankan `node --env-file=.env.local scripts/smoke.mjs` setelah server aktif.

Simpan Digiflazz Production Key sebagai `DIGIFLAZZ_API_KEY` di `.env.local`. Jalankan `node --env-file=.env.local scripts/check-integrations.mjs` untuk memeriksa cek saldo dan daftar harga dengan key yang sama. `DIGIFLAZZ_TESTING` harus `false`.

Mode di dashboard Digiflazz juga harus **Production**. Jika akun masih berbanner "Development Mode", `cek-saldo` dan `transaction` menolak RC 41 walaupun `DIGIFLAZZ_TESTING=false`, `testing:false`, dan signature `md5(username + key + ...)` sudah benar. `price-list` bisa tetap HTTP 200 dalam kondisi ini, jangan dijadikan bukti autentikasi transaksi. Setelah mengubah mode di dashboard, cek ulang dengan `node --env-file=.env.local scripts/check-integrations.mjs`. IP keluar juga harus tercatat di kolom **Production IP** (bukan Development IP); IP publik bisa berubah, jadi cek lagi dengan `curl https://api.ipify.org` sebelum transaksi.

Untuk mengimpor SKU `MT-MLBB` yang aktif di Digiflazz, jalankan `node --env-file=.env.local scripts/import-ml-products.mjs`. Impor hanya menambah nominal yang belum ada. Semua nominal baru tetap nonaktif dengan harga jual awal modal + 5%, dibulatkan ke atas ke rupiah utuh. Pemilihan seller dan kode SKU tetap dilakukan di Digiflazz.

Digiflazz Development tidak digunakan lagi. Worker umum hanya boleh berjalan saat Midtrans juga Production. Selama Midtrans masih Sandbox, worker hanya dapat dijalankan dengan `--live-test-order=MC-...` untuk satu pesanan 5 Diamond yang dipilih secara eksplisit.

Sebelum uji live berikutnya, jalankan `node --env-file=.env.local scripts/preflight-live-test.mjs`. Jangan lanjut jika cek saldo Production menolak kode 41. Setelah `ready:true`, buat dan bayar pesanan 5 Diamond lewat Midtrans Sandbox, lalu jalankan `node --env-file=.env.local scripts/fulfill.mjs --live-test-order=MC-XXXXXXXXXXXXXXXX` dengan nomor pesanan baru. Mode ini hanya menerima SKU `MT-MLBB-5` pada pesanan tersebut, menetapkan `testing=false`, dan membatasi modal maksimal Rp2.500. Hentikan worker lain sebelum checkout dan nonaktifkan nominal 5 Diamond setelah tes jika toko belum siap menerima pesanan lain.

## Deploy awal

Build menghasilkan output `standalone` beserta aset statis dan `public` di direktori artefak. Lihat `deploy/README.md` dan contoh service systemd. Jalankan migrasi sebelum mengganti proses aplikasi. Berikan `DATABASE_URL` melalui environment service, aktifkan TLS di reverse proxy, dan batasi PostgreSQL ke loopback atau jaringan privat. Buat admin dengan skrip sekali, lalu hapus `ADMIN_PASSWORD` dari environment runtime aplikasi. Jangan commit `.env.local`.

Panduan rilis untuk VPS dan domain `moccatopup.com` ada di `deploy/PRODUCTION.md`. Katalog awal tetap nonaktif sampai Midtrans Production, Digiflazz Production, webhook, dan pesanan uji berhasil diverifikasi.

## Arah desain

Arahan visual berada di `docs/DESIGN.md`. Logo transparan dipakai dari `public/logo-transparan.png`; biru dominan logo adalah `#133E87`. Tema komik memakai judul ekspresif, garis panel tebal, bayangan cetak, dan aksen hangat tanpa mengurangi keterbacaan formulir atau harga. Storefront menandai produk yang belum aktif agar tidak menyiratkan transaksi sudah tersedia.
