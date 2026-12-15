"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { decryptJokiCredentials } from "@/lib/joki-credentials";
import { gatewayReady } from "@/lib/payment-gateway";

const validId = (value: string) => /^[a-f0-9-]{36}$/i.test(value);
const statuses = ["new", "contacted", "quoted", "in_progress", "completed", "cancelled"];

export async function saveJokiService(form: FormData) {
  const admin = await currentAdmin();
  if (!admin || admin.role !== "owner") throw new Error("Tidak diizinkan");
  const id = String(form.get("id") ?? "");
  const price = Number(form.get("price"));
  const minimum = Number(form.get("minimum"));
  if (!validId(id) || !Number.isSafeInteger(price) || price < 1 || price > 1000000 || !Number.isSafeInteger(minimum) || minimum < 1 || minimum > 500) throw new Error("Harga joki tidak valid");
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const before = await client.query("SELECT price_per_star_rp,minimum_stars FROM joki_services WHERE id=$1 FOR UPDATE", [id]);
    if (!before.rows[0]) throw new Error("Layanan tidak ditemukan");
    await client.query("UPDATE joki_services SET price_per_star_rp=$2,minimum_stars=$3,updated_at=now() WHERE id=$1", [id, price, minimum]);
    await client.query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'joki_service_updated','joki_service',$2,$3)", [admin.id, id, { before: before.rows[0], price, minimum }]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  revalidatePath("/admin/joki/services"); revalidatePath("/joki");
  redirect("/admin/joki/services?notice=joki");
}

export async function toggleJokiService(form: FormData) {
  const admin = await currentAdmin();
  if (!admin || admin.role !== "owner") throw new Error("Tidak diizinkan");
  const id = String(form.get("id") ?? "");
  if (!validId(id)) throw new Error("Layanan tidak valid");
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const current = await client.query<{ active: boolean }>("SELECT active FROM joki_services WHERE id=$1 FOR UPDATE", [id]);
    if (!current.rows[0]) throw new Error("Layanan tidak ditemukan");
    if (!current.rows[0].active && (process.env.JOKI_BOOKING_ENABLED !== "true" || !/^[a-f0-9]{64}$/i.test(process.env.JOKI_CREDENTIALS_KEY ?? "") || !gatewayReady())) throw new Error("Pemesanan joki belum siap di server");
    const service = await client.query<{ active: boolean }>("UPDATE joki_services SET active=NOT active,updated_at=now() WHERE id=$1 RETURNING active", [id]);
    if (!service.rows[0]) throw new Error("Layanan tidak ditemukan");
    await client.query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'joki_service_toggled','joki_service',$2,$3)", [admin.id, id, { active: service.rows[0].active }]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  revalidatePath("/admin/joki/services"); revalidatePath("/joki");
  redirect("/admin/joki/services?notice=joki");
}

export async function updateJokiRequest(form: FormData) {
  const admin = await currentAdmin();
  if (!admin) throw new Error("Tidak diizinkan");
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  const note = String(form.get("note") ?? "").trim();
  if (!validId(id) || !statuses.includes(status) || note.length > 1000) throw new Error("Data joki tidak valid");
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const before = await client.query<{ status: string; payment_status: string; admin_note: string | null }>("SELECT status,payment_status,admin_note FROM joki_requests WHERE id=$1 FOR UPDATE", [id]);
    if (!before.rows[0]) throw new Error("Permintaan tidak ditemukan");
    if (["in_progress", "completed"].includes(status) && before.rows[0].payment_status !== "paid") throw new Error("Pembayaran belum sah");
    if (status === "cancelled" && before.rows[0].payment_status === "paid") throw new Error("Pesanan berbayar memerlukan pengembalian dana lebih dulu");
    if (before.rows[0].status === "completed" && status !== "completed") throw new Error("Pesanan selesai tidak dapat dibuka kembali");
    await client.query("UPDATE joki_requests SET status=$2,admin_note=$3,updated_at=now() WHERE id=$1", [id, status, note || null]);
    if (["completed", "cancelled"].includes(status)) await client.query("DELETE FROM joki_credentials WHERE request_id=$1", [id]);
    await client.query("INSERT INTO joki_events(request_id,source,event,details) VALUES($1,'admin','status_updated',$2)", [id, { from: before.rows[0].status, to: status, adminId: admin.id }]);
    await client.query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'joki_request_updated','joki_request',$2,$3)", [admin.id, id, { before: before.rows[0], status, note }]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  revalidatePath("/admin/joki"); revalidatePath(`/admin/joki/${id}`);
  redirect(`/admin/joki/${id}?notice=joki`);
}

export type RevealState = { loginIdentifier: string; password: string; error: string };

export async function revealJokiCredentials(_previous: RevealState, form: FormData): Promise<RevealState> {
  const admin = await currentAdmin();
  if (!admin) return { loginIdentifier: "", password: "", error: "Tidak diizinkan" };
  const id = String(form.get("id") ?? "");
  if (!validId(id)) return { loginIdentifier: "", password: "", error: "Permintaan tidak valid" };
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ payment_status: string; status: string; nonce: Buffer; ciphertext: Buffer; auth_tag: Buffer }>(
      "SELECT j.payment_status,j.status,c.nonce,c.ciphertext,c.auth_tag FROM joki_requests j JOIN joki_credentials c ON c.request_id=j.id WHERE j.id=$1 FOR UPDATE OF j", [id],
    );
    const row = result.rows[0];
    if (!row || row.payment_status !== "paid" || ["completed", "cancelled"].includes(row.status)) {
      await client.query("ROLLBACK");
      return { loginIdentifier: "", password: "", error: "Data login hanya tersedia untuk pesanan berbayar yang sedang ditangani." };
    }
    const credentials = decryptJokiCredentials(id, row);
    await client.query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id) VALUES($1,'joki_credentials_viewed','joki_request',$2)", [admin.id, id]);
    await client.query("COMMIT");
    return { ...credentials, error: "" };
  } catch {
    await client.query("ROLLBACK");
    return { loginIdentifier: "", password: "", error: "Data login belum dapat dibuka." };
  } finally { client.release(); }
}
