"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, destroySession, verifyPassword } from "@/lib/admin";
import { logEvent } from "@/lib/log";

export async function loginAdmin(form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length > 1024) redirect("/admin/login?error=1");
  const key = email;
  const gate = await db().query<{ blocked: boolean }>(`INSERT INTO admin_login_limits(key, attempts, window_start) VALUES($1,1,now())
    ON CONFLICT(key) DO UPDATE SET attempts = CASE WHEN admin_login_limits.window_start < now() - interval '15 minutes' THEN 1 ELSE admin_login_limits.attempts + 1 END,
    window_start = CASE WHEN admin_login_limits.window_start < now() - interval '15 minutes' THEN now() ELSE admin_login_limits.window_start END
    RETURNING attempts > 8 AS blocked`, [key]);
  if (gate.rows[0]?.blocked) { logEvent("error", "admin_login_limited", { route: "/admin/login" }); redirect("/admin/login?error=1"); }
  const result = await db().query<{ id: string; password_hash: string }>("SELECT id, password_hash FROM admin_users WHERE email = $1 AND active = true", [email]);
  if (!result.rows[0] || !(await verifyPassword(password, result.rows[0].password_hash))) {
    logEvent("info", "admin_login_failed", { route: "/admin/login" });
    redirect("/admin/login?error=1");
  }
  await createSession(result.rows[0].id);
  await db().query("DELETE FROM admin_login_limits WHERE key = $1", [key]);
  logEvent("info", "admin_login_success", { route: "/admin/login" });
  redirect("/admin");
}

export async function logoutAdmin() { await destroySession(); redirect("/admin/login"); }
