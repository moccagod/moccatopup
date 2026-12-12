import { registerHooks } from "node:module";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "pg";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers") return { url: `data:text/javascript,export async function cookies(){return {get(){return {value:process.env.SMOKE_ADMIN_TOKEN}}}}`, shortCircuit: true };
    if (specifier === "next/cache") return { url: "data:text/javascript,export function revalidatePath(){}", shortCircuit: true };
    if (specifier.startsWith("@/")) return { url: pathToFileURL(resolve("src", specifier.slice(2) + ".ts")).href, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

const { refundFailedWalletOrder } = await import("../src/app/admin/wallet-actions.ts");
const { db } = await import("../src/lib/db.ts");
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const suffix = randomUUID();
const number = `MC-${suffix.replaceAll("-", "").slice(0, 16).toUpperCase()}`;
const token = randomBytes(32).toString("hex");
process.env.SMOKE_ADMIN_TOKEN = token;
let adminId;
let userId;
let orderId;

async function expectRejected(message) {
  const form = new FormData();
  form.set("order_number", number);
  form.set("reason", "Uji pengembalian saldo pesanan gagal");
  try {
    await refundFailedWalletOrder(form);
  } catch (error) {
    if (error instanceof Error && error.message === message) return;
    throw error;
  }
  throw new Error(`Expected rejection: ${message}`);
}

try {
  adminId = (await client.query("INSERT INTO admin_users(email,password_hash,role) VALUES($1,'test','owner') RETURNING id", [`${suffix}@example.test`])).rows[0].id;
  await client.query("INSERT INTO admin_sessions(admin_id,token_hash,expires_at) VALUES($1,$2,now() + interval '1 hour')", [adminId, createHash("sha256").update(token).digest("hex")]);
  userId = (await client.query("INSERT INTO users(email,password_hash,email_verified_at) VALUES($1,'test',now()) RETURNING id", [`${randomUUID()}@example.test`])).rows[0].id;
  await client.query("INSERT INTO wallet_accounts(user_id,balance_rp) VALUES($1,2000)", [userId]);
  orderId = (await client.query("INSERT INTO orders(order_number,user_id,game_user_id,total_rp,access_token_hash,payment_status,fulfillment_status) VALUES($1,$2,'123456',3000,$3,'paid','needs_help') RETURNING id", [number, userId, "0".repeat(64)])).rows[0].id;
  await client.query("INSERT INTO payments(order_id,idempotency_key,amount_rp,status) VALUES($1,$2,3000,'paid')", [orderId, `wallet:${suffix}`]);
  await client.query("INSERT INTO provider_transactions(order_id,status) VALUES($1,'pending')", [orderId]);

  await expectRejected("Provider belum menyatakan transaksi gagal");
  await client.query("UPDATE provider_transactions SET status='failed' WHERE order_id=$1", [orderId]);
  const form = new FormData();
  form.set("order_number", number);
  form.set("reason", "Uji pengembalian saldo pesanan gagal");
  await refundFailedWalletOrder(form);
  await expectRejected("Saldo pesanan ini sudah dikembalikan");

  const state = (await client.query(`SELECT a.balance_rp,
    (SELECT count(*) FROM wallet_ledger_entries WHERE user_id=$1 AND entry_type='refund') AS refunds,
    (SELECT count(*) FROM order_events WHERE order_id=$2 AND event='wallet_refunded') AS events,
    (SELECT count(*) FROM admin_audit_log WHERE admin_id=$3 AND action='wallet_order_refunded') AS audits
    FROM wallet_accounts a WHERE a.user_id=$1`, [userId, orderId, adminId])).rows[0];
  if (Number(state.balance_rp) !== 5000 || Number(state.refunds) !== 1 || Number(state.events) !== 1 || Number(state.audits) !== 1) throw new Error("Refund state is incorrect");
  console.log("Wallet refund smoke test passed: pending provider rejected, failed order refunded once, audit recorded");
} finally {
  if (orderId) {
    await client.query("DELETE FROM order_events WHERE order_id=$1", [orderId]);
    await client.query("DELETE FROM provider_transactions WHERE order_id=$1", [orderId]);
    await client.query("DELETE FROM payments WHERE order_id=$1", [orderId]);
    await client.query("DELETE FROM orders WHERE id=$1", [orderId]);
  }
  if (userId) {
    await client.query("DELETE FROM wallet_ledger_entries WHERE user_id=$1", [userId]);
    await client.query("DELETE FROM wallet_accounts WHERE user_id=$1", [userId]);
    await client.query("DELETE FROM users WHERE id=$1", [userId]);
  }
  if (adminId) {
    await client.query("DELETE FROM admin_audit_log WHERE admin_id=$1", [adminId]);
    await client.query("DELETE FROM admin_sessions WHERE admin_id=$1", [adminId]);
    await client.query("DELETE FROM admin_users WHERE id=$1", [adminId]);
  }
  await client.end();
  await db().end();
}
