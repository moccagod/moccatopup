import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getMidtransStatus, MidtransNotice, validSignature } from "@/lib/midtrans";
import { logEvent } from "@/lib/log";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  let notice: MidtransNotice;
  try { notice = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (!notice || typeof notice !== "object" || typeof notice.order_id !== "string" || !notice.order_id || notice.order_id.length > 50) return NextResponse.json({ error: "Invalid order" }, { status: 400 });
  if (!/^MC-[A-F0-9]{16}$/.test(notice.order_id)) return NextResponse.json({ ok: true, ignored: true });
  if (!validSignature(notice)) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  let verified: MidtransNotice;
  try { verified = await getMidtransStatus(notice.order_id!); }
  catch { return NextResponse.json({ error: "Status verification unavailable" }, { status: 503 }); }
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{id:string; total_rp:string; payment_status:string}>(`SELECT id,total_rp,payment_status FROM orders WHERE order_number=$1 FOR UPDATE`,[notice.order_id]);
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
