"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { creditWallet, debitWallet } from "@/lib/wallet";

export async function saveWalletLimits(form: FormData) {
  const admin = await currentAdmin();
  if (!admin || admin.role !== "owner") throw new Error("Tidak diizinkan");
  const minimum = Number(form.get("minimum"));
  const maximum = Number(form.get("maximum"));
  if (!Number.isSafeInteger(minimum) || !Number.isSafeInteger(maximum) || minimum < 1 || maximum < minimum || maximum > 10000000) throw new Error("Batas tidak valid");
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const previous = await client.query("SELECT min_topup_rp,max_topup_rp FROM wallet_settings WHERE id=true FOR UPDATE");
    await client.query("UPDATE wallet_settings SET min_topup_rp=$1,max_topup_rp=$2,updated_at=now() WHERE id=true", [minimum, maximum]);
    await client.query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'wallet_limits_updated','wallet_settings','global',$2)", [admin.id, { previous: previous.rows[0], minimum, maximum }]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  revalidatePath("/admin");
  redirect("/admin/wallet?notice=wallet");
}

export async function adjustWallet(form: FormData) {
  const admin = await currentAdmin();
  if (!admin || admin.role !== "owner") throw new Error("Tidak diizinkan");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const amount = Number(form.get("amount"));
  const reason = String(form.get("reason") ?? "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !Number.isSafeInteger(amount) || amount === 0 || Math.abs(amount) > 10000000 || reason.length < 10 || reason.length > 500) throw new Error("Penyesuaian tidak valid");
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const user = await client.query<{ id: string; email_verified_at: Date | null }>("SELECT id,email_verified_at FROM users WHERE email=$1", [email]);
    if (!user.rows[0]?.email_verified_at) throw new Error("Akun belum terverifikasi atau tidak ditemukan");
    const key = `admin-adjustment:${randomUUID()}`;
    if (amount > 0) await creditWallet(client, user.rows[0].id, amount, key, "admin_adjustment", reason, admin.id);
    else {
      const result = await debitWallet(client, user.rows[0].id, -amount, key, "admin_adjustment", reason, admin.id);
      if (result !== "debited") throw new Error("Saldo tidak cukup");
    }
    await client.query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'wallet_adjusted','user',$2,$3)", [admin.id, user.rows[0].id, { amount, reason, key }]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  revalidatePath("/admin");
  redirect("/admin/wallet?notice=wallet");
}

export async function refundFailedWalletOrder(form: FormData) {
  const admin = await currentAdmin();
  if (!admin || admin.role !== "owner") throw new Error("Tidak diizinkan");
  const number = String(form.get("order_number") ?? "").trim().toUpperCase();
  const reason = String(form.get("reason") ?? "").trim();
  if (!/^MC-[A-F0-9]{16}$/.test(number) || reason.length < 10 || reason.length > 500) throw new Error("Data pengembalian tidak valid");
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const order = await client.query<{ id: string; user_id: string; total_rp: string; fulfillment_status: string }>(
      `SELECT o.id,o.user_id,o.total_rp,o.fulfillment_status FROM orders o JOIN payments p ON p.order_id=o.id
       JOIN provider_transactions t ON t.order_id=o.id
       WHERE o.order_number=$1 AND o.payment_status='paid' AND p.status='paid' AND p.idempotency_key LIKE 'wallet:%'
       AND t.status='failed' FOR UPDATE OF o`, [number],
    );
    const row = order.rows[0];
    if (!row || !["failed", "needs_help"].includes(row.fulfillment_status)) throw new Error("Provider belum menyatakan transaksi gagal");
    const credited = await creditWallet(client, row.user_id, Number(row.total_rp), `refund:${row.id}`, "refund", reason, admin.id);
    if (!credited) throw new Error("Saldo pesanan ini sudah dikembalikan");
    await client.query("INSERT INTO order_events(order_id,source,event,details) VALUES($1,'admin','wallet_refunded',$2)", [row.id, { reason, adminId: admin.id }]);
    await client.query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'wallet_order_refunded','order',$2,$3)", [admin.id, row.id, { number, reason }]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  revalidatePath("/admin");
  redirect("/admin/wallet?notice=wallet");
}
