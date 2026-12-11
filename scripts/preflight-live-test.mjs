import { createHash } from "node:crypto";
import pg from "pg";

const username = process.env.DIGIFLAZZ_USERNAME;
const key = process.env.DIGIFLAZZ_API_KEY;
if (process.argv.length > 2) throw new Error("Argumen tidak dikenal");
if (!process.env.DATABASE_URL || !username || !key) throw new Error("DATABASE_URL, DIGIFLAZZ_USERNAME, dan Production Key diperlukan");
if (process.env.MIDTRANS_IS_PRODUCTION !== "false" || process.env.DIGIFLAZZ_TESTING !== "false") throw new Error("Midtrans harus Sandbox dan Digiflazz harus Production");

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
let variant;
let pendingPaid;
try {
  const result = await client.query(`SELECT v.base_price_rp,v.active,p.active AS product_active FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.provider_sku='MT-MLBB-5'`);
  variant = result.rows[0];
  const queue = await client.query(`SELECT count(*)::int AS total FROM outbox_events e JOIN orders o ON o.id=e.aggregate_id WHERE e.event_type='digiflazz_topup' AND e.processed_at IS NULL AND o.payment_status='paid'`);
  pendingPaid = queue.rows[0].total;
} finally { await client.end(); }
if (!variant?.active || !variant.product_active) throw new Error("Aktifkan 5 Diamond di admin MoccaTopup terlebih dahulu");
if (pendingPaid !== 0) throw new Error(`Masih ada ${pendingPaid} pesanan paid dalam antrean; periksa sebelum uji live`);

const sign = suffix => createHash("md5").update(username + key + suffix).digest("hex");
const request = async (path, payload) => {
  const response = await fetch(`https://api.digiflazz.com/v1/${path}`, {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload), signal: AbortSignal.timeout(15000),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}, kode ${String(body.data?.rc ?? "-")}, pesan ${String(body.data?.message ?? "-").slice(0,150)}`);
  return body.data;
};

const listed = await request("price-list", { cmd: "prepaid", username, code: "MT-MLBB-5", sign: sign("pricelist") });
if (!Array.isArray(listed)) throw new Error(`Daftar harga gagal: kode ${String(listed?.rc ?? "-")}`);
const product = listed.find(item => item.buyer_sku_code === "MT-MLBB-5");
if (!product || product.brand !== "MOBILE LEGENDS" || !product.buyer_product_status || !product.seller_product_status) throw new Error("SKU 5 Diamond tidak aktif di Digiflazz Production");
const price = Number(product.price);
if (!Number.isSafeInteger(price) || price <= 0 || price > 2500) throw new Error("Harga modal Digiflazz melebihi batas uji Rp2.500");
const balance = await request("cek-saldo", { cmd: "deposit", username, sign: sign("depo") });
if (typeof balance?.deposit !== "number") throw new Error(`Saldo Production tidak terbaca: kode ${String(balance?.rc ?? "-")}`);
if (balance.deposit < price) throw new Error("Saldo Digiflazz Production tidak cukup");
console.log(JSON.stringify({ ready:true, sku:"MT-MLBB-5", cost_rp:price, balance_rp:balance.deposit, queued_paid_orders:pendingPaid }));
