import { registerHooks } from "node:module";
import { randomBytes, randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "pg";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/navigation") return { url: "data:text/javascript,export function redirect(url){throw new Error('REDIRECT:'+url)}", shortCircuit: true };
    if (specifier === "next/headers") return { url: "data:text/javascript,export async function headers(){return new Headers()}", shortCircuit: true };
    if (specifier === "@/lib/user-account") return { url: "data:text/javascript,export async function currentUser(){return {id:process.env.SMOKE_JOKI_USER_ID,email:'joki@example.test',email_verified_at:new Date()}}", shortCircuit: true };
    if (specifier.startsWith("@/")) return { url: pathToFileURL(resolve("src", specifier.slice(2) + ".ts")).href, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

process.env.JOKI_BOOKING_ENABLED = "true";
process.env.JOKI_CREDENTIALS_KEY = randomBytes(32).toString("hex");
const { createJokiOrder } = await import("../src/app/joki/actions.ts");
const { newAccessKey } = await import("../src/lib/topup.ts");
const { decryptJokiCredentials } = await import("../src/lib/joki-credentials.ts");
const { db } = await import("../src/lib/db.ts");
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const service = (await client.query("SELECT id,active FROM joki_services WHERE slug='master'")).rows[0];
if (!service) throw new Error("Joki migration missing");
const originalFetch = globalThis.fetch;
globalThis.fetch = async url => {
  if (String(url).endsWith("/snap/v1/transactions")) return Response.json({ redirect_url: "https://app.midtrans.com/snap/v4/redirection/mock" });
  throw new Error("Unexpected external request");
};
let userId;
const requestIds = [];
let serviceChanged = false;

async function submit(method, requestKey = randomUUID(), accessKey = newAccessKey()) {
  const form = new FormData();
  for (const [key, value] of Object.entries({ service: service.id, stars: "5", quoted_price: "10000", request_key: requestKey, access_key: accessKey, name: "Uji Joki", whatsapp: "081234567890", email: "joki@example.test", login_method: "Moonton", login_identifier: "account@example.test", password: "game-secret-test", nickname: "Player", preferred_role: "Jungler", preferred_heroes: "Ling, Fanny", details: "Waktu bermain malam", payment_method: method })) form.set(key, value);
  try { await createJokiOrder(form); } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT:")) return { url: error.message.slice(9), requestKey, accessKey };
    throw error;
  }
  throw new Error("Checkout did not redirect");
}

try {
  userId = (await client.query("INSERT INTO users(email,password_hash,email_verified_at) VALUES($1,'test',now()) RETURNING id", [`${randomUUID()}@example.test`])).rows[0].id;
  process.env.SMOKE_JOKI_USER_ID = userId;
  await client.query("INSERT INTO wallet_accounts(user_id,balance_rp) VALUES($1,100000)", [userId]);
  if (!service.active) { await client.query("UPDATE joki_services SET active=true WHERE id=$1", [service.id]); serviceChanged = true; }
  const wallet = await submit("moccash");
  const walletRequest = (await client.query("SELECT id,request_number,payment_status,amount_rp FROM joki_requests WHERE request_key=$1", [wallet.requestKey])).rows[0];
  requestIds.push(walletRequest.id);
  const duplicate = await submit("moccash", wallet.requestKey, wallet.accessKey);
  const walletState = (await client.query("SELECT balance_rp,(SELECT count(*) FROM wallet_ledger_entries WHERE user_id=$1) AS entries FROM wallet_accounts WHERE user_id=$1", [userId])).rows[0];
  const credentials = (await client.query("SELECT nonce,ciphertext,auth_tag FROM joki_credentials WHERE request_id=$1", [walletRequest.id])).rows[0];
  if (walletRequest.payment_status !== "paid" || Number(walletRequest.amount_rp) !== 10000 || Number(walletState.balance_rp) !== 90000 || Number(walletState.entries) !== 1 || !wallet.url.includes(walletRequest.request_number) || !duplicate.url.includes(walletRequest.request_number) || decryptJokiCredentials(walletRequest.id, credentials).password !== "game-secret-test") throw new Error("MocCash joki checkout incorrect");

  const midtrans = await submit("midtrans");
  const midtransRequest = (await client.query("SELECT j.id,j.payment_status,p.checkout_url FROM joki_requests j JOIN joki_payments p ON p.request_id=j.id WHERE j.request_key=$1", [midtrans.requestKey])).rows[0];
  requestIds.push(midtransRequest.id);
  const after = (await client.query("SELECT balance_rp FROM wallet_accounts WHERE user_id=$1", [userId])).rows[0];
  if (midtransRequest.payment_status !== "pending" || !midtransRequest.checkout_url || !midtrans.url.startsWith("https://app.midtrans.com/") || Number(after.balance_rp) !== 90000) throw new Error("Midtrans joki checkout incorrect");
  console.log("Joki checkout smoke test passed: MocCash debited once, credentials encrypted, Midtrans checkout mocked without provider call");
} finally {
  globalThis.fetch = originalFetch;
  for (const id of requestIds) {
    await client.query("DELETE FROM joki_events WHERE request_id=$1", [id]);
    await client.query("DELETE FROM joki_credentials WHERE request_id=$1", [id]);
    await client.query("DELETE FROM joki_payments WHERE request_id=$1", [id]);
    await client.query("DELETE FROM joki_requests WHERE id=$1", [id]);
  }
  if (userId) {
    await client.query("DELETE FROM wallet_ledger_entries WHERE user_id=$1", [userId]);
    await client.query("DELETE FROM wallet_accounts WHERE user_id=$1", [userId]);
    await client.query("DELETE FROM users WHERE id=$1", [userId]);
  }
  if (serviceChanged) await client.query("UPDATE joki_services SET active=false WHERE id=$1", [service.id]);
  await client.end();
  await db().end();
}
