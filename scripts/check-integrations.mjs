import { createHash } from "node:crypto";

if (!process.env.MIDTRANS_SERVER_KEY || !process.env.DIGIFLAZZ_USERNAME || !process.env.DIGIFLAZZ_API_KEY) {
  throw new Error("Kredensial integrasi belum lengkap di environment");
}
let failed = false;

try {
  const production = process.env.MIDTRANS_IS_PRODUCTION === "true";
  const authorization = `Basic ${Buffer.from(`${process.env.MIDTRANS_SERVER_KEY}:`).toString("base64")}`;
  const response = await fetch(`https://api.${production ? "" : "sandbox."}midtrans.com/v2/MC-CONNECTION-CHECK/status`, {
    headers: { Authorization: authorization }, signal: AbortSignal.timeout(10000), cache: "no-store"
  });
  const body = await response.json().catch(() => ({}));
  const statusCode = String(body.status_code ?? "unknown").slice(0, 12);
  const accepted = (response.ok || response.status === 404) && statusCode === "404";
  console.log(`Midtrans ${production ? "Production" : "Sandbox"}: HTTP ${response.status}, status_code ${statusCode}${accepted ? " (kunci diterima; order pemeriksaan tidak ada)" : " (periksa kredensial atau respons API)"}`);
  if (!accepted) failed = true;
} catch (error) {
  failed = true;
  console.log(`Midtrans: koneksi gagal (${error instanceof Error ? error.name : "unknown"}, ${error instanceof Error && "cause" in error && error.cause && typeof error.cause === "object" && "code" in error.cause ? error.cause.code : "unknown"})`);
}

try {
  const username = process.env.DIGIFLAZZ_USERNAME;
  const balanceSign = createHash("md5").update(username + process.env.DIGIFLAZZ_API_KEY + "depo").digest("hex");
  const balanceResponse = await fetch("https://api.digiflazz.com/v1/cek-saldo", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cmd: "deposit", username, sign: balanceSign }),
    signal: AbortSignal.timeout(10000), cache: "no-store"
  });
  const balanceBody = await balanceResponse.json().catch(() => ({}));
  const balanceOk = balanceResponse.ok && typeof balanceBody.data?.deposit === "number" && !balanceBody.data?.rc;
  const balanceCode = String(balanceBody.data?.rc ?? balanceBody.rc ?? "unknown").slice(0, 12);
  console.log(`Digiflazz Production cek saldo: HTTP ${balanceResponse.status}, ${balanceOk ? `autentikasi diterima, saldo Rp${balanceBody.data.deposit}` : `gagal, kode ${balanceCode}, field deposit ${typeof balanceBody.data?.deposit === "number" ? "ada" : "tidak ada"}`}`);
  if (!balanceOk) failed = true;

  const sign = createHash("md5").update(username + process.env.DIGIFLAZZ_API_KEY + "pricelist").digest("hex");
  const response = await fetch("https://api.digiflazz.com/v1/price-list", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cmd: "prepaid", username, code: "MT-MLBB-5", sign }),
    signal: AbortSignal.timeout(10000), cache: "no-store"
  });
  const body = await response.json().catch(() => ({}));
  const count = Array.isArray(body.data) ? body.data.length : null;
  const code = count === null ? String(body.data?.rc ?? body.rc ?? "unknown").slice(0, 12) : null;
  const sku = Array.isArray(body.data) ? body.data.find(item => item.buyer_sku_code === "MT-MLBB-5") : null;
  console.log(`Digiflazz Production daftar harga: HTTP ${response.status}, ${response.ok && count !== null ? `${count} produk diterima; MT-MLBB-5 ${sku ? `modal Rp${sku.price}, buyer ${sku.buyer_product_status}, seller ${sku.seller_product_status}` : "tidak ditemukan"}` : `gagal, kode ${code ?? "unknown"}`}`);
  if (!response.ok || count === null || !sku || !sku.buyer_product_status || !sku.seller_product_status || !Number.isSafeInteger(Number(sku.price)) || Number(sku.price) <= 0) failed = true;
} catch (error) {
  failed = true;
  console.log(`Digiflazz: koneksi gagal (${error instanceof Error ? error.name : "unknown"}, ${error instanceof Error && "cause" in error && error.cause && typeof error.cause === "object" && "code" in error.cause ? error.cause.code : "unknown"})`);
}
if (failed) process.exitCode = 1;
