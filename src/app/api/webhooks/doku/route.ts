import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { validDokuNotification } from "@/lib/doku";
import { creditWallet } from "@/lib/wallet";
import { logEvent } from "@/lib/log";

export const runtime = "nodejs";

type Notice = { order?: { invoice_number?: string; amount?: number | string }; transaction?: { status?: string; original_request_id?: string } };

export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (raw.length > 64_000) return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  let valid = false;
  try { valid = validDokuNotification(request.headers, raw); } catch { return NextResponse.json({ error: "DOKU not configured" }, { status: 503 }); }
  if (!valid) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  let notice: Notice;
  try { notice = JSON.parse(raw) as Notice; } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const number = notice?.order?.invoice_number;
  if (!number || !/^(MC|WT|JK)-[A-F0-9]{16}$/.test(number)) return NextResponse.json({ ok: true, ignored: true });
  if (notice.transaction?.status !== "SUCCESS") return NextResponse.json({ ok: true, ignored: true });
  const amount = Number(notice.order?.amount);
  if (!Number.isSafeInteger(amount) || amount < 1) return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    if (number.startsWith("MC-")) {
      const result = await client.query<{ id: string; total_rp: string; payment_status: string }>(
        `SELECT o.id,o.total_rp,o.payment_status FROM orders o JOIN payments p ON p.order_id=o.id
         WHERE o.order_number=$1 AND p.idempotency_key=$2 FOR UPDATE OF o`, [number, `doku:${number}`]);
      const order = result.rows[0];
      if (!order || Number(order.total_rp) !== amount) { await client.query("ROLLBACK"); return NextResponse.json({ error: "Transaction mismatch" }, { status: 400 }); }
      if (order.payment_status !== "paid") {
        await client.query("UPDATE orders SET payment_status='paid',fulfillment_status='queued',updated_at=now() WHERE id=$1", [order.id]);
        await client.query("UPDATE payments SET status='paid',provider_reference=$2,updated_at=now() WHERE order_id=$1", [order.id, notice.transaction.original_request_id ?? null]);
        await client.query("INSERT INTO outbox_events(event_type,aggregate_id) VALUES('digiflazz_topup',$1) ON CONFLICT DO NOTHING", [order.id]);
        await client.query("INSERT INTO order_events(order_id,source,event) VALUES($1,'doku','paid')", [order.id]);
      }
    } else if (number.startsWith("WT-")) {
      const result = await client.query<{ id: string; user_id: string; amount_rp: string; paid_rp: string; status: string }>(
        `SELECT t.id,t.user_id,t.amount_rp,p.amount_rp AS paid_rp,t.status FROM wallet_topups t JOIN payments p ON p.wallet_topup_id=t.id
         WHERE p.idempotency_key=$1 FOR UPDATE OF t`, [`doku:${number}`]);
      const topup = result.rows[0];
      if (!topup || Number(topup.paid_rp) !== amount) { await client.query("ROLLBACK"); return NextResponse.json({ error: "Transaction mismatch" }, { status: 400 }); }
      if (topup.status === "pending") {
        await creditWallet(client, topup.user_id, Number(topup.amount_rp), `wallet-topup:${topup.id}`, "topup");
        await client.query("UPDATE wallet_topups SET status='paid' WHERE id=$1", [topup.id]);
        await client.query("UPDATE payments SET status='paid',provider_reference=$2,updated_at=now() WHERE wallet_topup_id=$1", [topup.id, notice.transaction.original_request_id ?? null]);
      }
    } else {
      const result = await client.query<{ id: string; amount_rp: string; payment_status: string }>(
        `SELECT j.id,j.amount_rp,j.payment_status FROM joki_requests j JOIN joki_payments p ON p.request_id=j.id
         WHERE j.request_number=$1 AND j.payment_method IN ('doku','doku_va') AND p.idempotency_key=$2 FOR UPDATE OF j`, [number, `doku:${number}`]);
      const joki = result.rows[0];
      if (!joki || Number(joki.amount_rp) !== amount) { await client.query("ROLLBACK"); return NextResponse.json({ error: "Transaction mismatch" }, { status: 400 }); }
      if (joki.payment_status !== "paid") {
        await client.query("UPDATE joki_requests SET payment_status='paid',updated_at=now() WHERE id=$1", [joki.id]);
        await client.query("UPDATE joki_payments SET status='paid',provider_reference=$2,updated_at=now() WHERE request_id=$1", [joki.id, notice.transaction.original_request_id ?? null]);
        await client.query("INSERT INTO joki_events(request_id,source,event) VALUES($1,'doku','paid')", [joki.id]);
      }
    }
    await client.query("COMMIT");
    return NextResponse.json({ ok: true });
  } catch {
    await client.query("ROLLBACK");
    logEvent("error", "doku_callback_failed", { route: "/api/webhooks/doku" });
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  } finally { client.release(); }
}
