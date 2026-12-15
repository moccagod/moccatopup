import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "pg";

registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === "next/server") return { url: pathToFileURL(resolve("node_modules/next/server.js")).href, shortCircuit: true };
  if (specifier.startsWith("@/")) return { url: pathToFileURL(resolve("src", specifier.slice(2) + ".ts")).href, shortCircuit: true };
  return nextResolve(specifier, context);
} });

process.env.DOKU_CLIENT_ID = "TEST-CLIENT";
process.env.DOKU_SECRET_KEY = "test-secret";
const { dokuSignature } = await import("../src/lib/doku.ts");
const { POST } = await import("../src/app/api/webhooks/doku/route.ts");
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const number = `WT-${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;
let userId;
let topupId;

async function deliver(status, amount = 10000, valid = true) {
  const raw = JSON.stringify({ order: { invoice_number: number, amount }, transaction: { status, original_request_id: `test-${number}` } });
  const timestamp = new Date().toISOString();
  const signature = dokuSignature("TEST-CLIENT", "test", timestamp, "/api/webhooks/doku", raw, valid ? "test-secret" : "wrong-secret");
  const headers = { "Content-Type": "application/json", "Client-Id": "TEST-CLIENT", "Request-Id": "test", "Request-Timestamp": timestamp, Signature: signature };
  return POST(new Request("http://localhost/api/webhooks/doku", { method: "POST", headers, body: raw }));
}

try {
  userId = (await client.query("INSERT INTO users(email,password_hash,email_verified_at) VALUES($1,'test',now()) RETURNING id", [`${randomUUID()}@example.test`])).rows[0].id;
  await client.query("INSERT INTO wallet_accounts(user_id) VALUES($1)", [userId]);
  topupId = (await client.query("INSERT INTO wallet_topups(user_id,amount_rp) VALUES($1,10000) RETURNING id", [userId])).rows[0].id;
  await client.query("INSERT INTO payments(wallet_topup_id,idempotency_key,amount_rp) VALUES($1,$2,10000)", [topupId, `doku:${number}`]);
  if ((await deliver("SUCCESS", 10000, false)).status !== 401) throw new Error("Invalid signature accepted");
  if ((await deliver("SUCCESS", 10001)).status !== 400) throw new Error("Incorrect amount accepted");
  if ((await deliver("FAILED")).status !== 200) throw new Error("Checkout failure notification not ignored");
  if ((await deliver("SUCCESS")).status !== 200 || (await deliver("SUCCESS")).status !== 200) throw new Error("Success notification failed");
  const state = (await client.query("SELECT t.status,a.balance_rp,(SELECT count(*) FROM wallet_ledger_entries WHERE user_id=$1) entries FROM wallet_topups t JOIN wallet_accounts a ON a.user_id=t.user_id WHERE t.id=$2", [userId, topupId])).rows[0];
  if (state.status !== "paid" || Number(state.balance_rp) !== 10000 || Number(state.entries) !== 1) throw new Error("MocCash credited more than once");
  console.log("DOKU wallet webhook passed: signature, amount, failure, duplicate success");
} finally {
  if (topupId) {
    await client.query("DELETE FROM payments WHERE wallet_topup_id=$1", [topupId]);
    await client.query("DELETE FROM wallet_topups WHERE id=$1", [topupId]);
  }
  if (userId) {
    await client.query("DELETE FROM wallet_ledger_entries WHERE user_id=$1", [userId]);
    await client.query("DELETE FROM wallet_accounts WHERE user_id=$1", [userId]);
    await client.query("DELETE FROM users WHERE id=$1", [userId]);
  }
  await client.end();
}
