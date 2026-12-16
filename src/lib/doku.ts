import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";

const checkoutPath = "/checkout/v1/payment";
const notificationPath = "/api/webhooks/doku";
const paymentMethods = [
  "QRIS", "EMONEY_DOKU", "EMONEY_OVO", "EMONEY_DANA", "EMONEY_SHOPEEPAY", "EMONEY_LINKAJA",
  "VIRTUAL_ACCOUNT_BCA", "VIRTUAL_ACCOUNT_BANK_MANDIRI", "VIRTUAL_ACCOUNT_BANK_SYARIAH_MANDIRI",
  "VIRTUAL_ACCOUNT_DOKU", "VIRTUAL_ACCOUNT_BRI", "VIRTUAL_ACCOUNT_BNI", "VIRTUAL_ACCOUNT_BANK_PERMATA",
  "VIRTUAL_ACCOUNT_BANK_CIMB", "VIRTUAL_ACCOUNT_BANK_DANAMON", "VIRTUAL_ACCOUNT_BNC", "VIRTUAL_ACCOUNT_BTN",
  "VIRTUAL_ACCOUNT_MAYBANK", "VIRTUAL_ACCOUNT_SINARMAS", "VIRTUAL_ACCOUNT_BANK_BJB",
];
export function selectedDokuMethods() {
  const configured = process.env.DOKU_PAYMENT_METHODS?.split(",").map(value => value.trim()).filter(Boolean);
  if (!configured?.length) return ["QRIS"];
  if (configured.some(value => !paymentMethods.includes(value))) throw new Error("DOKU_PAYMENT_METHODS berisi kanal tidak dikenal");
  return configured;
}
export const DOKU_VA_FEE = 4_500;
export function dokuMethodsFor(method: "doku" | "doku_va") {
  const methods = selectedDokuMethods();
  const selected = methods.filter(value => method === "doku_va" ? value.startsWith("VIRTUAL_ACCOUNT_") : value === "QRIS");
  if (!selected.length) throw new Error("Kanal DOKU belum aktif");
  return selected;
}
const baseUrl = () => process.env.DOKU_IS_PRODUCTION === "true" ? "https://api.doku.com" : "https://api-sandbox.doku.com";

function credentials() {
  const clientId = process.env.DOKU_CLIENT_ID;
  const secret = process.env.DOKU_SECRET_KEY;
  if (!clientId || !secret) throw new Error("Kredensial DOKU belum diatur");
  return { clientId, secret };
}

export function dokuSignature(clientId: string, requestId: string, timestamp: string, target: string, body: string, secret: string) {
  const digest = createHash("sha256").update(body).digest("base64");
  const components = [`Client-Id:${clientId}`, `Request-Id:${requestId}`, `Request-Timestamp:${timestamp}`, `Request-Target:${target}`, `Digest:${digest}`];
  return `HMACSHA256=${createHmac("sha256", secret).update(components.join("\n")).digest("base64")}`;
}

export function validDokuNotification(headers: Headers, body: string) {
  const { clientId, secret } = credentials();
  const receivedClient = headers.get("client-id");
  const requestId = headers.get("request-id");
  const timestamp = headers.get("request-timestamp");
  const signature = headers.get("signature");
  if (receivedClient !== clientId || !requestId || !timestamp || !signature || !/^HMACSHA256=[A-Za-z0-9+/]{43}=$/.test(signature)) return false;
  const time = Date.parse(timestamp);
  if (!Number.isFinite(time) || Math.abs(Date.now() - time) > 15 * 60_000) return false;
  const expected = dokuSignature(clientId, requestId, timestamp, notificationPath, body, secret);
  return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

export async function createDokuCheckoutSession(invoice: string, amount: number, finishUrl: string, methods = selectedDokuMethods()) {
  const { clientId, secret } = credentials();
  if (new URL(finishUrl).hostname === "moccatopup.com" && process.env.DOKU_IS_PRODUCTION !== "true") throw new Error("Checkout produksi tidak boleh memakai DOKU Sandbox");
  if (!/^(MC|WT|JK)-[A-F0-9]{16}$/.test(invoice) || !Number.isSafeInteger(amount) || amount < 1) throw new Error("Permintaan DOKU tidak valid");
  const requestId = randomUUID();
  const timestamp = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const notificationUrl = new URL(notificationPath, process.env.APP_URL ?? new URL(finishUrl).origin);
  if (process.env.DOKU_IS_PRODUCTION === "true" && notificationUrl.protocol !== "https:") throw new Error("URL notifikasi DOKU produksi harus HTTPS");
  const body = JSON.stringify({ order: { invoice_number: invoice, amount, callback_url: finishUrl, callback_url_result: finishUrl, auto_redirect: true }, payment: { payment_due_date: 60, payment_method_types: methods }, additional_info: { override_notification_url: notificationUrl.toString() } });
  const response = await fetch(`${baseUrl()}${checkoutPath}`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(12000),
    headers: { "Content-Type": "application/json", Accept: "application/json", "Client-Id": clientId, "Request-Id": requestId, "Request-Timestamp": timestamp, Signature: dokuSignature(clientId, requestId, timestamp, checkoutPath, body, secret) },
    body,
  });
  if (!response.ok) throw new Error(`DOKU checkout HTTP ${response.status}`);
  const raw = await response.text();
  const responseTimestamp = response.headers.get("response-timestamp");
  const responseSignature = response.headers.get("signature");
  if (!responseTimestamp || !responseSignature || response.headers.get("client-id") !== clientId || response.headers.get("request-id") !== requestId) throw new Error("Header respons DOKU tidak lengkap");
  const responseDigest = createHash("sha256").update(raw).digest("base64");
  const components = [`Client-Id:${clientId}`, `Request-Id:${requestId}`, `Response-Timestamp:${responseTimestamp}`, `Request-Target:${checkoutPath}`, `Digest:${responseDigest}`];
  const expected = `HMACSHA256=${createHmac("sha256", secret).update(components.join("\n")).digest("base64")}`;
  if (responseSignature.length !== expected.length || !timingSafeEqual(Buffer.from(responseSignature), Buffer.from(expected))) throw new Error("Signature respons DOKU tidak valid");
  const data = JSON.parse(raw) as { message?: string[]; response?: { order?: { invoice_number?: string; amount?: number | string }; payment?: { url?: string; payment_method_types?: string[] } } };
  if (!data.message?.includes("SUCCESS") || data.response?.order?.invoice_number !== invoice || Number(data.response.order.amount) !== amount) throw new Error("Respons checkout DOKU tidak cocok");
  const url = data.response?.payment?.url;
  const allowed = process.env.DOKU_IS_PRODUCTION === "true" ? ["jokul.doku.com", "checkout.doku.com"] : ["sandbox.doku.com", "jokul-sandbox.doku.com"];
  if (!url) throw new Error(`Respons DOKU tidak memuat payment.url (fields: ${Object.keys(data).join(",")}; message: ${String(JSON.stringify((data as { message?: unknown }).message)).slice(0, 200)})`);
  const parsed = new URL(url);
  if (!allowed.includes(parsed.hostname) || parsed.protocol !== "https:") throw new Error(`Host checkout DOKU tidak dikenal: ${parsed.hostname}`);
  const responseMethods = data.response?.payment?.payment_method_types ?? [];
  if (methods.length === 1 && methods[0] === "QRIS" && !responseMethods.includes("QRIS")) throw new Error("Kanal QRIS DOKU belum aktif");
  return { url, methods: responseMethods };
}

export async function createDokuCheckout(invoice: string, amount: number, finishUrl: string, methods?: string[]) {
  return (await createDokuCheckoutSession(invoice, amount, finishUrl, methods)).url;
}
