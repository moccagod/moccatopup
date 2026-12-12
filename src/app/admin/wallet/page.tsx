import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { rupiah } from "@/lib/topup";
import { adjustWallet, refundFailedWalletOrder, saveWalletLimits } from "../wallet-actions";

export const dynamic = "force-dynamic";

export default async function AdminWallet() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  const settings = (await db().query<{ min_topup_rp: string; max_topup_rp: string }>("SELECT min_topup_rp,max_topup_rp FROM wallet_settings WHERE id=true")).rows[0];
  const recent = (await db().query<{ id: string; email: string; amount_rp: string; reason: string | null; created_at: Date }>(
    "SELECT l.id,u.email,l.amount_rp,l.reason,l.created_at FROM wallet_ledger_entries l JOIN users u ON u.id=l.user_id WHERE l.entry_type='admin_adjustment' ORDER BY l.created_at DESC LIMIT 10",
  )).rows;

  return (
    <main id="main" className="admin-page">
      <p className="eyebrow">Keuangan</p>
      <h1>MocCash</h1>
      <p className="muted">Kelola batas isi saldo, penyesuaian saldo, dan pengembalian pesanan gagal.</p>
      <section className="admin-form-section">
        <h2>Batas isi saldo</h2>
        <p>
          Batas isi saldo: <strong>{rupiah(Number(settings.min_topup_rp))}</strong> sampai <strong>{rupiah(Number(settings.max_topup_rp))}</strong>.
        </p>
        {admin.role === "owner" ? (
          <form className="admin-wallet-form" action={saveWalletLimits}>
            <label>
              Minimum (rupiah)
              <input name="minimum" type="number" min="1" max="10000000" defaultValue={settings.min_topup_rp} required />
            </label>
            <label>
              Maksimum (rupiah)
              <input name="maximum" type="number" min="1" max="10000000" defaultValue={settings.max_topup_rp} required />
            </label>
            <button className="button" type="submit">
              Simpan batas
            </button>
          </form>
        ) : (
          <p className="muted">Hanya owner yang dapat mengubah batas.</p>
        )}
      </section>
      {admin.role === "owner" && (
        <>
          <section className="admin-form-section">
            <h2>Penyesuaian saldo</h2>
            <p className="muted">Nominal positif menambah saldo, nominal negatif mengurangi. Alasan wajib dicatat.</p>
            <form className="admin-wallet-form" action={adjustWallet}>
              <label>
                Email pengguna
                <input name="email" type="email" maxLength={254} required />
              </label>
              <label>
                Perubahan saldo (rupiah)
                <input name="amount" type="number" min="-10000000" max="10000000" step="1" required />
              </label>
              <label>
                Alasan
                <input name="reason" minLength={10} maxLength={500} required />
              </label>
              <button className="button" type="submit">
                Catat penyesuaian
              </button>
            </form>
          </section>
          <section className="admin-form-section">
            <h2>Pengembalian pesanan gagal</h2>
            <p className="muted">Hanya untuk pesanan MocCash berbayar yang dinyatakan gagal oleh provider. Periksa kasus sebelum mengembalikan saldo.</p>
            <form className="admin-wallet-form" action={refundFailedWalletOrder}>
              <label>
                Nomor pesanan
                <input name="order_number" placeholder="MC-..." required />
              </label>
              <label>
                Alasan
                <input name="reason" minLength={10} maxLength={500} required />
              </label>
              <button className="button" type="submit">
                Kembalikan saldo
              </button>
            </form>
          </section>
        </>
      )}
      <section className="admin-form-section">
        <h2>Penyesuaian terakhir</h2>
        {recent.length ? (
          <ul className="account-history">
            {recent.map((item) => (
              <li key={item.id}>
                <span>
                  {item.email}
                  <small>
                    {item.reason} · {item.created_at.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}
                  </small>
                </span>
                <strong>{rupiah(Number(item.amount_rp))}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Belum ada penyesuaian saldo.</p>
        )}
      </section>
    </main>
  );
}
