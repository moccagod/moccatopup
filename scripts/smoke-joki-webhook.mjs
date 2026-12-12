import { registerHooks } from "node:module";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "pg";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server") return { url: pathToFileURL(resolve("node_modules/next/server.js")).href, shortCircuit: true };
    if (specifier.startsWith("@/")) return { url: pathToFileURL(resolve("src", specifier.slice(2) + ".ts")).href, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

process.env.JOKI_CREDENTIALS_KEY = randomBytes(32).toString("hex");
const { encryptJokiCredentials, decryptJokiCredentials } = await import("../src/lib/joki-credentials.ts");
const { POST } = await import("../src/app/api/webhooks/midtrans/route.ts");
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const service = (await client.query("SELECT id FROM joki_services WHERE slug='master'")).rows[0];
if (!service) throw new Error("Joki migration missing");
const fixtures = [];
const verified = new Map();
const originalFetch = globalThis.fetch;
globalThis.fetch = async url => {
  const number = String(url).match(/\/v2\/(JK-[A-F0-9]{16})\/status/)?.[1];
  if (!number || !verified.has(number)) throw new Error("Unexpected external request");
  return Response.json(verified.get(number));
};

async function fixture(status) {
  const number = `JK-${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;
  const request = (await client.query(
    `INSERT INTO joki_requests(contact_name,contact_phone,details,service_id,stars,amount_rp,payment_method,payment_status,request_number,access_token_hash,request_key)
     VALUES('Uji Joki','6281234567890','Uji alur callback',$1,5,10000,'midtrans','pending',$2,$3,$4) RETURNING id`,
    [service.id, number, "0".repeat(64), randomUUID()],
  )).rows[0];
  fixtures.push(request.id);
  const secret = `secret-${randomUUID()}`;
  const encrypted = encryptJokiCredentials(request.id, { loginIdentifier: "account@example.test", password: secret });
  await client.query("INSERT INTO joki_credentials(request_id,nonce,ciphertext,auth_tag) VALUES($1,$2,$3,$4)", [request.id, encrypted.nonce, encrypted.ciphertext, encrypted.authTag]);
  if (encrypted.ciphertext.includes(Buffer.from(secret))) throw new Error("Credential stored in plaintext");
  await client.query("INSERT INTO joki_payments(request_id,idempotency_key,amount_rp) VALUES($1,$2,10000)", [request.id, `midtrans:${number}`]);
  verified.set(number, { order_id: number, gross_amount: "10000", transaction_status: status, transaction_id: `test-${randomUUID()}` });
  const notice = { order_id: number, status_code: "200", gross_amount: "10000", transaction_status: status };
  notice.signature_key = createHash("sha512").update(number + notice.status_code + notice.gross_amount + process.env.MIDTRANS_SIGNATURE_KEY).digest("hex");
  return { number, requestId: request.id, notice, secret };
}

async function deliver(payload) {
  return POST(new Request("http://localhost/api/webhooks/midtrans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }));
}

try {
  const paid = await fixture("settlement");
  if ((await deliver({ ...paid.notice, signature_key: "0".repeat(128) })).status !== 401) throw new Error("Invalid signature accepted");
  if ((await deliver(paid.notice)).status !== 200 || (await deliver(paid.notice)).status !== 200) throw new Error("Settlement rejected");
  const paidState = (await client.query(
    `SELECT j.payment_status,p.status,c.nonce,c.ciphertext,c.auth_tag,
      (SELECT count(*) FROM joki_events WHERE request_id=j.id AND event='paid') AS paid_events,
      (SELECT count(*) FROM outbox_events WHERE aggregate_id=j.id) AS outbox
     FROM joki_requests j JOIN joki_payments p ON p.request_id=j.id JOIN joki_credentials c ON c.request_id=j.id WHERE j.id=$1`, [paid.requestId],
  )).rows[0];
  if (paidState.payment_status !== "paid" || paidState.status !== "paid" || Number(paidState.paid_events) !== 1 || Number(paidState.outbox) !== 0 || decryptJokiCredentials(paid.requestId, paidState).password !== paid.secret) throw new Error("Paid state incorrect");

  const expired = await fixture("expire");
  if ((await deliver(expired.notice)).status !== 200) throw new Error("Expiry rejected");
  const expiredState = (await client.query("SELECT payment_status,(SELECT count(*) FROM joki_credentials WHERE request_id=$1) AS credentials FROM joki_requests WHERE id=$1", [expired.requestId])).rows[0];
  if (expiredState.payment_status !== "expired" || Number(expiredState.credentials) !== 0) throw new Error("Expired credentials retained");
  console.log("Joki webhook smoke test passed: invalid signature rejected, settlement idempotent, no Digiflazz outbox, expired credentials deleted");
} finally {
  globalThis.fetch = originalFetch;
  for (const id of fixtures) {
    await client.query("DELETE FROM joki_events WHERE request_id=$1", [id]);
    await client.query("DELETE FROM joki_credentials WHERE request_id=$1", [id]);
    await client.query("DELETE FROM joki_payments WHERE request_id=$1", [id]);
    await client.query("DELETE FROM joki_requests WHERE id=$1", [id]);
  }
  await client.end();
}
