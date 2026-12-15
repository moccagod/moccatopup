"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { gatewayReady } from "@/lib/payment-gateway";

function productSlug(form: FormData) {
  const slug = String(form.get("slug") ?? "");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error("Game tidak valid");
  return slug;
}

async function variantProduct(id: string, slug: string) {
  const result = await db().query("SELECT 1 FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id=$1 AND p.slug=$2 AND p.category='Game'", [id, slug]);
  if (!result.rowCount) throw new Error("Nominal tidak ditemukan pada game ini");
}

function refreshCatalog(slug: string) {
  revalidatePath("/admin/catalog");
  revalidatePath(`/admin/catalog/${slug}`);
  revalidatePath(`/topup/${slug}`);
  revalidatePath("/");
  redirect(`/admin/catalog/${slug}?notice=catalog`);
}

export async function saveVariant(form: FormData) {
  const admin=await currentAdmin(); if (!admin || admin.role !== "owner") throw new Error("Tidak diizinkan");
  const slug=productSlug(form);
  const sku=String(form.get("sku")||"").trim(); const name=String(form.get("name")||"").trim();
  const base=Number(form.get("base")); const marginRaw=String(form.get("margin")??"").trim(); const margin=marginRaw ? Number(marginRaw) : Math.ceil(base*5/100); const manualRaw=String(form.get("manual")||"").trim(); const manual=manualRaw ? Number(manualRaw) : null;
  if (!/^[A-Za-z0-9_-]{2,60}$/.test(sku) || name.length<2 || name.length>80 || !Number.isSafeInteger(base) || base<1 || !Number.isSafeInteger(margin) || margin<0 || (manual!==null && (!Number.isSafeInteger(manual)||manual<1))) throw new Error("Data produk tidak valid");
  const client=await db().connect();
  try { await client.query("BEGIN"); const p=await client.query<{id:string}>("SELECT id FROM products WHERE slug=$1 AND category='Game'",[slug]); if(!p.rows[0]) throw new Error("Game tidak ditemukan"); const v=await client.query<{id:string}>(`INSERT INTO product_variants(product_id,provider_sku,name,base_price_rp,active) VALUES($1,$2,$3,$4,false) RETURNING id`,[p.rows[0].id,sku,name,base]); await client.query(`INSERT INTO price_rules(variant_id,margin_rp,manual_price_rp) VALUES($1,$2,$3)`,[v.rows[0].id,margin,manual]); await client.query(`INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'variant_created','product_variant',$2,$3)`,[admin.id,v.rows[0].id,{slug,sku,name,base,margin,manual}]); await client.query("COMMIT"); } catch(e){await client.query("ROLLBACK");throw e;} finally{client.release();}
  refreshCatalog(slug);
}

export async function toggleVariant(form: FormData) {
  const admin=await currentAdmin(); if (!admin || admin.role!=="owner") throw new Error("Tidak diizinkan");
  const slug=productSlug(form);
  const id=String(form.get("id")||""); if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error("ID tidak valid");
  await variantProduct(id,slug);
  const r=await db().query<{active:boolean}>(`UPDATE product_variants SET active=NOT active WHERE id=$1 RETURNING active`,[id]);
  if (r.rows[0]) await db().query(`INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'variant_toggled','product_variant',$2,$3)`,[admin.id,id,{active:r.rows[0].active}]);
  refreshCatalog(slug);
}

export async function updatePrice(form: FormData) {
  const admin=await currentAdmin(); if (!admin || admin.role!=="owner") throw new Error("Tidak diizinkan");
  const slug=productSlug(form);
  const id=String(form.get("id")||""); const base=Number(form.get("base")); const marginRaw=String(form.get("margin")??"").trim(); const margin=marginRaw ? Number(marginRaw) : Math.ceil(base*5/100); const raw=String(form.get("manual")||"").trim(); const manual=raw ? Number(raw) : null;
  if(!/^[a-f0-9-]{36}$/.test(id)||!Number.isSafeInteger(base)||base<1||!Number.isSafeInteger(margin)||margin<0||(manual!==null&&(!Number.isSafeInteger(manual)||manual<1))) throw new Error("Harga tidak valid");
  await variantProduct(id,slug);
  const client=await db().connect();
  try { await client.query("BEGIN"); await client.query(`UPDATE product_variants SET base_price_rp=$2 WHERE id=$1`,[id,base]); await client.query(`UPDATE price_rules SET margin_rp=$2,manual_price_rp=$3,updated_at=now() WHERE variant_id=$1`,[id,margin,manual]); await client.query(`INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'price_updated','product_variant',$2,$3)`,[admin.id,id,{base,margin,manual}]); await client.query("COMMIT"); } catch(e){await client.query("ROLLBACK");throw e;} finally{client.release();}
  refreshCatalog(slug);
}

export async function toggleProduct(form: FormData) {
  const admin=await currentAdmin(); if (!admin || admin.role!=="owner") throw new Error("Tidak diizinkan");
  const slug=productSlug(form);
  const current=(await db().query<{active:boolean}>("SELECT active FROM products WHERE slug=$1 AND category='Game'",[slug])).rows[0];
  if (!current) throw new Error("Game tidak ditemukan");
  if (!current.active && (!gatewayReady() || !process.env.DIGIFLAZZ_USERNAME || !process.env.DIGIFLAZZ_API_KEY)) throw new Error("Konfigurasi pembayaran dan Digiflazz belum lengkap");
  const r=await db().query<{id:string;active:boolean}>(`UPDATE products SET active=NOT active WHERE slug=$1 AND category='Game' RETURNING id,active`,[slug]);
  if(r.rows[0]) await db().query(`INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'product_toggled','product',$2,$3)`,[admin.id,r.rows[0].id,{active:r.rows[0].active}]);
  refreshCatalog(slug);
}
