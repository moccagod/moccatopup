import type { PoolClient } from "pg";

export async function walletBalance(client: PoolClient, userId: string) {
  const result = await client.query<{ balance_rp: string }>("SELECT balance_rp FROM wallet_accounts WHERE user_id = $1 FOR UPDATE", [userId]);
  if (!result.rows[0]) throw new Error("Wallet account missing");
  return Number(result.rows[0].balance_rp);
}

export async function creditWallet(client: PoolClient, userId: string, amount: number, key: string, entryType: "topup" | "refund" | "admin_adjustment" | "withdrawal_refund", reason?: string, adminId?: string) {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Invalid credit amount");
  await walletBalance(client, userId);
  const entry = await client.query(
    `INSERT INTO wallet_ledger_entries(user_id,amount_rp,entry_type,idempotency_key,reason,admin_id)
     VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(idempotency_key) DO NOTHING RETURNING id`,
    [userId, amount, entryType, key, reason ?? null, adminId ?? null],
  );
  if (!entry.rowCount) return false;
  await client.query("UPDATE wallet_accounts SET balance_rp = balance_rp + $2 WHERE user_id = $1", [userId, amount]);
  return true;
}

export async function debitWallet(client: PoolClient, userId: string, amount: number, key: string, entryType: "purchase" | "admin_adjustment" | "withdrawal", reason?: string, adminId?: string) {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Invalid debit amount");
  const balance = await walletBalance(client, userId);
  const existing = await client.query("SELECT id FROM wallet_ledger_entries WHERE idempotency_key = $1", [key]);
  if (existing.rowCount) return "duplicate" as const;
  if (balance < amount) return "insufficient" as const;
  await client.query(
    `INSERT INTO wallet_ledger_entries(user_id,amount_rp,entry_type,idempotency_key,reason,admin_id)
     VALUES($1,$2,$3,$4,$5,$6)`,
    [userId, -amount, entryType, key, reason ?? null, adminId ?? null],
  );
  await client.query("UPDATE wallet_accounts SET balance_rp = balance_rp - $2 WHERE user_id = $1", [userId, amount]);
  return "debited" as const;
}
