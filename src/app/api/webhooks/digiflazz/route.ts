import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { creditOrderCommission } from "@/lib/incentives";
export const runtime="nodejs";
export async function POST(request:NextRequest){
  const secret=process.env.DIGIFLAZZ_WEBHOOK_SECRET; const header=request.headers.get("x-hub-signature")||"";
  if(!secret || !/^sha1=[a-f0-9]{40}$/i.test(header)) return NextResponse.json({error:"Unauthorized"},{status:401});
  const raw=await request.text(); const expected=createHmac("sha1",secret).update(raw).digest();
  if(!timingSafeEqual(expected,Buffer.from(header.slice(5),"hex"))) return NextResponse.json({error:"Unauthorized"},{status:401});
  type Notice={ref_id?:string;status?:string;buyer_sku_code?:string;customer_no?:string;rc?:string;message?:string;sn?:string};
  let payload:{data?:Notice;hook_id?:unknown;hook?:unknown};
  try{payload=JSON.parse(raw) as typeof payload;}catch{return NextResponse.json({error:"Invalid JSON"},{status:400});}
  if(payload && typeof payload.hook_id==="string" && payload.hook && typeof payload.hook==="object") return NextResponse.json({ok:true});
  const data=payload?.data;
  if(!data || !/^MC-[A-F0-9]{16}$/.test(data.ref_id||"")) return NextResponse.json({ok:true});
  if(!["Sukses","Gagal","Pending"].includes(data.status||"") || typeof data.rc!=="string" || !data.rc) return NextResponse.json({error:"Invalid status"},{status:400});
  const status=data.status==="Sukses"?"success":data.status==="Gagal"?"failed":"pending";
  const client=await db().connect();
  try { await client.query("BEGIN");
    const result=await client.query<{id:string;provider_sku:string;game_user_id:string;game_zone_id:string|null;payment_status:string;fulfillment_status:string}>(`SELECT o.id,o.game_user_id,o.game_zone_id,o.payment_status,o.fulfillment_status,i.provider_sku FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.order_number=$1 FOR UPDATE OF o`,[data.ref_id]);
    const order=result.rows[0];
    if(order && order.payment_status==="paid" && typeof data.buyer_sku_code==="string" && data.buyer_sku_code.toUpperCase()===order.provider_sku.toUpperCase() && data.customer_no===`${order.game_user_id}${order.game_zone_id||""}` && !["success","needs_help"].includes(order.fulfillment_status)) {
      await client.query(`UPDATE provider_transactions SET status=$2,response_code=$3,response_message=$4,serial_number=$5,last_checked_at=now(),updated_at=now() WHERE order_id=$1`,[order.id,status,String(data.rc||"").slice(0,20),String(data.message||"").slice(0,300),String(data.sn||"").slice(0,100)]);
      if(status!=="pending") { await client.query(`UPDATE orders SET fulfillment_status=$2,updated_at=now() WHERE id=$1`,[order.id,status==="success"?"success":"needs_help"]); if(status==="success") await creditOrderCommission(client,order.id); await client.query(`UPDATE outbox_events SET processed_at=now() WHERE event_type='digiflazz_topup' AND aggregate_id=$1`,[order.id]); }
      await client.query(`INSERT INTO order_events(order_id,source,event,details) VALUES($1,'digiflazz_webhook',$2,$3)`,[order.id,status,{code:String(data.rc||"").slice(0,20)}]);
    }
    await client.query("COMMIT"); return NextResponse.json({ok:true});
  } catch {await client.query("ROLLBACK");return NextResponse.json({error:"Processing failed"},{status:500});} finally {client.release();}
}
