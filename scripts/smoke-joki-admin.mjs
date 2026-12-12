import { registerHooks } from "node:module";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "pg";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers") return { url: "data:text/javascript,export async function cookies(){return {get(){return {value:process.env.SMOKE_ADMIN_TOKEN}}}}", shortCircuit: true };
    if (specifier === "next/cache") return { url: "data:text/javascript,export function revalidatePath(){}", shortCircuit: true };
    if (specifier.startsWith("@/")) return { url: pathToFileURL(resolve("src", specifier.slice(2) + ".ts")).href, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

process.env.JOKI_CREDENTIALS_KEY = randomBytes(32).toString("hex");
const { encryptJokiCredentials } = await import("../src/lib/joki-credentials.ts");
const { revealJokiCredentials, updateJokiRequest } = await import("../src/app/admin/joki/actions.ts");
const { db } = await import("../src/lib/db.ts");
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const service = (await client.query("SELECT id FROM joki_services WHERE slug='master'")).rows[0];
const token = randomBytes(32).toString("hex");
process.env.SMOKE_ADMIN_TOKEN = token;
let adminId;
let requestId;

async function expectRejected(form, message) {
  try { await updateJokiRequest(form); } catch (error) {
    if (error instanceof Error && error.message === message) return;
    throw error;
  }
  throw new Error(`Expected rejection: ${message}`);
}

try {
  adminId = (await client.query("INSERT INTO admin_users(email,password_hash,role) VALUES($1,'test','owner') RETURNING id", [`${randomUUID()}@example.test`])).rows[0].id;
  await client.query("INSERT INTO admin_sessions(admin_id,token_hash,expires_at) VALUES($1,$2,now() + interval '1 hour')", [adminId, createHash("sha256").update(token).digest("hex")]);
  requestId = (await client.query("INSERT INTO joki_requests(contact_name,contact_phone,details,service_id,stars,amount_rp,payment_method,payment_status,request_number,access_token_hash,request_key) VALUES('Uji Joki','6281234567890','Uji penanganan',$1,5,10000,'midtrans','pending',$2,$3,$4) RETURNING id", [service.id, `JK-${randomBytes(8).toString("hex").toUpperCase()}`, "0".repeat(64), randomUUID()])).rows[0].id;
  const encrypted = encryptJokiCredentials(requestId, { loginIdentifier: "account@example.test", password: "game-secret-test" });
  await client.query("INSERT INTO joki_credentials(request_id,nonce,ciphertext,auth_tag) VALUES($1,$2,$3,$4)", [requestId, encrypted.nonce, encrypted.ciphertext, encrypted.authTag]);
  const revealForm = new FormData(); revealForm.set("id", requestId);
  const pending = await revealJokiCredentials({ loginIdentifier: "", password: "", error: "" }, revealForm);
  if (pending.password || !pending.error) throw new Error("Unpaid credentials exposed");
  const actionForm = new FormData(); actionForm.set("id", requestId); actionForm.set("status", "in_progress"); actionForm.set("note", "Sedang diuji oleh admin");
  await expectRejected(actionForm, "Pembayaran belum sah");
  await client.query("UPDATE joki_requests SET payment_status='paid' WHERE id=$1", [requestId]);
  const revealed = await revealJokiCredentials({ loginIdentifier: "", password: "", error: "" }, revealForm);
  if (revealed.loginIdentifier !== "account@example.test" || revealed.password !== "game-secret-test") throw new Error("Paid credentials unavailable");
  actionForm.set("status", "cancelled");
  await expectRejected(actionForm, "Pesanan berbayar memerlukan pengembalian dana lebih dulu");
  actionForm.set("status", "completed");
  await updateJokiRequest(actionForm);
  const state = (await client.query("SELECT status,(SELECT count(*) FROM joki_credentials WHERE request_id=$1) AS credentials,(SELECT count(*) FROM admin_audit_log WHERE admin_id=$2 AND action='joki_credentials_viewed') AS views,(SELECT count(*) FROM joki_events WHERE request_id=$1 AND event='status_updated') AS events FROM joki_requests WHERE id=$1", [requestId, adminId])).rows[0];
  if (state.status !== "completed" || Number(state.credentials) !== 0 || Number(state.views) !== 1 || Number(state.events) !== 1) throw new Error("Admin handling incorrect");
  console.log("Joki admin smoke test passed: unpaid credentials blocked, paid access audited, completion deletes credentials");
} finally {
  if (requestId) {
    await client.query("DELETE FROM joki_events WHERE request_id=$1", [requestId]);
    await client.query("DELETE FROM joki_credentials WHERE request_id=$1", [requestId]);
    await client.query("DELETE FROM joki_payments WHERE request_id=$1", [requestId]);
    await client.query("DELETE FROM joki_requests WHERE id=$1", [requestId]);
  }
  if (adminId) {
    await client.query("DELETE FROM admin_audit_log WHERE admin_id=$1", [adminId]);
    await client.query("DELETE FROM admin_sessions WHERE admin_id=$1", [adminId]);
    await client.query("DELETE FROM admin_users WHERE id=$1", [adminId]);
  }
  await client.end();
  await db().end();
}
