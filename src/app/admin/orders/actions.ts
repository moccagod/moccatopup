"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";

export async function addOrderNote(form: FormData) {
  const admin = await currentAdmin();
  if (!admin) throw new Error("Tidak diizinkan");
  const number = String(form.get("number") ?? "").trim().toUpperCase();
  const note = String(form.get("note") ?? "").trim();
  if (!/^MC-[A-F0-9]{16}$/.test(number) || note.length < 10 || note.length > 1000) throw new Error("Catatan tidak valid");
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const order = await client.query<{ id: string }>("SELECT id FROM orders WHERE order_number=$1 FOR UPDATE", [number]);
    if (!order.rows[0]) throw new Error("Pesanan tidak ditemukan");
    await client.query("INSERT INTO order_events(order_id,source,event,details) VALUES($1,'admin','note_added',$2)", [order.rows[0].id, { note, adminId: admin.id }]);
    await client.query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'order_note_added','order',$2,$3)", [admin.id, order.rows[0].id, { note }]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  revalidatePath(`/admin/orders/${number}`);
  redirect(`/admin/orders/${number}?notice=order`);
}
