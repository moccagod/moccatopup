import type { PoolClient } from "pg";

export async function priceIncentive(client: PoolClient, input: { code: string; variantId: string; productId: string; basePrice: number; listPrice: number; userId: string | null; accountVerified: boolean; paymentMethod: string }) {
  const code = input.code.trim().toUpperCase();
  if (!code) return { total: input.listPrice, discount: 0, commission: 0, promoId: null, resellerId: null };
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) throw new Error("INVALID_CODE");
  const promo = await client.query<{ id: string; discount_type: string; discount_value: number; max_discount_rp: string | null; quota: number | null; per_user_limit: number | null; new_user_only: boolean }>(
    `SELECT id,discount_type,discount_value,max_discount_rp,quota,per_user_limit,new_user_only FROM promo_codes
     WHERE code=$1 AND active
       AND (product_id IS NULL OR product_id=$2) AND (variant_id IS NULL OR variant_id=$3) AND min_order_rp<=$4 FOR UPDATE`,
    [code, input.productId, input.variantId, input.listPrice]);
  if (promo.rows[0]) {
    const p = promo.rows[0];
    if (p.new_user_only && (!input.userId || !input.accountVerified)) throw new Error("PROMO_ACCOUNT_REQUIRED");
    if (p.new_user_only) {
      await client.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [input.userId]);
      const prior = await client.query("SELECT 1 FROM orders WHERE user_id=$1 AND payment_status IN ('paid','pending') LIMIT 1", [input.userId]);
      if (prior.rowCount) throw new Error("PROMO_NOT_NEW_USER");
    }
    const usage = await client.query<{ count: string }>(`SELECT count(*) FROM order_incentives i JOIN orders o ON o.id=i.order_id WHERE i.promo_id=$1 AND o.payment_status IN ('paid','pending')`, [p.id]);
    if (p.quota !== null && Number(usage.rows[0].count) >= p.quota) throw new Error("PROMO_QUOTA");
    if (p.per_user_limit && input.userId) {
      const perUser = await client.query<{ count: string }>(`SELECT count(*) FROM order_incentives i JOIN orders o ON o.id=i.order_id WHERE i.promo_id=$1 AND o.user_id=$2 AND o.payment_status IN ('paid','pending')`, [p.id, input.userId]);
      if (Number(perUser.rows[0].count) >= p.per_user_limit) throw new Error("PROMO_USER_LIMIT");
    }
    const raw = p.discount_type === "percent" ? Math.floor(input.listPrice * p.discount_value / 100) : p.discount_value;
    const discount = Math.min(raw, p.max_discount_rp === null ? raw : Number(p.max_discount_rp), input.listPrice - 1);
    const total = input.listPrice - discount;
    return { total, discount, commission: 0, promoId: p.id, resellerId: null };
  }
  const reseller = await client.query<{ user_id: string; referral_discount_rp: string; referral_discount_percent: number; commission_rp: string; commission_percent: number }>(`SELECT r.user_id,g.referral_discount_rp,g.referral_discount_percent,g.commission_rp,g.commission_percent FROM resellers r JOIN reseller_game_rules g ON g.reseller_id=r.user_id WHERE r.code=$1 AND r.active AND g.product_id=$2`, [code, input.productId]);
  const r = reseller.rows[0];
  if (!r) throw new Error("INVALID_CODE");
  if (r.user_id === input.userId) throw new Error("SELF_REFERRAL");
  const rawDiscount = r.referral_discount_percent > 0 ? Math.floor(input.listPrice * r.referral_discount_percent / 100) : Number(r.referral_discount_rp);
  const discount = Math.min(rawDiscount, input.listPrice - 1);
  const total = input.listPrice - discount;
  const commission = r.commission_percent > 0 ? Math.floor(total * r.commission_percent / 100) : Number(r.commission_rp);
  return { total, discount, commission, promoId: null, resellerId: r.user_id };
}

export async function creditOrderCommission(client: PoolClient, orderId: string) {
  const result = await client.query<{ reseller_id: string; commission_rp: string }>(`SELECT i.reseller_id,i.commission_rp FROM order_incentives i JOIN orders o ON o.id=i.order_id WHERE i.order_id=$1 AND o.payment_status='paid' AND o.fulfillment_status='success' AND i.reseller_id IS NOT NULL`, [orderId]);
  const row = result.rows[0];
  if (!row || Number(row.commission_rp) <= 0) return;
  const entry = await client.query(`INSERT INTO wallet_ledger_entries(user_id,amount_rp,entry_type,idempotency_key,reason) VALUES($1,$2,'commission',$3,$4) ON CONFLICT(idempotency_key) DO NOTHING RETURNING id`, [row.reseller_id, row.commission_rp, `commission:${orderId}`, `Komisi pesanan ${orderId}`]);
  if (entry.rowCount) await client.query("UPDATE wallet_accounts SET balance_rp=balance_rp+$2 WHERE user_id=$1", [row.reseller_id, row.commission_rp]);
}
