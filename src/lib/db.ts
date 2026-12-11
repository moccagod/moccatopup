import { Pool } from "pg";

const globalPool = globalThis as typeof globalThis & { moccaPool?: Pool };

export function db(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL belum diatur");
  if (!globalPool.moccaPool) globalPool.moccaPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
  return globalPool.moccaPool;
}
