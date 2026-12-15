"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/user-account";
import { debitWallet } from "@/lib/wallet";

export async function saveReferralCode(form: FormData) {
  const user = await currentUser();
  if (!user?.email_verified_at) redirect("/account?mode=login");
  const code = String(form.get("code") ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) redirect("/account/reseller?error=code");
  const duplicate = await db().query("SELECT 1 FROM promo_codes WHERE code=$1", [code]);
  if (duplicate.rowCount) redirect("/account/reseller?error=code");
  try {
    const updated = await db().query("UPDATE resellers SET code=$2 WHERE user_id=$1 AND active RETURNING user_id", [user.id, code]);
    if (!updated.rowCount) redirect("/account/reseller?error=code");
  } catch { redirect("/account/reseller?error=code"); }
  revalidatePath("/account/reseller");
  redirect("/account/reseller?code_saved=1");
}

export async function requestWithdrawal(form: FormData) {
  const user = await currentUser();
  if (!user?.email_verified_at) redirect("/account?mode=login");
  const amount = Number(form.get("amount"));
  const type = String(form.get("destination_type") ?? "");
  const provider = String(form.get("provider") ?? "").trim();
  const accountName = String(form.get("account_name") ?? "").trim();
  const accountNumber = String(form.get("account_number") ?? "").trim();
  const settings = await db().query<{ min_withdrawal_rp: string }>("SELECT min_withdrawal_rp FROM wallet_settings WHERE id=true");
  if (!Number.isSafeInteger(amount) || amount < Number(settings.rows[0].min_withdrawal_rp) || amount > 100000000 || !["bank","ewallet"].includes(type) || provider.length < 2 || provider.length > 50 || accountName.length < 3 || accountName.length > 100 || !/^[0-9]{6,24}$/.test(accountNumber)) redirect("/account/reseller?error=invalid");
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const reseller = await client.query("SELECT 1 FROM resellers WHERE user_id=$1 AND active FOR UPDATE", [user.id]);
    if (!reseller.rowCount) throw new Error("Reseller tidak aktif");
    const withdrawal = await client.query<{ id: string }>(`INSERT INTO reseller_withdrawals(reseller_id,amount_rp,destination_type,provider,account_name,account_number) VALUES($1,$2,$3,$4,$5,$6) RETURNING id`, [user.id, amount, type, provider, accountName, accountNumber]);
    const result = await debitWallet(client, user.id, amount, `withdrawal:${withdrawal.rows[0].id}`, "withdrawal");
    if (result !== "debited") throw new Error("Saldo tidak cukup");
    await client.query("COMMIT");
  } catch { await client.query("ROLLBACK"); redirect("/account/reseller?error=balance"); }
  finally { client.release(); }
  revalidatePath("/account/reseller");
  redirect("/account/reseller?submitted=1");
}
