const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.env.TELEGRAM_CHAT_ID;
if (!token || !chatId) {
  console.error("Konfigurasi Telegram belum lengkap.");
  process.exit(1);
}

const messages = process.argv.includes("--samples") ? [
  "[CONTOH — bukan pesanan sungguhan]\nPesanan Topup baru\nNomor: MC-CONTOH001\nLayanan: Mobile Legends 86 Diamond\nTotal: Rp20.000\nPembayaran: Menunggu pembayaran",
  "[CONTOH — bukan pesanan sungguhan]\nPesanan Joki baru\nNomor: JK-CONTOH001\nLayanan: Joki Rank (10 bintang)\nTotal: Rp100.000\nPembayaran: Lunas (MocCash)",
] : ["Tes notifikasi Mocca Topup: bot sudah terhubung."];

try {
  for (const text of messages) {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: AbortSignal.timeout(8000),
    });
    const result = await response.json();
    if (!result.ok) throw new Error(`HTTP ${response.status}: ${result.description ?? "Unknown error"}`);
  }
  console.log(`${messages.length} pesan berhasil dikirim.`);
} catch (error) {
  console.error(`Pesan uji gagal: ${error instanceof Error ? error.message : "Unknown error"}`);
  process.exitCode = 1;
}
