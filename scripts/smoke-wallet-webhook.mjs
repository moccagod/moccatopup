import { registerHooks } from "node:module";
import { createHash, randomUUID } from "node:crypto";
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
const { POST } = await import("../src/app/api/webhooks/midtrans/route.ts");
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const number = `WT-${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;
const transactionId = `test-${randomUUID()}`;
let userId;
let topupId;
const amount = "10000";
const notice = { order_id: number, status_code: "200", gross_amount: amount, transaction_status: "settlement" };
notice.signature_key = createHash("sha512").update(number + notice.status_code + amount + process.env.MIDTRANS_SIGNATURE_KEY).digest("hex");
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url) => {
  if (!String(url).includes(`/v2/${number}/status`)) throw new Error("Unexpected external request");
  return Response.json({ order_id: number, gross_amount: amount, transaction_status: "settlement", transaction_id: transactionId });
};
async function deliver(payload) {
  return POST(new Request("http://localhost/api/webhooks/midtrans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }));
}
try {
  const user = await client.query("INSERT INTO users(email,password_hash,email_verified_at) VALUES($1,'test',now()) RETURNING id", [`${randomUUID()}@example.test`]);
  userId = user.rows[0].id;
  await client.query("INSERT INTO wallet_accounts(user_id) VALUES($1)", [userId]);
  const topup = await client.query("INSERT INTO wallet_topups(user_id,amount_rp) VALUES($1,$2) RETURNING id", [userId, amount]);
  topupId = topup.rows[0].id;
  await client.query("INSERT INTO payments(wallet_topup_id,idempotency_key,amount_rp) VALUES($1,$2,$3)", [topupId, number, amount]);
  const invalid = await deliver({ ...notice, signature_key: "0".repeat(128) });
  if (invalid.status !== 401) throw new Error("Invalid signature accepted");
  const first = await deliver(notice);
  const second = await deliver(notice);
  const state = await client.query("SELECT t.status,a.balance_rp,(SELECT count(*) FROM wallet_ledger_entries WHERE user_id=$1) AS entries FROM wallet_topups t JOIN wallet_accounts a ON a.user_id=t.user_id WHERE t.id=$2", [userId, topupId]);
  if (first.status !== 200 || second.status !== 200 || state.rows[0].status !== "paid" || Number(state.rows[0].balance_rp) !== 10000 || Number(state.rows[0].entries) !== 1) throw new Error("Wallet webhook did not credit exactly once");
  console.log("Wallet webhook smoke test passed: invalid signature rejected, duplicate settlement credited once");
} finally {
  globalThis.fetch = originalFetch;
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
