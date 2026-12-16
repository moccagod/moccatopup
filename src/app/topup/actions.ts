"use server";
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { activeVariants, digest, newAccessKey, sellPrice, validGameId } from "@/lib/topup";
import { createSnap } from "@/lib/midtrans";
import { createDokuCheckout, dokuMethodsFor, DOKU_VA_FEE } from "@/lib/doku";
import { onlineGateway } from "@/lib/payment-gateway";
import { logEvent } from "@/lib/log";
import { currentUser } from "@/lib/user-account";
import { debitWallet } from "@/lib/wallet";
import { notifyAdminNewOrder } from "@/lib/admin-notification";
import { priceIncentive } from "@/lib/incentives";
import { serviceFee } from "@/lib/service-fee";

export async function createOrder(form: FormData) {
  const productSlug = String(form.get("product_slug") ?? "");
  const returnPath = productSlug === "free-fire" ? "/topup/free-fire" : productSlug === "magic-chess-go-go" ? "/topup/magic-chess-go-go" : productSlug === "valorant-point" ? "/topup/valorant-point" : "/topup/mobile-legends";
  if (process.env.TOPUP_CHECKOUT_ENABLED !== "true") redirect(`${returnPath}?error=closed`);
  const variantId = String(form.get("variant") ?? "");
  const userId = String(form.get("user_id") ?? "").trim();
  const zoneId = String(form.get("zone_id") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const whatsapp = String(form.get("whatsapp") ?? "").trim();
  const paymentMethod = String(form.get("payment_method") ?? "");
  const gateway = onlineGateway();
  if (gateway === "doku" && paymentMethod === "doku" && process.env.DOKU_QRIS_ENABLED !== "true") redirect(`${returnPath}?error=closed`);
  if (paymentMethod !== gateway && paymentMethod !== "moccash" && !(gateway === "doku" && paymentMethod === "doku_va")) redirect(`${returnPath}?error=1`);
  const account = await currentUser();
  if (paymentMethod === "moccash" && !account?.email_verified_at) redirect("/account?mode=login");
  const requestKey = String(form.get("request_key") ?? "");
  if (paymentMethod === "moccash" && !/^[a-f0-9-]{36}$/.test(requestKey)) redirect(`${returnPath}?error=1`);
  const variant = (await activeVariants()).find(v => v.id === variantId);
  if (!variant || variant.slug !== (productSlug || "mobile-legends") || !validGameId(userId, variant.game_id_pattern) || (variant.zone_required && !validGameId(zoneId, variant.zone_id_pattern)) || (!variant.zone_required && zoneId) || (email && (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) || (whatsapp && !/^\+?62[0-9]{8,13}$/.test(whatsapp.replace(/[\s-]/g, "").replace(/^0/, "62")))) redirect(`${returnPath}?error=1`);
  const contactWhatsapp = whatsapp ? whatsapp.replace(/[\s-]/g, "").replace(/^0/, "62").replace(/^62/, "+62") : null;
  const price = sellPrice(variant);
  if (String(price) !== String(form.get("quoted_price") ?? "")) redirect(`${returnPath}?error=1`);
  const promoCode = String(form.get("promo_code") ?? "");
  const number = `MC-${randomBytes(8).toString("hex").toUpperCase()}`;
  const accessKey = newAccessKey();
  const client = await db().connect();
  let existingOrder: string | null = null;
  let chargedPrice = price;
  try {
    await client.query("BEGIN");
    const incentive = await priceIncentive(client, { code: promoCode, variantId: variant.id, productId: variant.product_id, basePrice: Number(variant.base_price_rp), listPrice: price, userId: account?.id ?? null, accountVerified: !!account?.email_verified_at, paymentMethod });
    chargedPrice = incentive.total + serviceFee(incentive.total, paymentMethod) + (paymentMethod === "doku_va" ? DOKU_VA_FEE : 0);
    const order = await client.query<{ id:string }>(`INSERT INTO orders(order_number,user_id,contact_email,contact_whatsapp,game_user_id,game_zone_id,total_rp,access_token_hash,request_key) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(request_key) DO NOTHING RETURNING id`, [number,account?.id ?? null,account?.email ?? (email || null),contactWhatsapp,userId,zoneId || null,chargedPrice,digest(accessKey),paymentMethod === "moccash" ? requestKey : null]);
    if (!order.rows[0]) {
      const prior = await client.query<{ order_number: string }>("SELECT order_number FROM orders WHERE request_key=$1 AND user_id=$2", [requestKey, account?.id]);
      if (!prior.rows[0]) throw new Error("Permintaan checkout tidak valid");
      existingOrder = prior.rows[0].order_number;
      await client.query("COMMIT");
    } else {
    const id = order.rows[0].id;
    if (incentive.discount || incentive.commission) await client.query("INSERT INTO order_incentives(order_id,promo_id,reseller_id,list_price_rp,discount_rp,commission_rp) VALUES($1,$2,$3,$4,$5,$6)", [id,incentive.promoId,incentive.resellerId,price,incentive.discount,incentive.commission]);
    await client.query(`INSERT INTO order_items(order_id,variant_id,product_name,variant_name,provider_sku,base_price_rp,margin_rp,unit_price_rp) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`, [id,variant.id,variant.product_name,variant.name,variant.provider_sku,variant.base_price_rp,price-Number(variant.base_price_rp),price]);
    if (paymentMethod === "moccash" && account) {
      const debit = await debitWallet(client, account.id, chargedPrice, `purchase:${id}`, "purchase");
      if (debit !== "debited") throw new Error("INSUFFICIENT_WALLET_BALANCE");
      await client.query("UPDATE orders SET payment_status='paid',fulfillment_status='queued' WHERE id=$1", [id]);
      await client.query(`INSERT INTO payments(order_id,idempotency_key,amount_rp,status) VALUES($1,$2,$3,'paid')`, [id,`wallet:${number}`,chargedPrice]);
      await client.query(`INSERT INTO outbox_events(event_type,aggregate_id) VALUES('digiflazz_topup',$1) ON CONFLICT DO NOTHING`, [id]);
      await client.query(`INSERT INTO order_events(order_id,source,event) VALUES($1,'moccash','paid')`, [id]);
    } else {
      await client.query(`INSERT INTO payments(order_id,idempotency_key,amount_rp,status) VALUES($1,$2,$3,'pending')`, [id,`${gateway}:${number}`,chargedPrice]);
    }
    await client.query(`INSERT INTO order_events(order_id,source,event) VALUES($1,'storefront','created')`,[id]);
    await client.query("COMMIT");
    }
  } catch (error) { await client.query("ROLLBACK"); if (error instanceof Error && error.message === "INSUFFICIENT_WALLET_BALANCE") redirect(`${returnPath}?error=balance`); if (error instanceof Error && error.message === "SELF_REFERRAL") redirect(`${returnPath}?error=referral`); if (error instanceof Error && ["INVALID_CODE","PROMO_ACCOUNT_REQUIRED","PROMO_NOT_NEW_USER","PROMO_QUOTA","PROMO_USER_LIMIT","MARGIN_GUARD"].includes(error.message)) redirect(`${returnPath}?error=promo`); throw error; } finally { client.release(); }
  if (existingOrder) redirect(`/order/${existingOrder}`);
  await notifyAdminNewOrder({ kind: "Topup", number, item: `${variant.product_name} ${variant.name}`, amount: chargedPrice, paid: paymentMethod === "moccash" });
  if (paymentMethod === "moccash") redirect(`/order/${number}`);
  let checkoutUrl: string | null = null;
  try {
    const finishUrl = new URL(`/order/${number}`, process.env.APP_URL || "http://localhost:3000");
    checkoutUrl = gateway === "doku"
      ? await createDokuCheckout(number, chargedPrice, finishUrl.toString(), dokuMethodsFor(paymentMethod as "doku" | "doku_va"))
      : await createSnap(number, chargedPrice, `${variant.product_name} ${variant.name}`, finishUrl.toString(), email || undefined, `${variant.slug}-topup`, ["other_qris", "gopay", "shopeepay", "ovo", "dana", "bank_transfer", "cimb_va", "danamon_va", "bsi_va"], contactWhatsapp || undefined);
    await db().query(`UPDATE payments SET checkout_url=$2,updated_at=now() WHERE idempotency_key=$1`, [`${gateway}:${number}`,checkoutUrl]);
  } catch {
    logEvent("error", `${gateway}_create_failed`, { route: returnPath });
    await db().query(`INSERT INTO order_events(order_id,source,event) SELECT id,$2,'checkout_unavailable' FROM orders WHERE order_number=$1`,[number,gateway]);
  }
  if (checkoutUrl) redirect(checkoutUrl);
  redirect(`/order/${number}`);
}
