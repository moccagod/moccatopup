import { logEvent } from "@/lib/log";

type NewOrder = {
  kind: "Topup" | "Joki";
  number: string;
  adminId?: string;
  item: string;
  amount: number;
  paid: boolean;
};

export async function notifyAdminNewOrder(order: NewOrder): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;

  const path = order.kind === "Joki" ? `/admin/joki/${order.adminId}` : `/admin/orders/${order.number}`;
  const baseUrl = process.env.APP_URL?.replace(/\/$/, "");
  const text = [
    `Pesanan ${order.kind} baru`,
    `Nomor: ${order.number}`,
    `Layanan: ${order.item}`,
    `Total: Rp${order.amount.toLocaleString("id-ID")}`,
    `Pembayaran: ${order.paid ? "Lunas (MocCash)" : "Menunggu pembayaran"}`,
    baseUrl && (order.kind !== "Joki" || order.adminId) ? `Admin: ${baseUrl}${path}` : "",
  ].filter(Boolean).join("\n");

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: AbortSignal.timeout(3000),
      cache: "no-store",
    });
    if (!response.ok) logEvent("error", "telegram_notification_failed", { status: response.status, kind: order.kind });
  } catch {
    logEvent("error", "telegram_notification_failed", { kind: order.kind });
  }
}
