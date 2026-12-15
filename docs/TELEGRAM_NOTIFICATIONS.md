# Notifikasi pesanan ke Telegram

1. Buka [@BotFather](https://t.me/BotFather), kirim `/newbot`, lalu simpan token bot.
2. Buka bot yang baru dibuat dan kirim `/start` dari akun Telegram yang akan menerima notifikasi.
3. Buka `https://api.telegram.org/bot<TOKEN>/getUpdates` di browser. Ambil angka `message.chat.id` dari respons. Jangan bagikan URL bertoken ini.
4. Isi `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID` di `.env.local` (lokal) atau konfigurasi environment produksi, lalu mulai ulang aplikasi.

Pesan dikirim ketika pesanan topup atau joki baru tersimpan. Pesan menampilkan status pembayaran saat pembuatan pesanan; pembayaran yang terjadi kemudian tidak mengubah pesan itu. Kegagalan Telegram dicatat di log dan tidak membatalkan pesanan. Token dan chat ID tidak perlu dimasukkan ke browser pelanggan.
