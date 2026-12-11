import { createHash } from "node:crypto";
import pg from "pg";

const orderNumber = process.argv[2];
if (process.argv.length !== 3 || !/^MC-[A-F0-9]{16}$/.test(orderNumber)) {
  throw new Error("Berikan satu nomor pesanan MC-XXXXXXXXXXXXXXXX");
}
if (!process.env.DATABASE_URL || !process.env.DIGIFLAZZ_USERNAME || !process.env.DIGIFLAZZ_API_KEY) {
  throw new Error("Konfigurasi database dan Digiflazz diperlukan");
}
if (process.env.MIDTRANS_IS_PRODUCTION !== "false" || process.env.DIGIFLAZZ_TESTING !== "false") {
  throw new Error("Pemeriksaan ini hanya untuk pesanan Midtrans Sandbox dan Digiflazz Production");
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
let order;
try {
  const result = await client.query(`
    SELECT o.payment_status,o.fulfillment_status,o.game_user_id,o.game_zone_id,
           i.provider_sku,i.base_price_rp,t.status AS provider_status,t.response_code AS provider_code,
           t.created_at > now() - interval '89 days' AS within_status_window,
           t.last_checked_at <= now() - interval '1 minute' AS status_check_due,
           e.available_at <= now() AS retry_due
    FROM orders o JOIN order_items i ON i.order_id=o.id
    JOIN provider_transactions t ON t.order_id=o.id
    LEFT JOIN outbox_events e ON e.aggregate_id=o.id AND e.event_type='digiflazz_topup'
    WHERE o.order_number=$1`, [orderNumber]);
  order = result.rows[0];
} finally {
  await client.end();
}
if (!order || !order.within_status_window || order.payment_status !== "paid" || order.provider_sku !== "MT-MLBB-5" ||
    Number(order.base_price_rp) > 2500) {
  throw new Error("Pesanan tidak memenuhi syarat pemeriksaan status terbatas");
}
const pending = order.fulfillment_status === "processing" && order.provider_status === "pending" && order.provider_code === "03";
const confirmed = order.fulfillment_status === "success" && order.provider_status === "success" && order.provider_code === "00";
if (!pending && !confirmed) throw new Error("Status pesanan tidak dapat diperiksa dengan skrip ini");
if (pending && !order.retry_due) throw new Error("Belum dua menit sejak percobaan terakhir; tunggu jadwal pemeriksaan ulang");
if (confirmed && !order.status_check_due) throw new Error("Tunggu setidaknya satu menit sebelum mengecek ulang transaksi sukses");

const username = process.env.DIGIFLAZZ_USERNAME;
const customerNo = `${order.game_user_id}${order.game_zone_id || ""}`;
const sign = createHash("md5").update(username + process.env.DIGIFLAZZ_API_KEY + orderNumber).digest("hex");
const response = await fetch("https://api.digiflazz.com/v1/transaction", {
  method: "POST",
  headers: { "Content-Type": "application/json", Accept: "application/json" },
  body: JSON.stringify({ username, buyer_sku_code: order.provider_sku, customer_no: customerNo,
    ref_id: orderNumber, sign, testing: false, max_price: 2500 }),
  signal: AbortSignal.timeout(15000),
});
const body = await response.json();
const data = body?.data ?? {};
const returnedCustomer = String(data.customer_no ?? "");
const returnedSku = String(data.buyer_sku_code ?? "");
const digits = value => value.replace(/\D/g, "");
console.log(JSON.stringify({
  http: response.status,
  code: String(data.rc ?? "-").slice(0, 20),
  status: String(data.status ?? "-").slice(0, 20),
  ref_id_matches: data.ref_id === orderNumber,
  sku_matches: data.buyer_sku_code === order.provider_sku,
  returned_sku: /^[A-Za-z0-9._-]{1,80}$/.test(returnedSku) ? returnedSku : "<format lain>",
  returned_sku_type: typeof data.buyer_sku_code,
  sku_case_insensitive_matches: returnedSku.toLowerCase() === order.provider_sku.toLowerCase(),
  customer_exact: data.customer_no === customerNo,
  customer_as_string_matches: returnedCustomer === customerNo,
  customer_digits_match: digits(returnedCustomer) === digits(customerNo),
  customer_contains_user_id: returnedCustomer.includes(String(order.game_user_id)),
  customer_contains_zone_id: !order.game_zone_id || returnedCustomer.includes(String(order.game_zone_id)),
  customer_type: typeof data.customer_no,
  customer_length: returnedCustomer.length,
  expected_customer_length: customerNo.length,
  serial_present: Boolean(data.sn),
}));
