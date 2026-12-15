"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";

async function owner() {
  const admin = await currentAdmin();
  if (!admin || admin.role !== "owner") throw new Error("Tidak diizinkan");
  return admin;
}

export async function saveBanner(form: FormData) {
  const admin = await owner();
  const headline = String(form.get("headline") ?? "").trim();
  const body = String(form.get("body") ?? "").trim();
  const active = form.get("active") === "on";
  if (headline.length < 3 || headline.length > 80 || body.length < 10 || body.length > 240) throw new Error("Teks banner tidak valid");
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const before = await client.query("SELECT headline,body,active FROM site_banner WHERE id=true FOR UPDATE");
    await client.query("UPDATE site_banner SET headline=$1,body=$2,active=$3,updated_at=now() WHERE id=true", [headline, body, active]);
    await client.query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,'site_banner_updated','site_banner','home',$2)", [admin.id, { before: before.rows[0], headline, body, active }]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  revalidatePath("/"); revalidatePath("/admin/promotions");
  redirect("/admin/promotions?notice=banner");
}

function wibDate(value: string, nextDay: boolean) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Tanggal tidak valid");
  const date = new Date(`${value}T00:00:00+07:00`);
  if (Number.isNaN(date.getTime()) || new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(date) !== value) throw new Error("Tanggal tidak valid");
  if (nextDay) date.setUTCDate(date.getUTCDate() + 1);
  return date;
}

export async function savePromotion(form: FormData) {
  const admin = await owner();
  const id = String(form.get("id") ?? "");
  const title = String(form.get("title") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();
  const start = wibDate(String(form.get("start") ?? ""), false);
  const end = wibDate(String(form.get("end") ?? ""), true);
  const active = form.get("active") === "on";
  if ((id && !/^[a-f0-9-]{36}$/i.test(id)) || title.length < 3 || title.length > 80 || description.length < 10 || description.length > 240 || (start && end && end <= start)) throw new Error("Promo tidak valid");
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const result = id ? await client.query<{ id: string }>("UPDATE promotions SET title=$2,description=$3,starts_at=$4,ends_at=$5,active=$6,updated_at=now() WHERE id=$1 RETURNING id", [id, title, description, start, end, active]) : await client.query<{ id: string }>("INSERT INTO promotions(title,description,starts_at,ends_at,active) VALUES($1,$2,$3,$4,$5) RETURNING id", [title, description, start, end, active]);
    if (!result.rows[0]) throw new Error("Promo tidak ditemukan");
    await client.query("INSERT INTO admin_audit_log(admin_id,action,entity_type,entity_id,details) VALUES($1,$2,'promotion',$3,$4)", [admin.id, id ? "promotion_updated" : "promotion_created", result.rows[0].id, { title, description, start, end, active }]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  revalidatePath("/"); revalidatePath("/admin/promotions");
  redirect("/admin/promotions?notice=announcement");
}
