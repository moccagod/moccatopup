import { randomBytes, scrypt as callback } from "node:crypto";
import { promisify } from "node:util";
import pg from "pg";
const scrypt = promisify(callback);
const { DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!DATABASE_URL || !ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 16) throw new Error("Atur DATABASE_URL, ADMIN_EMAIL, dan ADMIN_PASSWORD minimal 16 karakter");
const salt = randomBytes(16).toString("hex");
const hash = `scrypt:${salt}:${((await scrypt(ADMIN_PASSWORD, salt, 64))).toString("hex")}`;
const client = new pg.Client({ connectionString: DATABASE_URL });
await client.connect();
try {
  await client.query("INSERT INTO admin_users(email,password_hash,role) VALUES ($1,$2,'owner') ON CONFLICT(email) DO NOTHING", [ADMIN_EMAIL.toLowerCase().trim(), hash]);
  console.info("Admin tersedia. Jika email sudah ada, password tidak diubah.");
} finally { await client.end(); }
