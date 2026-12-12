import { currentAdmin } from "@/lib/admin";
import AdminChrome from "./admin-chrome";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin();
  return <AdminChrome admin={admin ? { email: admin.email, role: admin.role } : null}>{children}</AdminChrome>;
}
