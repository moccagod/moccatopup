import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getMidtransStatus, validSignature, type MidtransNotice } from "@/lib/midtrans";
import { logEvent } from "@/lib/log";
import { creditWallet } from "@/lib/wallet";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  let notice: MidtransNotice;
  try { notice = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (!notice || typeof notice !== "object" || Array.isArray(notice)) return NextResponse.json({ error: "Invalid notification" }, { status: 400 });
  if (typeof notice.order_id !== "string" || !/^(MC|WT|JK)-[A-F0-9]{16}$/.test(notice.order_id)) return NextResponse.json({ ok: true, ignored: true });
  if (!validSignature(notice)) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  let verified: MidtransNotice;
  try { verified = await getMidtransStatus(notice.order_id!); }
  catch { return NextResponse.json({ error: "Status verification unavailable" }, { status: 503 }); }
  if (notice.order_id.startsWith("JK-")) {
    const client = await db().connect();
    try {
      await client.query("BEGIN");
      const result = await client.query<{ id: string; amount_rp: string; payment_status: string }>(
        `SELECT j.id,j.amount_rp,j.payment_status FROM joki_requests j JOIN joki_payments p ON p.request_id=j.id
         WHERE j.request_number=$1 AND j.payment_method='midtrans' AND p.idempotency_key=$2 FOR UPDATE OF j`, [notice.order_id, `midtrans:${notice.order_id}`],
      );
      const joki = result.rows[0];
      if (!joki || verified.order_id !== notice.order_id || Number(verified.gross_amount) !== Number(joki.amount_rp)) {
        await client.query("ROLLBACK"); return NextResponse.json({ error: "Transaction mismatch" }, { status: 400 });
      }
      const status = verified.transaction_status;
      const paid = status === "settlement" || (status === "capture" && verified.fraud_status === "accept");
      const failed = ["deny", "cancel", "failure"].includes(status || "") || (status === "capture" && verified.fraud_status === "deny");
      const expired = status === "expire";
      if (paid && joki.payment_status !== "paid") {
        await client.query("UPDATE joki_requests SET payment_status='paid',updated_at=now() WHERE id=$1", [joki.id]);
        await client.query("UPDATE joki_payments SET status='paid',provider_reference=$2,updated_at=now() WHERE request_id=$1", [joki.id, verified.transaction_id || null]);
        await client.query("INSERT INTO joki_events(request_id,source,event) VALUES($1,'midtrans','paid')", [joki.id]);
      } else if ((failed || expired) && joki.payment_status === "pending") {
        const next = expired ? "expired" : "failed";
        await client.query("UPDATE joki_requests SET payment_status=$2,updated_at=now() WHERE id=$1", [joki.id, next]);
        await client.query("UPDATE joki_payments SET status=$2,updated_at=now() WHERE request_id=$1", [joki.id, next]);
        await client.query("DELETE FROM joki_credentials WHERE request_id=$1", [joki.id]);
        await client.query("INSERT INTO joki_events(request_id,source,event) VALUES($1,'midtrans',$2)", [joki.id, next]);
      }
      await client.query("COMMIT");
      return NextResponse.json({ ok: true });
    } catch { await client.query("ROLLBACK"); logEvent("error", "joki_callback_failed", { route: "/api/webhooks/midtrans" }); return NextResponse.json({ error: "Processing failed" }, { status: 500 }); }
    finally { client.release(); }
  }
  if (notice.order_id.startsWith("WT-")) {
    const client = await db().connect();
    try {
      await client.query("BEGIN");
      const result = await client.query<{ id: string; user_id: string; amount_rp: string; status: string }>(
        `SELECT t.id,t.user_id,t.amount_rp,t.status FROM wallet_topups t JOIN payments p ON p.wallet_topup_id=t.id WHERE p.idempotency_key=$1 FOR UPDATE OF t`, [notice.order_id],
      );
      const topup = result.rows[0];
      if (!topup || verified.order_id !== notice.order_id || Number(verified.gross_amount) !== Number(topup.amount_rp)) {
        await client.query("ROLLBACK"); return NextResponse.json({ error: "Transaction mismatch" }, { status: 400 });
      }
      const status = verified.transaction_status;
      const paid = status === "settlement" || (status === "capture" && verified.fraud_status === "accept");
      const failed = ["deny", "cancel", "failure"].includes(status || "") || (status === "capture" && verified.fraud_status === "deny");
      const expired = status === "expire";
      if (paid && topup.status === "pending") {
        await creditWallet(client, topup.user_id, Number(topup.amount_rp), `wallet-topup:${topup.id}`, "topup");
        await client.query("UPDATE wallet_topups SET status='paid' WHERE id=$1", [topup.id]);
        await client.query("UPDATE payments SET status='paid',provider_reference=$2,updated_at=now() WHERE wallet_topup_id=$1", [topup.id, verified.transaction_id || null]);
      } else if ((failed || expired) && topup.status === "pending") {
        const next = expired ? "expired" : "failed";
        await client.query("UPDATE wallet_topups SET status=$2 WHERE id=$1", [topup.id, next]);
        await client.query("UPDATE payments SET status=$2,updated_at=now() WHERE wallet_topup_id=$1", [topup.id, next]);
      }
      await client.query("COMMIT");
      return NextResponse.json({ ok: true });
    } catch { await client.query("ROLLBACK"); logEvent("error", "wallet_callback_failed", { route: "/api/webhooks/midtrans" }); return NextResponse.json({ error: "Processing failed" }, { status: 500 }); }
    finally { client.release(); }
  }
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{id:string; total_rp:string; payment_status:string}>(`SELECT o.id,o.total_rp,o.payment_status FROM orders o JOIN payments p ON p.order_id=o.id WHERE o.order_number=$1 AND p.idempotency_key=$2 FOR UPDATE OF o`,[notice.order_id, `midtrans:${notice.order_id}`]);
    const order = result.rows[0];
    if (!order) { await client.query("ROLLBACK"); return NextResponse.json({ error: "Unknown order" }, { status: 404 }); }
    if (verified.order_id !== notice.order_id || Number(verified.gross_amount) !== Number(order.total_rp)) { await client.query("ROLLBACK"); return NextResponse.json({ error: "Transaction mismatch" }, { status: 400 }); }
    const status = verified.transaction_status;
    const paid = status === "settlement" || (status === "capture" && verified.fraud_status === "accept");
    const failed = ["deny","cancel","failure"].includes(status || "") || (status === "capture" && verified.fraud_status === "deny");
    const expired = status === "expire";
    if (paid && order.payment_status !== "paid") {
      await client.query(`UPDATE orders SET payment_status='paid',fulfillment_status='queued',updated_at=now() WHERE id=$1`,[order.id]);
      await client.query(`UPDATE payments SET status='paid',provider_reference=$2,updated_at=now() WHERE order_id=$1`,[order.id,verified.transaction_id || null]);
      await client.query(`INSERT INTO outbox_events(event_type,aggregate_id) VALUES('digiflazz_topup',$1) ON CONFLICT DO NOTHING`,[order.id]);
      await client.query(`INSERT INTO order_events(order_id,source,event) VALUES($1,'midtrans','paid')`,[order.id]);
    } else if ((failed || expired) && order.payment_status === "pending") {
      const next = expired ? "expired" : "failed";
      await client.query(`UPDATE orders SET payment_status=$2,updated_at=now() WHERE id=$1`,[order.id,next]);
      await client.query(`UPDATE payments SET status=$2,updated_at=now() WHERE order_id=$1`,[order.id,next]);
      await client.query(`INSERT INTO order_events(order_id,source,event) VALUES($1,'midtrans',$2)`,[order.id,next]);
    }
    await client.query("COMMIT");
    return NextResponse.json({ ok: true });
  } catch { await client.query("ROLLBACK"); logEvent("error","midtrans_callback_failed",{route:"/api/webhooks/midtrans"}); return NextResponse.json({ error: "Processing failed" }, { status: 500 }); }
  finally { client.release(); }
}
