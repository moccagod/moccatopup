import { createHash } from "node:crypto";
import pg from "pg";

// Sinkronisasi harga supplier Digiflazz -> katalog Mocca Topup.
// - base_price_rp (harga modal) diperbarui dari price-list Digiflazz.
// - margin_rp diperbarui menjadi ceil(base_price_rp * 5%) selama
//   price_rules.manual_price_rp IS NULL (harga manual admin tidak disentuh).
// - Tidak membuat varian baru dan tidak mengubah status `active`.
// Pemakaian: node scripts/update-prices-from-digiflazz.mjs [--dry-run]

const dryRun = process.argv.includes("--dry-run");
const unknownArgs = process.argv.slice(2).filter(arg => arg !== "--dry-run");
if (unknownArgs.length) throw new Error(`Argumen tidak dikenal: ${unknownArgs.join(", ")}`);

if (!process.env.DATABASE_URL || !process.env.DIGIFLAZZ_USERNAME || !process.env.DIGIFLAZZ_API_KEY) {
  throw new Error("DATABASE_URL, DIGIFLAZZ_USERNAME, dan DIGIFLAZZ_API_KEY wajib diatur");
}

const MARGIN_RATE = 0.05;
const maxChangePct = Number(process.env.PRICE_SYNC_MAX_CHANGE_PCT || 50);
if (!Number.isFinite(maxChangePct) || maxChangePct <= 0) throw new Error("PRICE_SYNC_MAX_CHANGE_PCT tidak valid");

const username = process.env.DIGIFLAZZ_USERNAME;
const key = process.env.DIGIFLAZZ_API_KEY;
const sign = createHash("md5").update(username + key + "pricelist").digest("hex");
const response = await fetch("https://api.digiflazz.com/v1/price-list", {
  method: "POST",
  headers: { "Content-Type": "application/json", Accept: "application/json" },
  body: JSON.stringify({ cmd: "prepaid", username, sign }),
  signal: AbortSignal.timeout(30000),
  cache: "no-store"
});
const body = await response.json().catch(() => ({}));
// Digiflazz membatasi jumlah pengecekan price-list per periode (rc 83).
// Bukan kegagalan permanen: lewati putaran ini, cron akan mencoba lagi nanti.
if (String(body.data?.rc ?? body.rc ?? "") === "83") {
  console.log(JSON.stringify({ event: "price_sync_skipped", reason: "digiflazz_rate_limited", message: String(body.data?.message ?? body.data?.msg ?? "") }));
  process.exit(0);
}
if (!response.ok || !Array.isArray(body.data)) {
  const code = String(body.data?.rc ?? body.rc ?? "unknown").slice(0, 12);
  throw new Error(`Daftar harga Digiflazz gagal: HTTP ${response.status}, kode ${code}`);
}

// Brand Digiflazz yang dipakai storefront: "MOBILE LEGENDS", "FREE FIRE",
// "Magic Chess", "Valorant".
const brandPattern = /^(mobile legends|free fire|magic chess|valorant)$/i;
const priceBySku = new Map();
for (const item of body.data) {
  const sku = String(item.buyer_sku_code ?? "");
  const price = Number(item.price);
  if (!brandPattern.test(String(item.brand ?? "").trim())) continue;
  if (!/^MT-[A-Z0-9-]+$/i.test(sku)) continue;
  if (item.buyer_product_status !== true || item.seller_product_status !== true) continue;
  if (!Number.isSafeInteger(price) || price <= 0) continue;
  // Bila satu SKU muncul beberapa kali, pakai harga termurah yang aktif.
  const current = priceBySku.get(sku);
  if (!current || price < current.price) priceBySku.set(sku, { price });
}
if (!priceBySku.size) throw new Error("Tidak ada SKU game aktif dari price-list Digiflazz");

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
const client = await pool.connect();
const summary = { checked: 0, updated: 0, unchanged: 0, skippedBigJump: [], missingInProvider: [] };

try {
  const variants = await client.query(
    `SELECT v.id, v.provider_sku, v.base_price_rp, v.active, r.margin_rp, r.manual_price_rp
       FROM product_variants v JOIN price_rules r ON r.variant_id = v.id
      WHERE v.provider_sku IS NOT NULL
      ORDER BY v.provider_sku`
  );

  await client.query("BEGIN");
  for (const variant of variants.rows) {
    summary.checked++;
    const supplier = priceBySku.get(variant.provider_sku);
    if (!supplier) { summary.missingInProvider.push(variant.provider_sku); continue; }

    const oldBase = variant.base_price_rp === null ? null : Number(variant.base_price_rp);
    const newBase = supplier.price;
    const newMargin = Math.ceil(newBase * MARGIN_RATE);
    const priceChanged = oldBase !== newBase;
    const marginChanged = variant.manual_price_rp === null && Number(variant.margin_rp) !== newMargin;

    if (priceChanged && oldBase !== null && oldBase > 0) {
      const changePct = Math.abs(newBase - oldBase) / oldBase * 100;
      if (changePct > maxChangePct) {
        summary.skippedBigJump.push({ sku: variant.provider_sku, old: oldBase, new: newBase, pct: Number(changePct.toFixed(1)) });
        continue;
      }
    }
    if (!priceChanged && !marginChanged) { summary.unchanged++; continue; }

    if (dryRun) {
      console.log(JSON.stringify({ dryRun: true, sku: variant.provider_sku, old_base: oldBase, new_base: newBase, old_margin: Number(variant.margin_rp), new_margin: newMargin, manual: variant.manual_price_rp !== null }));
      summary.updated++;
      continue;
    }

    if (priceChanged) {
      await client.query("UPDATE product_variants SET base_price_rp=$2 WHERE id=$1", [variant.id, newBase]);
    }
    if (marginChanged) {
      await client.query(
        "UPDATE price_rules SET margin_rp=$2,updated_at=now() WHERE variant_id=$1 AND manual_price_rp IS NULL",
        [variant.id, newMargin]
      );
    }
    await client.query(
      `INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details)
       VALUES(NULL,'price_auto_updated','product_variant',$1,$2)`,
      [variant.id, { sku: variant.provider_sku, old_base_price_rp: oldBase, new_base_price_rp: newBase, margin_rp: newMargin, source: "digiflazz_price_sync" }]
    );
    summary.updated++;
  }

  if (dryRun) await client.query("ROLLBACK"); else await client.query("COMMIT");
  console.log(JSON.stringify({
    event: "price_sync_done",
    dryRun,
    marginRate: MARGIN_RATE,
    maxChangePct,
    checked: summary.checked,
    updated: summary.updated,
    unchanged: summary.unchanged,
    skippedBigJump: summary.skippedBigJump,
    missingInProvider: summary.missingInProvider.length,
    missingSkus: summary.missingInProvider.slice(0, 20)
  }));
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
