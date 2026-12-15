import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/admin";

const cookieName = "mocca_user_session";
const minPasswordLength = 8;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
const validEmail = (email: string) => email.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);

export async function registerUser(emailInput: string, password: string, nameInput: string, phoneInput: string) {
  const email = emailInput.trim().toLowerCase();
  const name = nameInput.trim().replace(/\s+/g, " ");
  const rawPhone = phoneInput.replace(/[\s()-]/g, "");
  const phone = rawPhone.startsWith("08") ? `62${rawPhone.slice(1)}` : rawPhone.replace(/^\+/, "");
  if (!validEmail(email) || name.length < 2 || name.length > 80 || !/^628\d{8,12}$/.test(phone) || password.length < minPasswordLength || password.length > 1024) return { ok: false as const, reason: "invalid" as const };
  const passwordHash = await hashPassword(password);
  const token = randomBytes(32).toString("hex");
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const user = await client.query<{ id: string }>(
      "INSERT INTO users(email, password_hash, display_name, phone) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id",
      [email, passwordHash, name, phone],
    );
    if (!user.rows[0]) { await client.query("ROLLBACK"); return { ok: false as const, reason: "exists" as const }; }
    await client.query("INSERT INTO email_verifications(user_id, token_hash, expires_at) VALUES($1,$2,now() + interval '24 hours')", [user.rows[0].id, digest(token)]);
    await client.query("INSERT INTO wallet_accounts(user_id) VALUES($1)", [user.rows[0].id]);
    await client.query("COMMIT");
    return { ok: true as const, userId: user.rows[0].id, verificationToken: token };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export async function verifyUserEmail(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ user_id: string }>(
      `UPDATE email_verifications SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now() RETURNING user_id`,
      [digest(token)],
    );
    if (!result.rows[0]) { await client.query("ROLLBACK"); return false; }
    await client.query("UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()) WHERE id = $1", [result.rows[0].user_id]);
    await client.query("COMMIT");
    return true;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function loginUser(emailInput: string, password: string) {
  const input = emailInput.trim().toLowerCase();
  const rawPhone = input.replace(/[\s()-]/g, "");
  const phone = rawPhone.startsWith("08") ? `62${rawPhone.slice(1)}` : rawPhone.replace(/^\+/, "");
  const identifier = validEmail(input) ? input : /^628\d{8,12}$/.test(phone) ? phone : null;
  if (!identifier || password.length > 1024) return false;
  const gate = await db().query<{ blocked: boolean }>(
    `INSERT INTO user_login_attempts(email, attempts) VALUES($1, 1)
     ON CONFLICT(email) DO UPDATE SET
       attempts = CASE WHEN user_login_attempts.window_start < now() - interval '15 minutes' THEN 1 ELSE user_login_attempts.attempts + 1 END,
       window_start = CASE WHEN user_login_attempts.window_start < now() - interval '15 minutes' THEN now() ELSE user_login_attempts.window_start END,
       blocked_until = CASE WHEN user_login_attempts.window_start < now() - interval '15 minutes' THEN NULL WHEN user_login_attempts.attempts >= 8 THEN now() + interval '15 minutes' ELSE user_login_attempts.blocked_until END,
       updated_at = now()
     RETURNING blocked_until > now() AS blocked`, [identifier],
  );
  if (gate.rows[0]?.blocked) return false;
  const result = await db().query<{ id: string; password_hash: string }>("SELECT id, password_hash FROM users WHERE email = $1 OR phone = $1", [identifier]);
  if (!result.rows[0] || !(await verifyPassword(password, result.rows[0].password_hash))) return false;
  await db().query("DELETE FROM user_login_attempts WHERE email = $1", [identifier]);
  const token = randomBytes(32).toString("hex");
  await db().query("INSERT INTO user_sessions(user_id, token_hash, expires_at) VALUES($1,$2,now() + interval '7 days')", [result.rows[0].id, digest(token)]);
  (await cookies()).set(cookieName, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 604800 });
  return true;
}

export async function currentUser() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const result = await db().query<{ id: string; email: string; display_name: string | null; email_verified_at: Date | null }>(
    `SELECT u.id, u.email, u.display_name, u.email_verified_at FROM user_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()`, [digest(token)],
  );
  return result.rows[0] ?? null;
}

export async function logoutUser() {
  const token = (await cookies()).get(cookieName)?.value;
  if (token && /^[a-f0-9]{64}$/.test(token)) await db().query("DELETE FROM user_sessions WHERE token_hash = $1", [digest(token)]);
  (await cookies()).delete(cookieName);
}

export async function requestPasswordReset(emailInput: string) {
  const email = emailInput.trim().toLowerCase();
  if (!validEmail(email)) return null;
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const user = await client.query<{ id: string }>("SELECT id FROM users WHERE email = $1 FOR UPDATE", [email]);
    if (!user.rows[0]) { await client.query("COMMIT"); return null; }
    const recent = await client.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM password_resets WHERE user_id = $1 AND created_at > now() - interval '1 hour'",
      [user.rows[0].id],
    );
    if (Number(recent.rows[0].count) >= 3) { await client.query("COMMIT"); return null; }
    const token = randomBytes(32).toString("hex");
    await client.query("UPDATE password_resets SET used_at=now() WHERE user_id=$1 AND used_at IS NULL", [user.rows[0].id]);
    await client.query(
      "INSERT INTO password_resets(user_id, token_hash, expires_at) VALUES($1,$2,now() + interval '30 minutes')",
      [user.rows[0].id, digest(token)],
    );
    await client.query("COMMIT");
    return token;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function resetUserPassword(token: string, password: string) {
  if (!/^[a-f0-9]{64}$/.test(token) || password.length < minPasswordLength || password.length > 1024) return false;
  const passwordHash = await hashPassword(password);
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const reset = await client.query<{ user_id: string }>(
      "UPDATE password_resets SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now() RETURNING user_id",
      [digest(token)],
    );
    if (!reset.rows[0]) { await client.query("ROLLBACK"); return false; }
    const userId = reset.rows[0].user_id;
    await client.query("UPDATE users SET password_hash = $1 WHERE id = $2", [passwordHash, userId]);
    await client.query("DELETE FROM user_sessions WHERE user_id = $1", [userId]);
    await client.query("UPDATE password_resets SET used_at = now() WHERE user_id = $1 AND used_at IS NULL", [userId]);
    await client.query("COMMIT");
    return true;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function updateUserProfile(userId: string, displayNameInput: string) {
  const displayName = displayNameInput.trim();
  if (displayName.length < 2 || displayName.length > 80) return false;
  await db().query("UPDATE users SET display_name=$2 WHERE id=$1", [userId, displayName]);
  return true;
}

export async function issueVerificationToken(userId: string) {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const user = await client.query<{ email_verified_at: Date | null }>("SELECT email_verified_at FROM users WHERE id=$1 FOR UPDATE", [userId]);
    if (!user.rows[0] || user.rows[0].email_verified_at) { await client.query("COMMIT"); return null; }
    const recent = await client.query<{ count: string }>("SELECT count(*)::text AS count FROM email_verifications WHERE user_id=$1 AND created_at > now() - interval '1 hour'", [userId]);
    if (Number(recent.rows[0].count) >= 3) { await client.query("COMMIT"); return null; }
    const token = randomBytes(32).toString("hex");
    await client.query("UPDATE email_verifications SET used_at=now() WHERE user_id=$1 AND used_at IS NULL", [userId]);
    await client.query("INSERT INTO email_verifications(user_id,token_hash,expires_at) VALUES($1,$2,now() + interval '24 hours')", [userId, digest(token)]);
    await client.query("COMMIT");
    return token;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function changeUserPassword(userId: string, currentPassword: string, newPassword: string) {
  if (currentPassword.length > 1024 || newPassword.length < minPasswordLength || newPassword.length > 1024) return false;
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const user = await client.query<{ password_hash: string }>("SELECT password_hash FROM users WHERE id=$1 FOR UPDATE", [userId]);
    if (!user.rows[0] || !(await verifyPassword(currentPassword, user.rows[0].password_hash))) { await client.query("ROLLBACK"); return false; }
    const nextHash = await hashPassword(newPassword);
    await client.query("UPDATE users SET password_hash=$2 WHERE id=$1", [userId, nextHash]);
    await client.query("DELETE FROM user_sessions WHERE user_id=$1", [userId]);
    await client.query("COMMIT");
    return true;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
