import { Client } from "pg";
import { randomUUID } from "node:crypto";
import { creditWallet, debitWallet, walletBalance } from "../src/lib/wallet.ts";

const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("BEGIN");
  const user = await client.query("INSERT INTO users(email,password_hash,email_verified_at) VALUES($1,$2,now()) RETURNING id", [`${randomUUID()}@example.test`, "test"]);
  const id = user.rows[0].id;
  await client.query("INSERT INTO wallet_accounts(user_id) VALUES($1)", [id]);
  const key = `smoke:${randomUUID()}`;
  const first = await creditWallet(client, id, 10000, key, "topup");
  const duplicate = await creditWallet(client, id, 10000, key, "topup");
  const purchaseKey = `buy:${randomUUID()}`;
  const debit = await debitWallet(client, id, 3000, purchaseKey, "purchase");
  const duplicateDebit = await debitWallet(client, id, 3000, purchaseKey, "purchase");
  const insufficient = await debitWallet(client, id, 8000, `buy:${randomUUID()}`, "purchase");
  const balance = await walletBalance(client, id);
  const topupRequest = randomUUID();
  const topupOne = await client.query("INSERT INTO wallet_topups(user_id,amount_rp,request_key) VALUES($1,10000,$2) ON CONFLICT(request_key) DO NOTHING RETURNING id", [id, topupRequest]);
  const topupTwo = await client.query("INSERT INTO wallet_topups(user_id,amount_rp,request_key) VALUES($1,10000,$2) ON CONFLICT(request_key) DO NOTHING RETURNING id", [id, topupRequest]);
  const orderRequest = randomUUID();
  const orderOne = await client.query("INSERT INTO orders(order_number,user_id,game_user_id,total_rp,access_token_hash,request_key) VALUES($1,$2,'123456',10000,$3,$4) ON CONFLICT(request_key) DO NOTHING RETURNING id", [`MC-${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`, id, "0".repeat(64), orderRequest]);
  const orderTwo = await client.query("INSERT INTO orders(order_number,user_id,game_user_id,total_rp,access_token_hash,request_key) VALUES($1,$2,'123456',10000,$3,$4) ON CONFLICT(request_key) DO NOTHING RETURNING id", [`MC-${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`, id, "0".repeat(64), orderRequest]);
  if (!first || duplicate || debit !== "debited" || duplicateDebit !== "duplicate" || insufficient !== "insufficient" || balance !== 7000 || topupOne.rowCount !== 1 || topupTwo.rowCount !== 0 || orderOne.rowCount !== 1 || orderTwo.rowCount !== 0) throw new Error("Wallet smoke test failed");
  console.log("Wallet smoke test passed: duplicate credit/debit and checkout requests ignored, insufficient debit rejected, balance Rp7.000");
} finally {
  await client.query("ROLLBACK");
  await client.end();
}
