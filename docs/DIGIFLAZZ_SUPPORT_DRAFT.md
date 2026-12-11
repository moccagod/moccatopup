# Draf untuk dukungan Digiflazz

> Arsip: masalah RC 41 tampaknya selesai setelah mode akun diubah ke Production. Pesanan baru `MC-CECA03B7C1D0B596` mendapat RC 00 dan 5 Diamond diterima. Draf di bawah tidak perlu dikirim kecuali RC 41 muncul lagi.

Subjek: API Buyer Production mengembalikan RC 41 pada cek saldo dan topup

Halo tim Digiflazz,

Mohon bantu periksa konfigurasi API Buyer Production akun kami. Dengan username API dan Production Key yang sama, `POST /v1/price-list` pernah berhasil mengembalikan SKU Mobile Legends `MT-MLBB-5`, tetapi `POST /v1/cek-saldo` mengembalikan HTTP 400, RC `41` (signature tidak valid). Dua permintaan `POST /v1/transaction` juga ditolak HTTP 400, RC `41`, untuk ref_id `MC-59D084F714F8532E` dan `MC-36429BD013AACA0B`. Sesuai dokumentasi RC 41, transaksi tersebut tidak terbentuk. Kami tidak akan mengirim ulang kedua ref_id itu.

Signature dihitung dengan MD5 dari `username + Production Key + "pricelist"` untuk daftar harga, `username + Production Key + "depo"` untuk cek saldo, dan `username + Production Key + ref_id` untuk transaksi. Request dikirim sebagai JSON dengan `Content-Type: application/json`. Transaksi memakai `testing: false` dan `max_price: 2500`.

IP keluar yang sebelumnya dilaporkan oleh Digiflazz: `103.130.18.144`. Kami sudah memastikan IP ini tercatat di whitelist **Production** pada Pengaturan Koneksi API. Mohon konfirmasi username API serta Production Key yang aktif pada akun ini memang berlaku untuk ketiga endpoint tersebut. Apakah ada pembatasan akun atau konfigurasi tambahan yang dapat menyebabkan daftar harga berhasil tetapi cek saldo dan transaksi ditolak RC 41?

Kami dapat memberikan waktu request dan identitas akun melalui kanal dukungan yang aman. Mohon jangan meminta Production Key dalam percakapan terbuka.

Referensi dokumentasi: https://developer.digiflazz.com/api/buyer/cek-saldo/ , https://developer.digiflazz.com/api/buyer/topup/ , https://developer.digiflazz.com/api/buyer/response-code/ , https://developer.digiflazz.com/api/buyer/persiapan/ .
