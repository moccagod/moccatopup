import { createHash } from "node:crypto";

const username = process.env.DIGIFLAZZ_USERNAME;
const key = process.env.DIGIFLAZZ_API_KEY;
if (!username || !key) throw new Error("DIGIFLAZZ_USERNAME dan DIGIFLAZZ_API_KEY wajib diatur");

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

const products = body.data.sort((a, b) => Number(a.price) - Number(b.price));

const types = Object.fromEntries([...new Set(products.map(item => String(item.type ?? "(tanpa tipe)")))].map(type => [type, products.filter(item => String(item.type ?? "(tanpa tipe)") === type).length]));
console.log(`${products.length} produk brand MOBILE LEGENDS ditemukan. Tipe: ${JSON.stringify(types)}`);
for (const item of products) {
  console.log(JSON.stringify({
    sku: item.buyer_sku_code,
    name: item.product_name,
    brand: item.brand,
    type: item.type,
    price: item.price,
    buyer_active: item.buyer_product_status,
    seller_active: item.seller_product_status
  }));
}
