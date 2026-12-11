"use server";
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { activeVariants, digest, newAccessKey, sellPrice, validGameId } from "@/lib/topup";
import { createSnap } from "@/lib/midtrans";
import { logEvent } from "@/lib/log";

export async function createOrder(form: FormData) {
  const variantId = String(form.get("variant") ?? "");
  const userId = String(form.get("user_id") ?? "").trim();
  const zoneId = String(form.get("zone_id") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const variant = (await activeVariants()).find(v => v.id === variantId);
  if (!variant || !validGameId(userId, variant.game_id_pattern) || (variant.zone_required && !validGameId(zoneId, variant.zone_id_pattern)) || (!variant.zone_required && zoneId) || (email && (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)))) redirect("/topup/mobile-legends?error=1");
  const price = sellPrice(variant);
  if (String(price) !== String(form.get("quoted_price") ?? "")) redirect("/topup/mobile-legends?error=1");
  const number = `MC-${randomBytes(8).toString("hex").toUpperCase()}`;
  const accessKey = newAccessKey();
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const order = await client.query<{ id:string }>(`INSERT INTO orders(order_number,contact_email,game_user_id,game_zone_id,total_rp,access_token_hash) VALUES($1,$2,$3,$4,$5,$6) RETURNING id`, [number,email || null,userId,zoneId || null,price,digest(accessKey)]);
    const id = order.rows[0].id;
    await client.query(`INSERT INTO order_items(order_id,variant_id,product_name,variant_name,provider_sku,base_price_rp,margin_rp,unit_price_rp) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`, [id,variant.id,variant.product_name,variant.name,variant.provider_sku,variant.base_price_rp,price-Number(variant.base_price_rp),price]);
    await client.query(`INSERT INTO payments(order_id,idempotency_key,amount_rp,status) VALUES($1,$2,$3,'pending')`, [id,`midtrans:${number}`,price]);
    await client.query(`INSERT INTO order_events(order_id,source,event) VALUES($1,'storefront','created')`,[id]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  try {
    const finishUrl = new URL(`/order/${number}`, process.env.APP_URL || "http://localhost:3000");
    finishUrl.searchParams.set("key", accessKey);
    const url = await createSnap(number, price, `${variant.product_name} ${variant.name}`, finishUrl.toString(), email || undefined);
    await db().query(`UPDATE payments SET checkout_url=$2,updated_at=now() WHERE idempotency_key=$1`, [`midtrans:${number}`,url]);
  } catch {
    logEvent("error", "midtrans_create_failed", { route: "/topup/mobile-legends" });
    await db().query(`INSERT INTO order_events(order_id,source,event) SELECT id,'midtrans','checkout_unavailable' FROM orders WHERE order_number=$1`,[number]);
  }
  redirect(`/order/${number}?key=${accessKey}`);
}
