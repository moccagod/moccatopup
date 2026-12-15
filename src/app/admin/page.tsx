import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Admin() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  const [cases, joki, orders] = await Promise.all([
    db().query<{ count: string }>("SELECT count(*) FROM orders WHERE fulfillment_status IN ('needs_help','failed') OR (payment_status='paid' AND fulfillment_status IN ('waiting','queued','processing') AND updated_at < now() - interval '30 minutes')"),
    db().query<{ count: string }>("SELECT count(*) FROM joki_requests WHERE status IN ('new','contacted','quoted','in_progress')"),
    db().query<{ count: string }>("SELECT count(*) FROM orders"),
  ]);

  return (
    <main id="main" className="admin-page">
      <p className="eyebrow">Panel Admin</p>
      <h1>Ringkasan</h1>
      <p className="muted">Masuk sebagai {admin.email}. Pilih menu di samping untuk membuka modul kerja.</p>
      <div className="admin-kpi-grid">
        <Link className="admin-kpi" href="/admin/cases">
          <strong>{cases.rows[0].count}</strong>
          <span>Kasus topup</span>
          <small>Perlu ditinjau</small>
        </Link>
        <Link className="admin-kpi" href="/admin/joki">
          <strong>{joki.rows[0].count}</strong>
          <span>Joki berjalan</span>
          <small>Permintaan aktif</small>
        </Link>
        <Link className="admin-kpi" href="/admin/orders">
          <strong>{orders.rows[0].count}</strong>
          <span>Pesanan topup</span>
          <small>Semua status</small>
        </Link>
        <Link className="admin-kpi" href="/admin/wallet">
          <strong>MocCash</strong>
          <span>Saldo pengguna</span>
          <small>Batas, penyesuaian, refund</small>
        </Link>
      </div>
      <section className="admin-form-section">
        <h2>Akses cepat</h2>
        <div className="admin-quick-grid">
          <Link className="admin-quick" href="/admin/catalog">
            <strong>Game topup</strong>
            <span>Kelola katalog, harga, dan ketersediaan tiap game.</span>
          </Link>
          <Link className="admin-quick" href="/admin/promotions">
            <strong>Banner &amp; Promo</strong>
            <span>Konten teks di beranda dan pengumuman.</span>
          </Link>
          <Link className="admin-quick" href="/admin/joki">
            <strong>Pesanan Joki</strong>
            <span>Permintaan, pembayaran, dan pengerjaan.</span>
          </Link>
        </div>
      </section>
      <div className="notice">
        <strong>Kelola topup per game</strong>
        <p>Pilih game, atur SKU dan harga, lalu aktifkan nominal saat siap menerima pesanan.</p>
        <p>
          <Link href="/admin/catalog">Kelola katalog</Link> · <Link href="/admin/orders">Lihat pesanan</Link>
        </p>
      </div>
    </main>
  );
}
