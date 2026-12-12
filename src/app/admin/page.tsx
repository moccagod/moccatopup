import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { rupiah } from "@/lib/topup";
import { logoutAdmin } from "@/app/actions";
import { adjustWallet, refundFailedWalletOrder, saveWalletLimits } from "./wallet-actions";

export const dynamic = "force-dynamic";

export default async function Admin() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  const settings = (await db().query<{ min_topup_rp: string; max_topup_rp: string }>("SELECT min_topup_rp,max_topup_rp FROM wallet_settings WHERE id=true")).rows[0];
  const recent = (await db().query<{ id: string; email: string; amount_rp: string; reason: string | null; created_at: Date }>(
    "SELECT l.id,u.email,l.amount_rp,l.reason,l.created_at FROM wallet_ledger_entries l JOIN users u ON u.id=l.user_id WHERE l.entry_type='admin_adjustment' ORDER BY l.created_at DESC LIMIT 10",
  )).rows;
  const cases = (await db().query<{ count: string }>("SELECT count(*) FROM orders WHERE fulfillment_status IN ('needs_help','failed') OR (payment_status='paid' AND fulfillment_status IN ('waiting','queued','processing') AND updated_at < now() - interval '30 minutes')")).rows[0];
  const joki = (await db().query<{ count: string }>("SELECT count(*) FROM joki_requests WHERE status IN ('new','contacted','quoted','in_progress')")).rows[0];

  return <div className="admin-shell"><aside className="admin-side"><p className="admin-side-title">Panel admin</p><nav aria-label="Navigasi admin"><Link className="active" href="/admin" aria-current="page">Ringkasan</Link><Link href="/admin/catalog">Katalog dan harga</Link><Link href="/admin/orders">Pesanan topup</Link><Link href="/admin/orders?cases=1">Kasus topup</Link><Link href="/admin/joki">Pesanan joki</Link><Link href="/admin/promotions">Banner dan promo</Link></nav><form action={logoutAdmin}><button className="text-button" type="submit">Keluar</button></form></aside><main id="main" className="admin-main"><p className="eyebrow">Panel admin</p><h1>Ringkasan</h1><p className="muted">Masuk sebagai {admin.email}</p><div className="admin-overview"><Link href="/admin/orders?cases=1"><strong>{cases.count}</strong><span>Kasus topup</span></Link><Link href="/admin/joki"><strong>{joki.count}</strong><span>Joki berjalan</span></Link></div><div className="notice"><strong>Topup Mobile Legends</strong><p>Atur SKU dan harga, lalu aktifkan nominal hanya saat toko siap menerima pesanan.</p><p><Link href="/admin/catalog">Kelola katalog</Link> · <Link href="/admin/orders">Lihat pesanan</Link></p></div>
    <section className="account-panel"><h2>MocCash</h2><p>Batas isi saldo: {rupiah(Number(settings.min_topup_rp))} sampai {rupiah(Number(settings.max_topup_rp))}.</p>{admin.role === "owner" && <><form className="admin-wallet-form" action={saveWalletLimits}><label>Minimum (rupiah)<input name="minimum" type="number" min="1" max="10000000" defaultValue={settings.min_topup_rp} required /></label><label>Maksimum (rupiah)<input name="maximum" type="number" min="1" max="10000000" defaultValue={settings.max_topup_rp} required /></label><button className="button" type="submit">Simpan batas</button></form><h3>Penyesuaian saldo</h3><p className="muted">Nominal positif menambah saldo, nominal negatif mengurangi. Alasan wajib dicatat.</p><form className="admin-wallet-form" action={adjustWallet}><label>Email pengguna<input name="email" type="email" maxLength={254} required /></label><label>Perubahan saldo (rupiah)<input name="amount" type="number" min="-10000000" max="10000000" step="1" required /></label><label>Alasan<input name="reason" minLength={10} maxLength={500} required /></label><button className="button" type="submit">Catat penyesuaian</button></form></>}</section>
    {admin.role === "owner" && <section className="account-panel"><h2>Pengembalian pesanan gagal</h2><p className="muted">Hanya untuk pesanan MocCash berbayar yang dinyatakan gagal oleh provider. Periksa kasus sebelum mengembalikan saldo.</p><form className="admin-wallet-form" action={refundFailedWalletOrder}><label>Nomor pesanan<input name="order_number" placeholder="MC-..." required /></label><label>Alasan<input name="reason" minLength={10} maxLength={500} required /></label><button className="button" type="submit">Kembalikan saldo</button></form></section>}
    <section className="account-panel"><h2>Penyesuaian terakhir</h2>{recent.length ? <ul className="account-history">{recent.map(item => <li key={item.id}><span>{item.email}<small>{item.reason} · {item.created_at.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</small></span><strong>{rupiah(Number(item.amount_rp))}</strong></li>)}</ul> : <p className="muted">Belum ada penyesuaian saldo.</p>}</section>
  </main></div>;
}
