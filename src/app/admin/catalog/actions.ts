"use server";
import { revalidatePath } from "next/cache";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";

export async function saveVariant(form: FormData) {
  const admin=await currentAdmin(); if (!admin || admin.role !== "owner") throw new Error("Tidak diizinkan");
  const sku=String(form.get("sku")||"").trim(); const name=String(form.get("name")||"").trim();
  const base=Number(form.get("base")); const marginRaw=String(form.get("margin")??"").trim(); const margin=marginRaw ? Number(marginRaw) : Math.ceil(base*5/100); const manualRaw=String(form.get("manual")||"").trim(); const manual=manualRaw ? Number(manualRaw) : null;
  if (!/^[A-Za-z0-9_-]{2,60}$/.test(sku) || name.length<2 || name.length>80 || !Number.isSafeInteger(base) || base<1 || !Number.isSafeInteger(margin) || margin<0 || (manual!==null && (!Number.isSafeInteger(manual)||manual<1))) throw new Error("Data produk tidak valid");
  const client=await db().connect();
  try { await client.query("BEGIN"); const p=await client.query<{id:string}>("SELECT id FROM products WHERE slug='mobile-legends'"); const v=await client.query<{id:string}>(`INSERT INTO product_variants(product_id,provider_sku,name,base_price_rp,active) VALUES($1,$2,$3,$4,false) RETURNING id`,[p.rows[0].id,sku,name,base]); await client.query(`INSERT INTO price_rules(variant_id,margin_rp,manual_price_rp) VALUES($1,$2,$3)`,[v.rows[0].id,margin,manual]); await client.query(`INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'variant_created','product_variant',$2,$3)`,[admin.id,v.rows[0].id,{sku,name,base,margin,manual}]); await client.query("COMMIT"); } catch(e){await client.query("ROLLBACK");throw e;} finally{client.release();}
  revalidatePath("/admin/catalog");
}

export async function toggleVariant(form: FormData) {
  const admin=await currentAdmin(); if (!admin || admin.role!=="owner") throw new Error("Tidak diizinkan");
  const id=String(form.get("id")||""); if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error("ID tidak valid");
  const r=await db().query<{active:boolean}>(`UPDATE product_variants SET active=NOT active WHERE id=$1 RETURNING active`,[id]);
  if (r.rows[0]) await db().query(`INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'variant_toggled','product_variant',$2,$3)`,[admin.id,id,{active:r.rows[0].active}]);
  revalidatePath("/admin/catalog"); revalidatePath("/topup/mobile-legends"); revalidatePath("/");
}

export async function updatePrice(form: FormData) {
  const admin=await currentAdmin(); if (!admin || admin.role!=="owner") throw new Error("Tidak diizinkan");
  const id=String(form.get("id")||""); const base=Number(form.get("base")); const marginRaw=String(form.get("margin")??"").trim(); const margin=marginRaw ? Number(marginRaw) : Math.ceil(base*5/100); const raw=String(form.get("manual")||"").trim(); const manual=raw ? Number(raw) : null;
  if(!/^[a-f0-9-]{36}$/.test(id)||!Number.isSafeInteger(base)||base<1||!Number.isSafeInteger(margin)||margin<0||(manual!==null&&(!Number.isSafeInteger(manual)||manual<1))) throw new Error("Harga tidak valid");
  const client=await db().connect();
  try { await client.query("BEGIN"); await client.query(`UPDATE product_variants SET base_price_rp=$2 WHERE id=$1`,[id,base]); await client.query(`UPDATE price_rules SET margin_rp=$2,manual_price_rp=$3,updated_at=now() WHERE variant_id=$1`,[id,margin,manual]); await client.query(`INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'price_updated','product_variant',$2,$3)`,[admin.id,id,{base,margin,manual}]); await client.query("COMMIT"); } catch(e){await client.query("ROLLBACK");throw e;} finally{client.release();}
  revalidatePath("/admin/catalog"); revalidatePath("/topup/mobile-legends");
}

export async function toggleProduct() {
  const admin=await currentAdmin(); if (!admin || admin.role!=="owner") throw new Error("Tidak diizinkan");
  const current=(await db().query<{active:boolean}>("SELECT active FROM products WHERE slug='mobile-legends'")).rows[0];
  if (!current.active && (!process.env.MIDTRANS_SERVER_KEY || !process.env.MIDTRANS_SIGNATURE_KEY || !process.env.DIGIFLAZZ_USERNAME || !process.env.DIGIFLAZZ_API_KEY)) throw new Error("Konfigurasi Midtrans dan Digiflazz belum lengkap");
  const r=await db().query<{id:string;active:boolean}>(`UPDATE products SET active=NOT active WHERE slug='mobile-legends' RETURNING id,active`);
  if(r.rows[0]) await db().query(`INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'product_toggled','product',$2,$3)`,[admin.id,r.rows[0].id,{active:r.rows[0].active}]);
  revalidatePath("/admin/catalog"); revalidatePath("/topup/mobile-legends"); revalidatePath("/");
}
