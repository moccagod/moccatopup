import pg from "pg";

const orderNumber = process.argv[2];
if (process.argv.length !== 3 || !/^MC-[A-F0-9]{16}$/.test(orderNumber)) {
  throw new Error("Berikan satu nomor pesanan MC-XXXXXXXXXXXXXXXX");
}
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL wajib diatur");

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("BEGIN");
  const failed = await client.query(`
    SELECT 1 FROM orders o
    JOIN order_items i ON i.order_id=o.id
    JOIN provider_transactions t ON t.order_id=o.id
    WHERE o.order_number=$1 AND o.fulfillment_status='needs_help'
      AND i.provider_sku='MT-MLBB-5' AND t.status='failed' AND t.response_code='41'`, [orderNumber]);
  if (failed.rowCount !== 1) throw new Error("Pesanan gagal kode 41 tidak ditemukan; katalog tidak diubah");
  const result = await client.query("UPDATE product_variants SET active=false WHERE provider_sku='MT-MLBB-5' AND active=true RETURNING provider_sku", []);
  await client.query("COMMIT");
  console.log(JSON.stringify({ sku: "MT-MLBB-5", disabled: result.rowCount === 1 }));
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
