"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";

async function owner() { const admin = await currentAdmin(); if (!admin || admin.role !== "owner") throw new Error("Tidak diizinkan"); return admin; }

export async function saveCode(form: FormData) {
  const admin = await owner();
  const code = String(form.get("code") ?? "").trim().toUpperCase();
  const type = String(form.get("type") ?? "");
  const value = Number(form.get("value"));
  const max = String(form.get("max") ?? "").trim();
  const minimum = Number(form.get("minimum"));
  const quota = String(form.get("quota") ?? "").trim();
  const perUser = String(form.get("per_user") ?? "").trim();
  const product = String(form.get("product") ?? "") || null;
  const variant = String(form.get("variant") ?? "") || null;
  if (!/^[A-Z0-9_-]{3,32}$/.test(code) || !["fixed","percent"].includes(type) || !Number.isSafeInteger(value) || value < 1 || (type === "percent" && value > 100) || !Number.isSafeInteger(minimum) || minimum < 0 || (max && (!Number.isSafeInteger(Number(max)) || Number(max) < 1)) || (quota && (!Number.isSafeInteger(Number(quota)) || Number(quota) < 1)) || (perUser && (!Number.isSafeInteger(Number(perUser)) || Number(perUser) < 1))) throw new Error("Aturan promo tidak valid");
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const duplicate = await client.query("SELECT 1 FROM resellers WHERE code=$1", [code]);
    if (duplicate.rowCount) throw new Error("Kode sudah dipakai reseller");
    if (variant) {
      const match = await client.query<{ product_id: string }>("SELECT product_id FROM product_variants WHERE id=$1", [variant]);
      if (!match.rows[0] || (product && product !== match.rows[0].product_id)) throw new Error("Varian tidak cocok");
    }
    const id = String(form.get("id") ?? "");
    const result = id ? await client.query<{ id: string }>(`UPDATE promo_codes SET code=$2,discount_type=$3,discount_value=$4,max_discount_rp=$5,min_order_rp=$6,quota=$7,per_user_limit=$8,product_id=$9,variant_id=$10,starts_at=NULL,ends_at=NULL,new_user_only=$11,active=$12 WHERE id=$1 RETURNING id`, [id,code,type,value,max || null,minimum,quota || null,perUser || null,product,variant,form.has("new_user"),form.has("active")]) : await client.query<{ id: string }>(`INSERT INTO promo_codes(code,discount_type,discount_value,max_discount_rp,min_order_rp,quota,per_user_limit,product_id,variant_id,new_user_only,active) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, [code,type,value,max || null,minimum,quota || null,perUser || null,product,variant,form.has("new_user"),form.has("active")]);
    await client.query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id) VALUES($1,'promo_saved','promo_code',$2)", [admin.id,result.rows[0].id]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  revalidatePath("/admin/codes");
  redirect("/admin/codes?notice=promo");
}
