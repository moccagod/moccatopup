import pg from "pg";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL wajib diatur");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("BEGIN");
  const removed = await client.query(
    `WITH deleted AS (
       DELETE FROM joki_credentials c USING joki_requests j
       WHERE c.request_id=j.id AND (
         j.status IN ('completed','cancelled') OR j.payment_status IN ('failed','expired')
         OR (j.payment_status='pending' AND c.created_at < now() - interval '2 days')
         OR c.created_at < now() - interval '30 days'
       ) RETURNING c.request_id
     ) INSERT INTO joki_events(request_id,source,event)
       SELECT request_id,'system','credentials_purged' FROM deleted RETURNING request_id`,
  );
  await client.query("COMMIT");
  console.log(`Purged credentials for ${removed.rowCount} joki requests`);
} catch (error) { await client.query("ROLLBACK"); throw error; }
finally { await client.end(); }
