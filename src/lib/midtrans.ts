import { createHash, timingSafeEqual } from "node:crypto";

const serverKey = () => { if (!process.env.MIDTRANS_SERVER_KEY) throw new Error("MIDTRANS_SERVER_KEY belum diatur"); return process.env.MIDTRANS_SERVER_KEY; };
const base = () => process.env.MIDTRANS_IS_PRODUCTION === "true" ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com";
const apiBase = () => process.env.MIDTRANS_IS_PRODUCTION === "true" ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com";
const auth = () => `Basic ${Buffer.from(`${serverKey()}:`).toString("base64")}`;

export async function createSnap(orderNumber: string, amount: number, itemName: string, finishUrl: string, email?: string, itemId = "ml-topup", enabledPayments?: string[], phone?: string) {
  const response = await fetch(`${base()}/snap/v1/transactions`, { method: "POST", headers: { Authorization: auth(), "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ transaction_details: { order_id: orderNumber, gross_amount: amount }, item_details: [{ id: itemId, price: amount, quantity: 1, name: itemName.slice(0, 50) }], callbacks: { finish: finishUrl, error: finishUrl }, ...(enabledPayments ? { enabled_payments: enabledPayments } : {}), ...(email || phone ? { customer_details: { ...(email ? { email } : {}), ...(phone ? { phone } : {}) } } : {}) }), signal: AbortSignal.timeout(12000), cache: "no-store" });
  if (!response.ok) throw new Error(`Midtrans create HTTP ${response.status}`);
  const data = await response.json() as { redirect_url?: string };
  const allowed = process.env.MIDTRANS_IS_PRODUCTION === "true" ? "app.midtrans.com" : "app.sandbox.midtrans.com";
  if (!data.redirect_url || new URL(data.redirect_url).hostname !== allowed) throw new Error("Midtrans redirect URL tidak valid");
  return data.redirect_url;
}

export type MidtransNotice = { order_id?: string; status_code?: string; gross_amount?: string; signature_key?: string; transaction_status?: string; fraud_status?: string; transaction_id?: string };
export function validSignature(n: MidtransNotice) {
  const secret = process.env.MIDTRANS_SIGNATURE_KEY;
  if (!secret || !n.order_id || !n.status_code || !n.gross_amount || !n.signature_key || !/^[a-f0-9]{128}$/i.test(n.signature_key)) return false;
  const expected = createHash("sha512").update(n.order_id+n.status_code+n.gross_amount+secret).digest();
  return timingSafeEqual(expected, Buffer.from(n.signature_key, "hex"));
}
export async function getMidtransStatus(orderNumber: string): Promise<MidtransNotice> {
  const response = await fetch(`${apiBase()}/v2/${encodeURIComponent(orderNumber)}/status`, { headers: { Authorization: auth(), Accept: "application/json" }, signal: AbortSignal.timeout(12000), cache: "no-store" });
  if (!response.ok) throw new Error(`Midtrans status HTTP ${response.status}`);
  return response.json();
}
