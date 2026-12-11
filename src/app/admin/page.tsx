import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { logoutAdmin } from "@/app/actions";
export default async function Admin() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  return <div className="admin-shell"><aside className="admin-side"><p className="admin-side-title">Panel admin</p><nav aria-label="Navigasi admin"><Link className="active" href="/admin" aria-current="page">Ringkasan</Link><Link href="/admin/catalog">Katalog dan harga</Link><Link href="/admin/orders">Pesanan topup</Link></nav><form action={logoutAdmin}><button className="text-button" type="submit">Keluar</button></form></aside><main id="main" className="admin-main"><p className="eyebrow">Panel admin</p><h1>Ringkasan</h1><p className="muted">Masuk sebagai {admin.email}</p><div className="notice"><strong>Topup Mobile Legends</strong><p>Atur SKU dan harga, lalu aktifkan nominal hanya saat toko siap menerima pesanan.</p><p><Link href="/admin/catalog">Kelola katalog</Link> · <Link href="/admin/orders">Lihat pesanan</Link></p></div></main></div>;
}
