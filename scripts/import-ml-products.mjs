import { createHash } from "node:crypto";
import pg from "pg";

const username = process.env.DIGIFLAZZ_USERNAME;
const key = process.env.DIGIFLAZZ_API_KEY;
if (!process.env.DATABASE_URL || !username || !key) {
  throw new Error("DATABASE_URL, DIGIFLAZZ_USERNAME, dan DIGIFLAZZ_API_KEY wajib diatur");
}

const sign = createHash("md5").update(username + key + "pricelist").digest("hex");
const response = await fetch("https://api.digiflazz.com/v1/price-list", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ cmd: "prepaid", username, brand: "MOBILE LEGENDS", sign }),
  signal: AbortSignal.timeout(15000),
  cache: "no-store"
});
const body = await response.json().catch(() => ({}));
if (!response.ok || !Array.isArray(body.data)) {
  const code = String(body.data?.rc ?? body.rc ?? "unknown").slice(0, 12);
  throw new Error(`Daftar harga Digiflazz gagal: HTTP ${response.status}, kode ${code}`);
}

const products = body.data.filter(item => {
  const price = Number(item.price);
  return item.brand === "MOBILE LEGENDS"
    && /^MT-MLBB[-A-Za-z0-9]*$/.test(String(item.buyer_sku_code ?? ""))
    && item.buyer_product_status === true
    && item.seller_product_status === true
    && Number.isSafeInteger(price)
    && price > 0;
});
if (!products.length) throw new Error("Tidak ada SKU MT-MLBB aktif yang layak diimpor");

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
const client = await pool.connect();
let inserted = 0;
let existing = 0;
try {
  await client.query("BEGIN");
  const product = await client.query("SELECT id FROM products WHERE slug=$1", ["mobile-legends"]);
  if (!product.rows[0]) throw new Error("Produk Mobile Legends belum ada di database");

  for (const item of products) {
    const sku = String(item.buyer_sku_code);
    const name = String(item.product_name ?? "").replace(/^MOBILE LEGENDS\s+/i, "").trim();
    if (name.length < 2 || name.length > 80) throw new Error(`Nama produk tidak valid untuk SKU ${sku}`);

    const result = await client.query(
      "INSERT INTO product_variants(product_id,provider_sku,name,base_price_rp,active) VALUES($1,$2,$3,$4,false) ON CONFLICT(provider_sku) DO NOTHING RETURNING id",
      [product.rows[0].id, sku, name, Number(item.price)]
    );
    const id = result.rows[0]?.id;
    if (!id) { existing++; continue; }
    await client.query("INSERT INTO price_rules(variant_id,margin_rp) VALUES($1,$2)", [id, Math.ceil(Number(item.price) * 5 / 100)]);
    await client.query(
      "INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES(NULL,'variant_imported','product_variant',$1,$2)",
      [id, { sku, base_price_rp: Number(item.price), source: "digiflazz" }]
    );
    inserted++;
  }
  await client.query("COMMIT");
  console.log(`${inserted} nominal baru diimpor dalam status nonaktif; ${existing} SKU sudah ada. Harga jual awal: modal + 5%, dibulatkan ke atas.`);
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
