import pg from "pg";

const orderNumber = process.argv[2];
if (process.argv.length !== 3 || !/^MC-[A-F0-9]{16}$/.test(orderNumber)) {
  throw new Error("Berikan satu nomor pesanan MC-XXXXXXXXXXXXXXXX");
}
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL wajib diatur");

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const result = await client.query(`
    SELECT o.order_number, o.payment_status, o.fulfillment_status,
           i.provider_sku, i.base_price_rp,
           (o.game_user_id IS NOT NULL AND o.game_user_id <> '') AS has_game_user_id,
           count(e.id) FILTER (WHERE e.event_type='digiflazz_topup' AND e.processed_at IS NULL) AS pending_topup_events,
           min(e.available_at) FILTER (WHERE e.event_type='digiflazz_topup' AND e.processed_at IS NULL) AS next_retry_at,
           count(t.id) AS provider_transactions,
           max(t.status) AS provider_status,
           max(t.response_code) AS provider_code,
           max(t.last_checked_at) AS provider_checked_at
    FROM orders o
    JOIN order_items i ON i.order_id=o.id
    LEFT JOIN outbox_events e ON e.aggregate_id=o.id
    LEFT JOIN provider_transactions t ON t.order_id=o.id
    WHERE o.order_number=$1
    GROUP BY o.id, i.id`, [orderNumber]);
  const variant = await client.query("SELECT active FROM product_variants WHERE provider_sku='MT-MLBB-5'");
  console.log(JSON.stringify({ ...(result.rows[0] ?? { found: false, order_number: orderNumber }), variant_active: variant.rows[0]?.active ?? null }));
} finally {
  await client.end();
}
