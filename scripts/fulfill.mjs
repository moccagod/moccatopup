import { createHash } from "node:crypto";
import pg from "pg";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL wajib diatur");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
const interval = Number(process.env.FULFILL_POLL_MS || 10000);
const username = process.env.DIGIFLAZZ_USERNAME;
if (process.argv.slice(2).some(arg => !arg.startsWith("--live-test-order=") && !arg.startsWith("--production-order="))) throw new Error("Argumen worker tidak dikenal");
const liveTestArgs = process.argv.filter(arg => arg.startsWith("--live-test-order="));
const productionArgs = process.argv.filter(arg => arg.startsWith("--production-order="));
if (liveTestArgs.length + productionArgs.length > 1) throw new Error("Hanya satu nomor pesanan uji yang boleh dipilih");
const liveTestOrder = liveTestArgs[0]?.slice("--live-test-order=".length) || null;
const productionOrder = productionArgs[0]?.slice("--production-order=".length) || null;
const selectedOrder = liveTestOrder || productionOrder;
if (selectedOrder && !/^MC-[A-F0-9]{16}$/.test(selectedOrder)) throw new Error("Nomor pesanan uji tidak valid");
if (process.env.DIGIFLAZZ_TESTING !== "false") throw new Error("Worker ini hanya memakai Digiflazz Production");
const gatewayProduction = process.env.PAYMENT_GATEWAY === "doku" ? process.env.DOKU_IS_PRODUCTION === "true" : process.env.MIDTRANS_IS_PRODUCTION === "true";
if (liveTestOrder && (process.env.PAYMENT_GATEWAY === "doku" || process.env.MIDTRANS_IS_PRODUCTION !== "false")) throw new Error("Uji satu pesanan hanya untuk Midtrans Sandbox");
if (productionOrder && !gatewayProduction) throw new Error("Uji satu pesanan Production membutuhkan gateway Production");
if (!liveTestOrder && !gatewayProduction) throw new Error("Worker umum membutuhkan gateway Production; gunakan --live-test-order untuk satu pesanan Midtrans Sandbox");
const key = process.env.DIGIFLAZZ_API_KEY;
if (!username || !key) throw new Error("DIGIFLAZZ_USERNAME dan DIGIFLAZZ_API_KEY wajib diatur");
if (liveTestOrder) console.log(JSON.stringify({ event:"digiflazz_live_test_ready", order:liveTestOrder, sku:"MT-MLBB-5", max_price:2500 }));
if (productionOrder) console.log(JSON.stringify({ event:"digiflazz_production_order_ready", order:productionOrder, sku:"MT-MLBB-5", max_price:2500 }));
let stopping = false;
process.on("SIGTERM", () => { stopping = true; });
process.on("SIGINT", () => { stopping = true; });

async function claim() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(`SELECT e.id,e.aggregate_id,o.order_number,o.game_user_id,o.game_zone_id,i.provider_sku,i.base_price_rp,t.status provider_status,t.created_at provider_created
      FROM outbox_events e JOIN orders o ON o.id=e.aggregate_id JOIN order_items i ON i.order_id=o.id LEFT JOIN provider_transactions t ON t.order_id=o.id
      WHERE e.event_type='digiflazz_topup' AND e.processed_at IS NULL AND e.available_at<=now() AND o.payment_status='paid'
        AND ($1::text IS NULL OR (o.order_number=$1 AND i.provider_sku='MT-MLBB-5' AND i.base_price_rp<=2500))
      ORDER BY e.available_at,e.id FOR UPDATE OF e SKIP LOCKED LIMIT 1`,[selectedOrder]);
    const job = result.rows[0];
    if (!job) { await client.query("COMMIT"); return null; }
    if (job.provider_status === "success" || job.provider_status === "failed") {
      await client.query("UPDATE outbox_events SET processed_at=now() WHERE id=$1",[job.id]);
      await client.query("COMMIT"); return null;
    }
    if (job.provider_created && Date.now()-new Date(job.provider_created).getTime() > 89*86400000) {
      await client.query("UPDATE orders SET fulfillment_status='needs_help',updated_at=now() WHERE id=$1",[job.aggregate_id]);
      await client.query("UPDATE outbox_events SET processed_at=now() WHERE id=$1",[job.id]);
      await client.query("INSERT INTO order_events(order_id,source,event) VALUES($1,'worker','status_check_too_old')",[job.aggregate_id]);
      await client.query("COMMIT"); return null;
    }
    await client.query(`INSERT INTO provider_transactions(order_id,provider_reference,status) VALUES($1,$2,'pending') ON CONFLICT(order_id) DO NOTHING`,[job.aggregate_id,job.order_number]);
    await client.query(`UPDATE outbox_events SET attempts=attempts+1,available_at=now()+interval '2 minutes' WHERE id=$1`,[job.id]);
    await client.query(`UPDATE orders SET fulfillment_status='processing',updated_at=now() WHERE id=$1 AND fulfillment_status IN ('queued','waiting')`,[job.aggregate_id]);
    await client.query("COMMIT");
    return job;
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}

async function fulfill(job) {
  const customerNo = `${job.game_user_id}${job.game_zone_id ? job.game_zone_id : ""}`;
  const body = { username, buyer_sku_code: job.provider_sku, customer_no: customerNo, ref_id: job.order_number, sign: createHash("md5").update(username+key+job.order_number).digest("hex"), testing:false, max_price: selectedOrder ? 2500 : Number(job.base_price_rp) };
  let data;
  try {
    const response = await fetch("https://api.digiflazz.com/v1/transaction", { method:"POST", headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(15000) });
    const result = await response.json();
    data = result.data;
    const detail = `kode ${String(data?.rc || "-").slice(0,20)}, pesan ${String(data?.message || "-").slice(0,150)}`;
    if (!response.ok) throw new Error(`HTTP ${response.status}, ${detail}`);
    if (!data || data.ref_id !== job.order_number || typeof data.buyer_sku_code !== "string" || data.buyer_sku_code.toUpperCase() !== job.provider_sku.toUpperCase() || data.customer_no !== customerNo) throw new Error(`Respons tidak cocok, ${detail}`);
  } catch (error) {
    if (["41", "42", "45"].includes(String(data?.rc ?? ""))) {
      const code = String(data.rc);
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(`UPDATE orders SET fulfillment_status='needs_help',updated_at=now() WHERE id=$1 AND payment_status='paid' AND fulfillment_status IN ('queued','processing')`,[job.aggregate_id]);
        await client.query(`UPDATE provider_transactions SET status='failed',response_code=$2,response_message='Konfigurasi Production ditolak Digiflazz; transaksi tidak terbentuk',last_checked_at=now(),updated_at=now() WHERE order_id=$1`,[job.aggregate_id,code]);
        await client.query(`UPDATE outbox_events SET processed_at=now() WHERE id=$1`,[job.id]);
        await client.query(`INSERT INTO order_events(order_id,source,event,details) VALUES($1,'worker','production_config_rejected',$2)`,[job.aggregate_id,{code}]);
        await client.query("COMMIT");
      } catch (failure) { await client.query("ROLLBACK"); throw failure; } finally { client.release(); }
      console.error(JSON.stringify({ event:"digiflazz_config_rejected", ref:job.order_number, code, retry:false }));
    } else {
      console.error(JSON.stringify({ event:"digiflazz_uncertain", ref:job.order_number, reason:error instanceof Error ? error.message : "unknown" }));
    }
    return;
  }
  if (!["Sukses", "Gagal", "Pending"].includes(data.status) || !data.rc) {
    console.error(JSON.stringify({ event:"digiflazz_unexpected_response", ref:job.order_number, status:String(data.status ?? ""), code:String(data.rc ?? ""), message:String(data.message ?? "").slice(0,150) }));
    return;
  }
  const status = data.status === "Sukses" ? "success" : data.status === "Gagal" ? "failed" : "pending";
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query("SELECT fulfillment_status FROM orders WHERE id=$1 FOR UPDATE",[job.aggregate_id]);
    if (["success","needs_help"].includes(current.rows[0]?.fulfillment_status)) { await client.query("UPDATE outbox_events SET processed_at=now() WHERE id=$1",[job.id]); await client.query("COMMIT"); return; }
    await client.query(`UPDATE provider_transactions SET status=$2,response_code=$3,response_message=$4,serial_number=$5,last_checked_at=now(),updated_at=now() WHERE order_id=$1`,[job.aggregate_id,status,String(data.rc || "").slice(0,20),String(data.message || "").slice(0,300),String(data.sn || "").slice(0,100)]);
    if (status !== "pending") {
      await client.query(`UPDATE orders SET fulfillment_status=$2,updated_at=now() WHERE id=$1`,[job.aggregate_id,status === "failed" ? "needs_help" : "success"]);
      if (status === "success") {
        const commission = await client.query(`SELECT reseller_id,commission_rp FROM order_incentives WHERE order_id=$1 AND reseller_id IS NOT NULL`,[job.aggregate_id]);
        const row = commission.rows[0];
        if (row && Number(row.commission_rp) > 0) {
          const entry = await client.query(`INSERT INTO wallet_ledger_entries(user_id,amount_rp,entry_type,idempotency_key,reason) VALUES($1,$2,'commission',$3,$4) ON CONFLICT(idempotency_key) DO NOTHING RETURNING id`,[row.reseller_id,row.commission_rp,`commission:${job.aggregate_id}`,`Komisi pesanan ${job.order_number}`]);
          if (entry.rowCount) await client.query(`UPDATE wallet_accounts SET balance_rp=balance_rp+$2 WHERE user_id=$1`,[row.reseller_id,row.commission_rp]);
        }
      }
      await client.query(`UPDATE outbox_events SET processed_at=now() WHERE id=$1`,[job.id]);
    }
    await client.query(`INSERT INTO order_events(order_id,source,event,details) VALUES($1,'digiflazz',$2,$3)`,[job.aggregate_id,status,{ code:String(data.rc || "").slice(0,20) }]);
    await client.query("COMMIT");
    console.log(JSON.stringify({ event:"digiflazz_result", ref:job.order_number, status, code:String(data.rc || "").slice(0,20) }));
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}

try {
  while (!stopping) {
    try { const job = await claim(); if (job) await fulfill(job); }
    catch (error) { console.error(JSON.stringify({ event:"fulfill_worker_error", reason:error instanceof Error ? error.message : "unknown" })); }
    await new Promise(resolve => setTimeout(resolve, interval));
  }
} finally { await pool.end(); }
