"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSnap } from "@/lib/midtrans";
import { createDokuCheckout, dokuMethodsFor, DOKU_VA_FEE } from "@/lib/doku";
import { onlineGateway } from "@/lib/payment-gateway";
import { currentUser } from "@/lib/user-account";
import { debitWallet } from "@/lib/wallet";
import { digest } from "@/lib/topup";
import { encryptJokiCredentials } from "@/lib/joki-credentials";
import { logEvent } from "@/lib/log";
import { notifyAdminNewOrder } from "@/lib/admin-notification";
import { serviceFee } from "@/lib/service-fee";
import { quoteJoki, type RankSlug } from "@/lib/joki-rank";

const roles = ["Semua role", "Jungler", "Gold Lane", "EXP Lane", "Mid Lane", "Roamer"];
const loginMethods = ["Moonton", "VK", "TikTok", "Facebook"];
const channels = ["other_qris", "gopay", "shopeepay", "ovo", "dana", "bank_transfer", "cimb_va", "danamon_va", "bsi_va"];

export async function createJokiOrder(form: FormData) {
  if (process.env.JOKI_BOOKING_ENABLED !== "true") redirect("/joki?error=closed");
  const serviceId = String(form.get("service") ?? "");
  const stars = Number(form.get("stars"));
  const quotedPrice = Number(form.get("quoted_price"));
  const startDivision = Number(form.get("start_division"));
  const startStars = Number(form.get("start_stars"));
  const requestKey = String(form.get("request_key") ?? "");
  const accessKey = String(form.get("access_key") ?? "");
  const rawPhone = String(form.get("whatsapp") ?? "").replace(/[\s()-]/g, "");
  const phone = rawPhone.startsWith("08") ? `62${rawPhone.slice(1)}` : rawPhone.startsWith("+62") ? rawPhone.slice(1) : rawPhone;
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const loginMethod = String(form.get("login_method") ?? "");
  const loginIdentifier = String(form.get("login_identifier") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const nickname = String(form.get("nickname") ?? "").trim();
  const name = nickname || email;
  const preferredRole = String(form.get("preferred_role") ?? "Semua role");
  const preferredHeroes = String(form.get("preferred_heroes") ?? "").trim();
  const details = String(form.get("details") ?? "").trim();
  const paymentMethod = String(form.get("payment_method") ?? "");
  const gateway = onlineGateway();
  if (gateway === "doku" && paymentMethod === "doku" && process.env.DOKU_QRIS_ENABLED !== "true") redirect("/joki?error=closed");

  if (!/^[a-f0-9-]{36}$/i.test(serviceId) || !/^[a-f0-9-]{36}$/i.test(requestKey) || !/^[A-Za-z0-9_-]{32}$/.test(accessKey) || !Number.isSafeInteger(stars) || stars < 1 || stars > 500 || !Number.isSafeInteger(quotedPrice) || quotedPrice < 1 || !/^628\d{8,12}$/.test(phone) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254 || !loginMethods.includes(loginMethod) || loginIdentifier.length < 3 || loginIdentifier.length > 254 || password.length < 1 || password.length > 256 || nickname.length > 80 || !roles.includes(preferredRole) || preferredHeroes.length > 300 || details.length > 300 || ![gateway, "moccash", ...(gateway === "doku" ? ["doku_va"] : [])].includes(paymentMethod)) redirect("/joki?error=1");
  const account = paymentMethod === "moccash" ? await currentUser() : null;
  if (paymentMethod === "moccash" && !account?.email_verified_at) redirect("/account?mode=login");
  const services = (await db().query<{ id: string; slug: string; name: string; price_per_star_rp: string; minimum_stars: number; active: boolean }>("SELECT id,slug,name,price_per_star_rp,minimum_stars,active FROM joki_services")).rows;
  const service = services.find(item => item.id === serviceId && item.active);
  const quote = service && quoteJoki({ rank: service.slug as RankSlug, division: startDivision, stars: startStars }, stars, services.map(item => ({ slug: item.slug, name: item.name, price: Number(item.price_per_star_rp), minimum: item.minimum_stars, active: item.active })));
  if (!service || !quote || stars < service.minimum_stars || quote.total !== quotedPrice) redirect("/joki?error=1");
  const totalPrice = quotedPrice + serviceFee(quotedPrice, paymentMethod) + (paymentMethod === "doku_va" ? DOKU_VA_FEE : 0);
  const number = `JK-${randomBytes(8).toString("hex").toUpperCase()}`;
  const client = await db().connect();
  let existingNumber: string | null = null;
  let newRequestId: string | null = null;
  try {
    await client.query("BEGIN");
    const prior = await client.query<{ request_number: string; user_id: string | null; contact_phone: string; access_token_hash: string }>("SELECT request_number,user_id,contact_phone,access_token_hash FROM joki_requests WHERE request_key=$1", [requestKey]);
    if (prior.rows[0]) {
      if (prior.rows[0].contact_phone !== phone || prior.rows[0].user_id !== (account?.id ?? null) || prior.rows[0].access_token_hash !== digest(accessKey)) throw new Error("JOKI_DUPLICATE_MISMATCH");
      existingNumber = prior.rows[0].request_number;
    }
    if (!existingNumber) {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [phone]);
    const recent = await client.query<{ count: string }>("SELECT count(*) FROM joki_requests WHERE contact_phone=$1 AND created_at > now() - interval '24 hours'", [phone]);
    if (Number(recent.rows[0].count) >= 3) throw new Error("JOKI_RATE_LIMIT");
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO joki_requests(contact_name,contact_phone,contact_email,details,service_id,stars,amount_rp,payment_method,payment_status,request_number,user_id,access_token_hash,request_key,nickname,preferred_role,preferred_heroes,login_method,status,start_division,start_stars,price_breakdown)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,'pending',$9,$10,$11,$12,$13,$14,$15,$16,'new',$17,$18,$19) ON CONFLICT(request_key) DO NOTHING RETURNING id`,
      [name, phone, email, details, service.id, stars, totalPrice, paymentMethod, number, account?.id ?? null, digest(accessKey), requestKey, nickname || null, preferredRole, preferredHeroes || null, loginMethod, startDivision, startStars, JSON.stringify(quote.lines)],
    );
    if (!inserted.rows[0]) {
      const concurrent = await client.query<{ request_number: string; user_id: string | null; contact_phone: string; access_token_hash: string }>("SELECT request_number,user_id,contact_phone,access_token_hash FROM joki_requests WHERE request_key=$1", [requestKey]);
      if (!concurrent.rows[0] || concurrent.rows[0].contact_phone !== phone || concurrent.rows[0].user_id !== (account?.id ?? null) || concurrent.rows[0].access_token_hash !== digest(accessKey)) throw new Error("JOKI_DUPLICATE_MISMATCH");
      existingNumber = concurrent.rows[0].request_number;
    } else {
      const id = inserted.rows[0].id;
      newRequestId = id;
      const encrypted = encryptJokiCredentials(id, { loginIdentifier, password });
      await client.query("INSERT INTO joki_credentials(request_id,nonce,ciphertext,auth_tag) VALUES($1,$2,$3,$4)", [id, encrypted.nonce, encrypted.ciphertext, encrypted.authTag]);
      await client.query("INSERT INTO joki_payments(request_id,idempotency_key,amount_rp,status) VALUES($1,$2,$3,$4)", [id, `${paymentMethod === "doku_va" ? "doku" : paymentMethod}:${number}`, totalPrice, paymentMethod === "moccash" ? "paid" : "pending"]);
      if (paymentMethod === "moccash" && account) {
        const debit = await debitWallet(client, account.id, totalPrice, `joki-purchase:${id}`, "purchase");
        if (debit !== "debited") throw new Error("INSUFFICIENT_WALLET_BALANCE");
        await client.query("UPDATE joki_requests SET payment_status='paid' WHERE id=$1", [id]);
        await client.query("INSERT INTO joki_events(request_id,source,event) VALUES($1,'moccash','paid')", [id]);
      }
      await client.query("INSERT INTO joki_events(request_id,source,event) VALUES($1,'storefront','created')", [id]);
    }
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    if (error instanceof Error && error.message === "INSUFFICIENT_WALLET_BALANCE") redirect("/joki?error=balance");
    if (error instanceof Error && error.message === "JOKI_RATE_LIMIT") redirect("/joki?error=limit");
    throw error;
  } finally { client.release(); }
  if (existingNumber) redirect(`/joki/request/${existingNumber}?key=${accessKey}`);
  await notifyAdminNewOrder({ kind: "Joki", number, adminId: newRequestId ?? undefined, item: `${service.name} (${stars} bintang)`, amount: totalPrice, paid: paymentMethod === "moccash" });
  if (paymentMethod === "moccash") redirect(`/joki/request/${number}?key=${accessKey}`);

  let checkoutUrl: string | null = null;
  try {
    const finishUrl = new URL(`/joki/request/${number}`, process.env.APP_URL || "http://localhost:3000");
    finishUrl.searchParams.set("key", accessKey);
    checkoutUrl = gateway === "doku"
      ? await createDokuCheckout(number, totalPrice, finishUrl.toString(), dokuMethodsFor(paymentMethod as "doku" | "doku_va"))
      : await createSnap(number, totalPrice, `Joki ${service.name} ${stars} bintang`, finishUrl.toString(), email, "joki-mlbb", channels, `+${phone}`);
    await db().query("UPDATE joki_payments SET checkout_url=$2,updated_at=now() WHERE idempotency_key=$1", [`${gateway}:${number}`, checkoutUrl]);
  } catch {
    logEvent("error", `joki_${gateway}_create_failed`, { route: "/joki" });
    await db().query("INSERT INTO joki_events(request_id,source,event) SELECT id,$2,'checkout_unavailable' FROM joki_requests WHERE request_number=$1", [number,gateway]);
  }
  if (checkoutUrl) redirect(checkoutUrl);
  redirect(`/joki/request/${number}?key=${accessKey}`);
}
