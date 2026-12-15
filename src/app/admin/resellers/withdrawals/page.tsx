import PageNavLink from "@/app/page-nav-link";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { rupiah } from "@/lib/topup";
import { handleWithdrawal, saveWithdrawalMinimum } from "../actions";

export const dynamic = "force-dynamic";
export default async function WithdrawalsAdmin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const admin = await currentAdmin(); if (!admin) redirect("/admin/login");
  const { error } = await searchParams;
  const errorMessage = error === "invalid" ? "Periksa kembali pilihan keputusan, referensi transfer, dan catatan." : error === "unavailable" ? "Pengajuan sudah diproses atau tidak ditemukan. Periksa statusnya di daftar." : null;
  const settings = (await db().query<{ min_withdrawal_rp: string }>("SELECT min_withdrawal_rp FROM wallet_settings WHERE id=true")).rows[0];
  const withdrawals = (await db().query<{ id: string; email: string; amount_rp: string; destination_type: string; provider: string; account_name: string; account_number: string; status: string; created_at: Date }>(`SELECT w.id,u.email,w.amount_rp,w.destination_type,w.provider,w.account_name,w.account_number,w.status,w.created_at FROM reseller_withdrawals w JOIN users u ON u.id=w.reseller_id ORDER BY (w.status='pending') DESC,w.created_at DESC LIMIT 100`)).rows;
  return <main id="main" className="admin-page">
    <div className="page-nav"><PageNavLink href="/admin/resellers">Kembali ke reseller</PageNavLink></div>
    <p className="eyebrow">Keuangan</p>
    <h1>Pencairan reseller</h1>
    {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
    {admin.role === "owner" && <section className="admin-form-section">
      <h2>Minimum pencairan</h2>
      <form action={saveWithdrawalMinimum} className="admin-wallet-form">
        <label>Nominal (rupiah)<input name="amount" type="number" min="1" defaultValue={settings.min_withdrawal_rp} required /></label>
        <button className="button">Simpan batas</button>
      </form>
    </section>}
    <section className="admin-form-section">
      <h2>Pengajuan</h2>
      {withdrawals.length ? <div className="admin-promo-list">{withdrawals.map(item => <article key={item.id}>
        <h3>{item.email} · {rupiah(Number(item.amount_rp))}</h3>
        <p>{item.destination_type === "bank" ? "Bank" : "E-wallet"} {item.provider} · {item.account_name} · {item.account_number}</p>
        <p>Status: {item.status} · {item.created_at.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</p>
        {admin.role === "owner" && item.status === "pending" && <form action={handleWithdrawal} className="admin-wallet-form">
          <input type="hidden" name="id" value={item.id} />
          <label>Keputusan<select name="decision"><option value="paid">Sudah ditransfer</option><option value="rejected">Tolak dan kembalikan saldo</option></select></label>
          <label>Referensi transfer (opsional)<input name="reference" maxLength={120} /></label>
          <label>Catatan<input name="note" maxLength={500} /></label>
          <button className="button">Simpan keputusan</button>
        </form>}
      </article>)}</div> : <p>Belum ada pengajuan.</p>}
    </section>
  </main>;
}
