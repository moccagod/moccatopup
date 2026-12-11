import pg from "pg";

const orderNumber = process.argv[2];
if (process.argv.length !== 3 || orderNumber !== "MC-CECA03B7C1D0B596") {
  throw new Error("Rekonsiliasi ini hanya berlaku untuk pesanan uji yang telah dikonfirmasi");
}
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL wajib diatur");

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("BEGIN");
  const result = await client.query(`
    SELECT o.id FROM orders o
    JOIN order_items i ON i.order_id=o.id
    JOIN provider_transactions t ON t.order_id=o.id
    JOIN outbox_events e ON e.aggregate_id=o.id AND e.event_type='digiflazz_topup'
    WHERE o.order_number=$1 AND o.payment_status='paid' AND o.fulfillment_status='processing'
      AND i.provider_sku='MT-MLBB-5' AND i.base_price_rp<=2500
      AND t.provider_reference=$1 AND t.status='pending' AND t.response_code='03'
      AND e.processed_at IS NULL
    FOR UPDATE OF o,t,e`, [orderNumber]);
  if (result.rowCount !== 1) throw new Error("Status pesanan berubah atau tidak memenuhi syarat; tidak ada yang diubah");
  const orderId = result.rows[0].id;
  await client.query(`UPDATE provider_transactions SET status='success',response_code='00',
    response_message='Digiflazz Sukses; ref_id dan customer_no cocok; SKU respons berbeda; pembeli mengonfirmasi 5 Diamond masuk',
    last_checked_at=now(),updated_at=now() WHERE order_id=$1`, [orderId]);
  await client.query("UPDATE orders SET fulfillment_status='success',updated_at=now() WHERE id=$1", [orderId]);
  await client.query("UPDATE outbox_events SET processed_at=now() WHERE event_type='digiflazz_topup' AND aggregate_id=$1", [orderId]);
  await client.query(`INSERT INTO order_events(order_id,source,event,details)
    VALUES($1,'worker','manual_success_reconciliation',$2)`, [orderId,
    { provider_code: "00", ref_id_matches: true, customer_no_matches: true, sku_response_mismatch: true, delivered_quantity_confirmed: true }]);
  await client.query("UPDATE product_variants SET active=false WHERE provider_sku='MT-MLBB-5'", []);
  await client.query("COMMIT");
  console.log(JSON.stringify({ order: orderNumber, fulfillment: "success", retry_closed: true, test_sku_disabled: true }));
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
