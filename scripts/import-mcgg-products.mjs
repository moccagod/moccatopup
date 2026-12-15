import { createHash } from "node:crypto";
import pg from "pg";

const username = process.env.DIGIFLAZZ_USERNAME;
const key = process.env.DIGIFLAZZ_API_KEY;
if (!process.env.DATABASE_URL || !username || !key) throw new Error("DATABASE_URL dan kredensial Digiflazz wajib diatur");

const sign = createHash("md5").update(username + key + "pricelist").digest("hex");
const response = await fetch("https://api.digiflazz.com/v1/price-list", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ cmd: "prepaid", username, sign }),
  signal: AbortSignal.timeout(20000), cache: "no-store"
});
const body = await response.json().catch(() => ({}));
if (!response.ok || !Array.isArray(body.data)) throw new Error(`Daftar harga Digiflazz gagal: HTTP ${response.status}`);
const products = body.data.filter(item => {
  const brand = String(item.brand ?? "");
  const name = String(item.product_name ?? "");
  const price = Number(item.price);
  return /^(magic chess|magic chess go go|mcgg)$/i.test(brand)
    && /diamond|pass|membership|mingguan|bulanan|weekly|monthly|card/i.test(name)
    && item.buyer_product_status && item.seller_product_status
    && Number.isSafeInteger(price) && price > 0;
});
if (!products.length) throw new Error("Tidak ada SKU Magic Chess: Go Go aktif yang cocok");

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
const client = await pool.connect();
let imported = 0;
try {
  await client.query("BEGIN");
  const product = await client.query("SELECT id FROM products WHERE slug='magic-chess-go-go'");
  if (!product.rows[0]) throw new Error("Jalankan migrasi Magic Chess: Go Go terlebih dahulu");
  for (const item of products) {
    const sku = String(item.buyer_sku_code);
    const name = String(item.product_name).replace(/^magic chess(?:\s*[:\-]?\s*go go)?\s*/i, "").trim();
    if (name.length < 2 || name.length > 80) continue;
    const variant = await client.query(`INSERT INTO product_variants(product_id,provider_sku,name,base_price_rp,active)
      VALUES($1,$2,$3,$4,true) ON CONFLICT(provider_sku) DO UPDATE SET name=EXCLUDED.name,base_price_rp=EXCLUDED.base_price_rp,active=true
      WHERE product_variants.product_id=$1 RETURNING id`, [product.rows[0].id, sku, name, Number(item.price)]);
    if (!variant.rows[0]) continue;
    await client.query(`INSERT INTO price_rules(variant_id,margin_rp) VALUES($1,$2)
      ON CONFLICT(variant_id) DO UPDATE SET margin_rp=EXCLUDED.margin_rp,updated_at=now()
      WHERE price_rules.manual_price_rp IS NULL`, [variant.rows[0].id, Math.ceil(Number(item.price) * 0.05)]);
    imported++;
  }
  await client.query("COMMIT");
  console.log(`${imported} SKU Magic Chess: Go Go aktif diproses`);
} catch (error) { await client.query("ROLLBACK"); throw error; }
finally { client.release(); await pool.end(); }
