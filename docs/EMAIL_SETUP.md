# Menyiapkan email akun

Mocca Topup memakai Resend untuk email verifikasi dan reset kata sandi. Paket Free saat pemeriksaan 12 Desember 2026 adalah $0/bulan, 3.000 email/bulan, dan 100 email/hari. Periksa [harga terbaru](https://resend.com/pricing) sebelum memilih paket berbayar.

1. Masuk atau daftar di [Resend](https://resend.com). Di menu Domains, cari `moccatopup.com`. Jika belum ada, tambahkan sebagai domain pengirim.
2. Resend akan menampilkan record DNS SPF, DKIM, dan mungkin MX. Salin **nilai persis dari dashboard**, jangan menebak record. Nameserver publik `moccatopup.com` saat pemeriksaan ini adalah `hermes.dns-parking.com` dan `artemis.dns-parking.com`; menurut [Hostinger](https://www.hostinger.com/support/8671230-how-to-look-up-domain-nameservers-at-hostinger/), format `dns-parking.com` biasanya berarti zona DNS dikelola di Hostinger. Tambahkan record tersebut lewat DNS / Nameservers pada akun Hostinger yang mengelola domain.
3. Kembali ke Resend dan tekan Verify. Tunggu sampai status kemampuan **sending** terverifikasi. [Resend menjelaskan status verifikasi dan record yang belum cocok](https://resend.com/changelog/domain-verification-events).
4. Di API Keys, buat key dengan izin **Sending access** untuk domain itu. Simpan key sebagai `RESEND_API_KEY` pada environment server, bukan di repo atau chat. Isi `ACCOUNT_EMAIL_FROM=akun@moccatopup.com` (alamat pengirim pada domain terverifikasi) dan pastikan `APP_URL=https://moccatopup.com`. [Panduan izin API key](https://resend.com/changelog/new-api-key-permissions).
5. Setelah deploy dan migrasi, uji registrasi dengan email yang Anda kuasai, buka tautan verifikasi, lalu uji reset kata sandi. Periksa dashboard Resend jika email belum diterima.

Pada pemeriksaan DNS publik terakhir, belum terlihat record `send.moccatopup.com` atau `resend._domainkey.moccatopup.com`. Ini tidak membuktikan status akun Resend; dashboard adalah sumber pasti.
