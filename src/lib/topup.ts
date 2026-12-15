import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { db } from "@/lib/db";

export const rupiah = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const newAccessKey = () => randomBytes(24).toString("base64url");

export type Variant = { id: string; product_id: string; product_name: string; slug: string; name: string; provider_sku: string; base_price_rp: string; margin_rp: string; manual_price_rp: string | null; game_id_pattern: string; zone_id_pattern: string; zone_required: boolean };
export const sellPrice = (v: Variant) => v.manual_price_rp === null ? Number(v.base_price_rp) + Number(v.margin_rp) : Number(v.manual_price_rp);

export async function activeVariants() {
  const result = await db().query<Variant>(`SELECT v.id, p.id product_id, p.name product_name, p.slug, v.name, v.provider_sku, v.base_price_rp, r.margin_rp, r.manual_price_rp, p.game_id_pattern, p.zone_id_pattern, p.zone_required
    FROM product_variants v JOIN products p ON p.id=v.product_id JOIN price_rules r ON r.variant_id=v.id
    WHERE p.active AND v.active AND v.provider_sku IS NOT NULL AND v.base_price_rp IS NOT NULL ORDER BY (COALESCE(r.manual_price_rp, v.base_price_rp+r.margin_rp)), v.name`);
  return result.rows.filter(v => sellPrice(v) > 0 && Number.isSafeInteger(sellPrice(v)));
}

export async function catalogVariants() {
  const result = await db().query<Variant>(`SELECT v.id, p.id product_id, p.name product_name, p.slug, v.name, v.provider_sku, v.base_price_rp, r.margin_rp, r.manual_price_rp, p.game_id_pattern, p.zone_id_pattern, p.zone_required
    FROM product_variants v JOIN products p ON p.id=v.product_id JOIN price_rules r ON r.variant_id=v.id
    WHERE p.slug IN ('mobile-legends','free-fire','magic-chess-go-go','valorant-point') AND v.provider_sku IS NOT NULL AND v.base_price_rp IS NOT NULL ORDER BY (COALESCE(r.manual_price_rp, v.base_price_rp+r.margin_rp)), v.name`);
  return result.rows.filter(v => sellPrice(v) > 0 && Number.isSafeInteger(sellPrice(v)));
}

export function validGameId(value: string, pattern: string) {
  if (value.length > 32 || pattern.length > 100) return false;
  try { return new RegExp(pattern).test(value); } catch { return false; }
}

export async function authorizedOrder(number: string) {
  if (!/^MC-[A-F0-9]{16}$/.test(number)) return null;
  const ip=(await headers()).get("x-real-ip") || (await headers()).get("x-forwarded-for")?.split(",")[0] || "unknown";
  const limitKey=digest(`${number}:${ip.slice(0,64)}`);
  const limit=await db().query<{attempts:number}>(`SELECT attempts FROM order_lookup_limits WHERE key=$1 AND window_start>now()-interval '15 minutes'`,[limitKey]);
  if ((limit.rows[0]?.attempts||0)>10) return null;
  const result = await db().query<{ id:string; user_id:string|null; order_number:string; payment_status:string; fulfillment_status:string; total_rp:string; game_user_id:string; game_zone_id:string|null; contact_email:string|null; created_at:Date; updated_at:Date; product_name:string; variant_name:string; checkout_url:string|null }>(`SELECT o.id, o.user_id, o.order_number, o.payment_status, o.fulfillment_status, o.total_rp, o.game_user_id, o.game_zone_id, o.contact_email, o.created_at, o.updated_at, i.product_name, i.variant_name, p.checkout_url FROM orders o JOIN order_items i ON i.order_id=o.id LEFT JOIN payments p ON p.order_id=o.id WHERE o.order_number=$1`, [number]);
  const order = result.rows[0];
  if (!order) {
    await db().query(`INSERT INTO order_lookup_limits(key,attempts,window_start) VALUES($1,1,now()) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN order_lookup_limits.window_start<now()-interval '15 minutes' THEN 1 ELSE order_lookup_limits.attempts+1 END,window_start=CASE WHEN order_lookup_limits.window_start<now()-interval '15 minutes' THEN now() ELSE order_lookup_limits.window_start END`,[limitKey]);
    return null;
  }
  return order;
}
