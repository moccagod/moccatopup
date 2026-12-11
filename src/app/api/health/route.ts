import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { logEvent } from "@/lib/log";
export async function GET() {
  try { await db().query("SELECT 1"); return NextResponse.json({ status: "ok" }); }
  catch { logEvent("error", "health_db_unavailable", { route: "/api/health" }); return NextResponse.json({ status: "unavailable" }, { status: 503 }); }
}
