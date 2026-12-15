import { createHmac, randomUUID } from "node:crypto";

const clientId = process.env.DOKU_CLIENT_ID;
const secret = process.env.DOKU_SECRET_KEY;
if (!clientId || !secret) throw new Error("DOKU_CLIENT_ID dan DOKU_SECRET_KEY sandbox wajib diatur");
const production = process.argv.includes("--production") || process.env.DOKU_IS_PRODUCTION === "true";
console.log(`Client ID format: length=${clientId.length}, whitespace=${/\s/.test(clientId)}, outer_quotes=${/^["']|["']$/.test(clientId)}`);
const requestId = randomUUID();
const timestamp = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
const target = `/orders/v1/status/MC-CONNECTION-CHECK-${randomUUID().slice(0, 8).toUpperCase()}`;
const components = [`Client-Id:${clientId}`, `Request-Id:${requestId}`, `Request-Timestamp:${timestamp}`, `Request-Target:${target}`].join("\n");
const signature = `HMACSHA256=${createHmac("sha256", secret).update(components).digest("base64")}`;
const response = await fetch(`https://${production ? "api.doku.com" : "api-sandbox.doku.com"}${target}`, {
  headers: { "Client-Id": clientId, "Request-Id": requestId, "Request-Timestamp": timestamp, Signature: signature, Accept: "application/json" },
  signal: AbortSignal.timeout(12000), cache: "no-store",
});
console.log(`DOKU ${production ? "Production" : "Sandbox"} status check: HTTP ${response.status}`);
const payload = await response.json().catch(() => null);
if (payload && typeof payload === "object") {
  const code = payload.error?.code ?? payload.error_code ?? payload.responseCode ?? payload.code;
  const message = payload.error?.message ?? payload.message ?? payload.responseMessage;
  if (code) console.log(`DOKU response code: ${String(code).slice(0, 80)}`);
  if (typeof message === "string") console.log(`DOKU response: ${message.slice(0, 160)}`);
}
if (response.status === 401 || response.status === 403) throw new Error("DOKU menolak autentikasi sandbox");
if (response.status >= 500) throw new Error("DOKU sandbox sedang gagal merespons");
