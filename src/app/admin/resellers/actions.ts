"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { creditWallet } from "@/lib/wallet";

async function owner() { const admin = await currentAdmin(); if (!admin || admin.role !== "owner") throw new Error("Tidak diizinkan"); return admin; }

export async function saveWithdrawalMinimum(form: FormData) {
  const admin = await owner();
  const amount = Number(form.get("amount"));
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100000000) throw new Error("Batas tidak valid");
  await db().query("UPDATE wallet_settings SET min_withdrawal_rp=$1,updated_at=now() WHERE id=true", [amount]);
  await db().query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'withdrawal_minimum_updated','wallet_settings','global',$2)", [admin.id, { amount }]);
  revalidatePath("/admin/resellers");
  revalidatePath("/admin/resellers/withdrawals");
  redirect("/admin/resellers/withdrawals?notice=wallet");
}

export async function inviteReseller(form: FormData) {
  const admin = await owner();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Data tidak valid");
  const result = await db().query<{ id: string }>("SELECT id FROM users WHERE email=$1 AND email_verified_at IS NOT NULL", [email]);
  if (!result.rows[0]) throw new Error("Akun terverifikasi tidak ditemukan");
  const code = `RS-${randomBytes(6).toString("hex").toUpperCase()}`;
  await db().query("INSERT INTO resellers(user_id,code) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET active=true", [result.rows[0].id, code]);
  await db().query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id) VALUES($1,'reseller_invited','user',$2)", [admin.id, result.rows[0].id]);
  revalidatePath("/admin/resellers");
  redirect("/admin/resellers?notice=reseller_added");
}

export async function toggleReseller(form: FormData) {
  const admin = await owner();
  const id = String(form.get("id") ?? "");
  if (!/^[a-f0-9-]{36}$/i.test(id)) throw new Error("Reseller tidak valid");
  const result = await db().query<{ active: boolean }>("UPDATE resellers SET active=NOT active WHERE user_id=$1 RETURNING active", [id]);
  if (!result.rows[0]) throw new Error("Reseller tidak ditemukan");
  await db().query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'reseller_toggled','user',$2,$3)", [admin.id,id,{ active: result.rows[0].active }]);
  revalidatePath("/admin/resellers");
  redirect("/admin/resellers?notice=reseller");
}

export async function removeReseller(form: FormData) {
  const admin = await owner();
  const id = String(form.get("id") ?? "");
  if (!/^[a-f0-9-]{36}$/i.test(id)) throw new Error("Reseller tidak valid");
  const result = await db().query("UPDATE resellers SET active=false WHERE user_id=$1 AND active RETURNING user_id", [id]);
  if (!result.rowCount) throw new Error("Reseller tidak aktif atau tidak ditemukan");
  await db().query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id) VALUES($1,'reseller_removed','user',$2)", [admin.id,id]);
  revalidatePath("/admin/resellers");
  redirect("/admin/resellers?notice=reseller_removed");
}

export async function saveResellerRule(form: FormData) {
  await owner();
  const resellerId = String(form.get("reseller_id") ?? "");
  const productId = String(form.get("product_id") ?? "");
  const discount = Number(form.get("discount"));
  const discountType = String(form.get("discount_type") ?? "fixed");
  const commission = Number(form.get("commission"));
  const type = String(form.get("commission_type") ?? "fixed");
  if (!Number.isSafeInteger(discount) || discount < 0 || (discountType === "percent" ? discount > 100 : discount > 10000000) || !["fixed","percent"].includes(discountType) || !Number.isSafeInteger(commission) || commission < 0 || (type === "percent" ? commission > 100 : commission > 10000000) || !["fixed","percent"].includes(type)) throw new Error("Nominal tidak valid");
  await db().query(`INSERT INTO reseller_game_rules(reseller_id,product_id,purchase_margin_rp,referral_discount_rp,referral_discount_percent,commission_rp,commission_percent) VALUES($1,$2,0,$3,$4,$5,$6) ON CONFLICT(reseller_id,product_id) DO UPDATE SET referral_discount_rp=$3,referral_discount_percent=$4,commission_rp=$5,commission_percent=$6`, [resellerId,productId,discountType === "fixed" ? discount : 0,discountType === "percent" ? discount : 0,type === "fixed" ? commission : 0,type === "percent" ? commission : 0]);
  revalidatePath(`/admin/resellers/${resellerId}`);
  redirect(`/admin/resellers/${resellerId}?notice=rule`);
}

export async function handleWithdrawal(form: FormData) {
  const admin = await owner();
  const id = String(form.get("id") ?? "");
  const decision = String(form.get("decision") ?? "");
  const reference = String(form.get("reference") ?? "").trim();
  const note = String(form.get("note") ?? "").trim();
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) || !["paid", "rejected"].includes(decision) || reference.length > 120 || note.length > 500) {
    redirect("/admin/resellers/withdrawals?error=invalid");
  }
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ reseller_id: string; amount_rp: string; status: string }>("SELECT reseller_id,amount_rp,status FROM reseller_withdrawals WHERE id=$1 FOR UPDATE", [id]);
    const row = result.rows[0];
    if (!row || row.status !== "pending") redirect("/admin/resellers/withdrawals?error=unavailable");
    if (decision === "rejected") await creditWallet(client, row.reseller_id, Number(row.amount_rp), `withdrawal-refund:${id}`, "withdrawal_refund", note || "Pengajuan pencairan ditolak", admin.id);
    await client.query("UPDATE reseller_withdrawals SET status=$2,transfer_reference=$3,admin_note=$4,handled_by=$5,handled_at=now() WHERE id=$1", [id, decision, reference || null, note || null, admin.id]);
    await client.query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,$2,'reseller_withdrawal',$3,$4)", [admin.id, `withdrawal_${decision}`, id, { reference, note }]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  revalidatePath("/admin/resellers");
  revalidatePath("/admin/resellers/withdrawals");
  redirect("/admin/resellers/withdrawals?notice=withdrawal");
}
