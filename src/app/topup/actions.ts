"use server";
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { activeVariants, digest, newAccessKey, sellPrice, validGameId } from "@/lib/topup";
import { createSnap } from "@/lib/midtrans";
import { logEvent } from "@/lib/log";
import { currentUser } from "@/lib/user-account";
import { debitWallet } from "@/lib/wallet";

export async function createOrder(form: FormData) {
  const variantId = String(form.get("variant") ?? "");
  const userId = String(form.get("user_id") ?? "").trim();
  const zoneId = String(form.get("zone_id") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const whatsapp = String(form.get("whatsapp") ?? "").trim();
  const paymentMethod = String(form.get("payment_method") ?? "");
  if (paymentMethod !== "midtrans" && paymentMethod !== "moccash") redirect("/topup/mobile-legends?error=1");
  const account = paymentMethod === "moccash" ? await currentUser() : null;
  if (paymentMethod === "moccash" && !account?.email_verified_at) redirect("/account?mode=login");
  const requestKey = String(form.get("request_key") ?? "");
  if (paymentMethod === "moccash" && !/^[a-f0-9-]{36}$/.test(requestKey)) redirect("/topup/mobile-legends?error=1");
  const variant = (await activeVariants()).find(v => v.id === variantId);
  if (!variant || !validGameId(userId, variant.game_id_pattern) || (variant.zone_required && !validGameId(zoneId, variant.zone_id_pattern)) || (!variant.zone_required && zoneId) || (email && (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) || (whatsapp && !/^\+?62[0-9]{8,13}$/.test(whatsapp.replace(/[\s-]/g, "").replace(/^0/, "62")))) redirect("/topup/mobile-legends?error=1");
  const contactWhatsapp = whatsapp ? whatsapp.replace(/[\s-]/g, "").replace(/^0/, "62").replace(/^62/, "+62") : null;
  const price = sellPrice(variant);
  if (String(price) !== String(form.get("quoted_price") ?? "")) redirect("/topup/mobile-legends?error=1");
  const number = `MC-${randomBytes(8).toString("hex").toUpperCase()}`;
  const accessKey = newAccessKey();
  const client = await db().connect();
  let existingOrder: string | null = null;
  try {
    await client.query("BEGIN");
    const order = await client.query<{ id:string }>(`INSERT INTO orders(order_number,user_id,contact_email,contact_whatsapp,game_user_id,game_zone_id,total_rp,access_token_hash,request_key) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(request_key) DO NOTHING RETURNING id`, [number,account?.id ?? null,account?.email ?? (email || null),contactWhatsapp,userId,zoneId || null,price,digest(accessKey),paymentMethod === "moccash" ? requestKey : null]);
    if (!order.rows[0]) {
      const prior = await client.query<{ order_number: string }>("SELECT order_number FROM orders WHERE request_key=$1 AND user_id=$2", [requestKey, account?.id]);
      if (!prior.rows[0]) throw new Error("Permintaan checkout tidak valid");
      existingOrder = prior.rows[0].order_number;
      await client.query("COMMIT");
    } else {
    const id = order.rows[0].id;
    await client.query(`INSERT INTO order_items(order_id,variant_id,product_name,variant_name,provider_sku,base_price_rp,margin_rp,unit_price_rp) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`, [id,variant.id,variant.product_name,variant.name,variant.provider_sku,variant.base_price_rp,price-Number(variant.base_price_rp),price]);
    if (paymentMethod === "moccash" && account) {
      const debit = await debitWallet(client, account.id, price, `purchase:${id}`, "purchase");
      if (debit !== "debited") throw new Error("INSUFFICIENT_WALLET_BALANCE");
      await client.query("UPDATE orders SET payment_status='paid',fulfillment_status='queued' WHERE id=$1", [id]);
      await client.query(`INSERT INTO payments(order_id,idempotency_key,amount_rp,status) VALUES($1,$2,$3,'paid')`, [id,`wallet:${number}`,price]);
      await client.query(`INSERT INTO outbox_events(event_type,aggregate_id) VALUES('digiflazz_topup',$1) ON CONFLICT DO NOTHING`, [id]);
      await client.query(`INSERT INTO order_events(order_id,source,event) VALUES($1,'moccash','paid')`, [id]);
    } else {
      await client.query(`INSERT INTO payments(order_id,idempotency_key,amount_rp,status) VALUES($1,$2,$3,'pending')`, [id,`midtrans:${number}`,price]);
    }
    await client.query(`INSERT INTO order_events(order_id,source,event) VALUES($1,'storefront','created')`,[id]);
    await client.query("COMMIT");
    }
  } catch (error) { await client.query("ROLLBACK"); if (error instanceof Error && error.message === "INSUFFICIENT_WALLET_BALANCE") redirect("/topup/mobile-legends?error=balance"); throw error; } finally { client.release(); }
  if (existingOrder) redirect(`/order/${existingOrder}`);
  if (paymentMethod === "moccash") redirect(`/order/${number}?key=${accessKey}`);
  let checkoutUrl: string | null = null;
  try {
    const finishUrl = new URL(`/order/${number}`, process.env.APP_URL || "http://localhost:3000");
    finishUrl.searchParams.set("key", accessKey);
    checkoutUrl = await createSnap(number, price, `${variant.product_name} ${variant.name}`, finishUrl.toString(), email || undefined, "ml-topup", ["other_qris", "gopay", "shopeepay", "ovo", "dana", "bank_transfer", "cimb_va", "danamon_va", "bsi_va"], contactWhatsapp || undefined);
    await db().query(`UPDATE payments SET checkout_url=$2,updated_at=now() WHERE idempotency_key=$1`, [`midtrans:${number}`,checkoutUrl]);
  } catch {
    logEvent("error", "midtrans_create_failed", { route: "/topup/mobile-legends" });
    await db().query(`INSERT INTO order_events(order_id,source,event) SELECT id,'midtrans','checkout_unavailable' FROM orders WHERE order_number=$1`,[number]);
  }
  if (checkoutUrl) redirect(checkoutUrl);
  redirect(`/order/${number}?key=${accessKey}`);
}
