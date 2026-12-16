import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";

process.env.DOKU_CLIENT_ID = "TEST-CLIENT";
process.env.DOKU_SECRET_KEY = "test-secret";
process.env.DOKU_IS_PRODUCTION = "false";

const { createDokuCheckout, dokuSignature, validDokuNotification } = await import("../src/lib/doku.ts");
const invoice = "MC-1234567890ABCDEF";
const target = "/checkout/v1/payment";
let calls = 0;

globalThis.fetch = async (url, options) => {
  calls++;
  assert.equal(url, `https://api-sandbox.doku.com${target}`);
  assert.equal(options.method, "POST");
  const request = JSON.parse(options.body);
  assert.equal(request.order.invoice_number, invoice);
  assert.equal(request.order.amount, 20000);
  assert.equal(request.additional_info.override_notification_url, "http://localhost:3000/api/webhooks/doku");
  assert.equal(options.headers.Signature, dokuSignature("TEST-CLIENT", options.headers["Request-Id"], options.headers["Request-Timestamp"], target, options.body, "test-secret"));
  const body = JSON.stringify({ message: ["SUCCESS"], response: { order: { invoice_number: invoice, amount: 20000 }, payment: { url: "https://sandbox.doku.com/checkout-link-v2/example", payment_method_types: ["QRIS"] } } });
  const timestamp = "2026-12-13T00:00:00Z";
  const digest = createHash("sha256").update(body).digest("base64");
  const message = [`Client-Id:TEST-CLIENT`, `Request-Id:${options.headers["Request-Id"]}`, `Response-Timestamp:${timestamp}`, `Request-Target:${target}`, `Digest:${digest}`].join("\n");
  const signature = `HMACSHA256=${createHmac("sha256", "test-secret").update(message).digest("base64")}`;
  return new Response(body, { status: 200, headers: { "Client-Id": "TEST-CLIENT", "Request-Id": options.headers["Request-Id"], "Response-Timestamp": timestamp, Signature: calls === 1 ? signature : "HMACSHA256=" + "A".repeat(43) + "=" } });
};

assert.equal(await createDokuCheckout(invoice, 20000, "http://localhost:3000/order/" + invoice), "https://sandbox.doku.com/checkout-link-v2/example");
await assert.rejects(createDokuCheckout(invoice, 20000, "http://localhost:3000/order/" + invoice), /Signature respons DOKU/);

const raw = JSON.stringify({ order: { invoice_number: invoice, amount: 20000 }, transaction: { status: "SUCCESS" } });
const timestamp = new Date().toISOString();
const headers = new Headers({ "Client-Id": "TEST-CLIENT", "Request-Id": "notification-1", "Request-Timestamp": timestamp, Signature: dokuSignature("TEST-CLIENT", "notification-1", timestamp, "/api/webhooks/doku", raw, "test-secret") });
assert.equal(validDokuNotification(headers, raw), true);
assert.equal(validDokuNotification(headers, raw.replace("20000", "20001")), false);
console.log("DOKU checkout signature, response validation, and notification signature passed");
