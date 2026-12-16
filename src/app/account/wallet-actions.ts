"use server";
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSnap } from "@/lib/midtrans";
import { createDokuCheckout, dokuMethodsFor, DOKU_VA_FEE } from "@/lib/doku";
import { onlineGateway } from "@/lib/payment-gateway";
import { currentUser } from "@/lib/user-account";
import { logEvent } from "@/lib/log";

export async function createWalletTopup(form: FormData) {
  const user = await currentUser();
  if (!user?.email_verified_at) redirect("/account?mode=login");
  const amount = Number(form.get("amount"));
  const paymentMethod = String(form.get("payment_method") ?? "doku");
  if (!["doku", "doku_va"].includes(paymentMethod)) redirect("/account?mode=topup&error=amount");
  const settings = await db().query<{ min_topup_rp: string; max_topup_rp: string }>("SELECT min_topup_rp,max_topup_rp FROM wallet_settings WHERE id = true");
  const minimum = Number(settings.rows[0]?.min_topup_rp);
  const maximum = Number(settings.rows[0]?.max_topup_rp);
  if (!Number.isSafeInteger(amount) || amount < minimum || amount > maximum) redirect("/account?mode=topup&error=amount");
  const requestKey = String(form.get("request_key") ?? "");
  if (!/^[a-f0-9-]{36}$/.test(requestKey)) redirect("/account?mode=topup&error=amount");
  const number = `WT-${randomBytes(8).toString("hex").toUpperCase()}`;
  const configuredGateway = onlineGateway();
  if (configuredGateway !== "doku" && paymentMethod === "doku_va") redirect("/account?mode=topup&error=amount");
  if (configuredGateway === "doku" && paymentMethod === "doku" && process.env.DOKU_QRIS_ENABLED !== "true") redirect("/account?mode=topup&error=closed");
  const gateway = configuredGateway;
  const charge = amount + (gateway === "doku" && paymentMethod === "doku_va" ? DOKU_VA_FEE : 0);
  const client = await db().connect();
  let duplicateUrl: string | null = null;
  let duplicate = false;
  try {
    await client.query("BEGIN");
    const topup = await client.query<{ id: string }>("INSERT INTO wallet_topups(user_id,amount_rp,request_key) VALUES($1,$2,$3) ON CONFLICT(request_key) DO NOTHING RETURNING id", [user.id, amount, requestKey]);
    if (topup.rows[0]) await client.query("INSERT INTO payments(wallet_topup_id,idempotency_key,amount_rp) VALUES($1,$2,$3)", [topup.rows[0].id, gateway === "doku" ? `doku:${number}` : number, charge]);
    else {
      duplicate = true;
      const prior = await client.query<{ checkout_url: string | null }>("SELECT p.checkout_url FROM wallet_topups t JOIN payments p ON p.wallet_topup_id=t.id WHERE t.request_key=$1 AND t.user_id=$2", [requestKey, user.id]);
      duplicateUrl = prior.rows[0]?.checkout_url ?? null;
    }
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  if (duplicate) redirect(duplicateUrl ?? "/account");
  let checkoutUrl: string;
  try {
    const finish = new URL("/account", process.env.APP_URL || "http://localhost:3000");
    checkoutUrl = gateway === "doku" ? await createDokuCheckout(number, charge, finish.toString(), dokuMethodsFor(paymentMethod as "doku" | "doku_va")) : await createSnap(number, amount, "Isi MocCash", finish.toString(), user.email, "moccash-topup");
    await db().query("UPDATE payments SET checkout_url = $2,updated_at = now() WHERE idempotency_key = $1", [gateway === "doku" ? `doku:${number}` : number, checkoutUrl]);
  } catch {
    logEvent("error", "wallet_checkout_failed", { route: "/account" });
    redirect("/account?mode=topup&error=checkout");
  }
  redirect(checkoutUrl);
}
