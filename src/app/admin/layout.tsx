import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import AdminChrome from "./admin-chrome";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin();
  const games = admin ? (await db().query<{ slug: string; name: string }>("SELECT slug,name FROM products WHERE category='Game' ORDER BY name")).rows : [];
  return <AdminChrome admin={admin ? { email: admin.email, role: admin.role } : null} games={games}>{children}</AdminChrome>;
}
