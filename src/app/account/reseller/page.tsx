import Image from "next/image";
import PageNavLink from "@/app/page-nav-link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/user-account";
import { rupiah } from "@/lib/topup";
import { requestWithdrawal, saveReferralCode } from "../reseller-actions";

export const dynamic = "force-dynamic";
type Search = { error?: string; submitted?: string; code_saved?: string };
export default async function ResellerPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await currentUser();
  if (!user) redirect("/account?mode=login");
  const reseller = (await db().query<{ code: string }>("SELECT code FROM resellers WHERE user_id=$1 AND active", [user.id])).rows[0];
  if (!reseller) redirect("/account");
  const balance = (await db().query<{ balance_rp: string }>("SELECT balance_rp FROM wallet_accounts WHERE user_id=$1", [user.id])).rows[0];
  const settings = (await db().query<{ min_withdrawal_rp: string }>("SELECT min_withdrawal_rp FROM wallet_settings WHERE id=true")).rows[0];
  const referrals = (await db().query<{ order_number: string; commission_rp: string; fulfillment_status: string; created_at: Date }>(`SELECT o.order_number,i.commission_rp,o.fulfillment_status,o.created_at FROM order_incentives i JOIN orders o ON o.id=i.order_id WHERE i.reseller_id=$1 ORDER BY o.created_at DESC LIMIT 30`, [user.id])).rows;
  const withdrawals = (await db().query<{ id: string; amount_rp: string; status: string; provider: string; account_number: string; created_at: Date }>("SELECT id,amount_rp,status,provider,account_number,created_at FROM reseller_withdrawals WHERE reseller_id=$1 ORDER BY created_at DESC LIMIT 30", [user.id])).rows;
  const params = await searchParams;
  return <main id="main" className="container account-page reseller-page"><div className="page-nav"><PageNavLink href="/account">Kembali ke akun</PageNavLink></div><header className="account-hero"><div className="account-identity"><span className="account-avatar"><Image src="/logo-transparan.png" width={96} height={96} alt="" /></span><div><p className="account-kicker">Akun reseller</p><h1>{user.display_name || user.email}</h1><p className="account-email">{user.email}</p></div></div></header>
    <section className="account-panel reseller-overview"><div><p className="account-wallet-label">Saldo MocCash tersedia</p><strong className="account-balance">{rupiah(Number(balance?.balance_rp ?? 0))}</strong><p className="muted">Komisi referral masuk setelah topup pembeli berhasil.</p></div><div><p className="account-wallet-label">Kode referral Anda</p><strong className="reseller-code">{reseller.code}</strong><p className="muted">Pembeli memasukkan kode ini saat checkout.</p></div></section>
    <section className="account-panel"><h2>Atur kode referral</h2><p className="muted">Gunakan kode singkat yang mudah dibagikan. Huruf kecil otomatis disimpan sebagai huruf besar.</p><form action={saveReferralCode} className="reseller-form"><label>Kode referral<input name="code" defaultValue={reseller.code} minLength={3} maxLength={32} pattern="[A-Za-z0-9_\-]{3,32}" required /></label><button className="button">Simpan kode</button></form>{params.error === "code" && <p className="form-error" role="alert">Kode tidak valid atau sudah dipakai.</p>}{params.code_saved && <p role="status">Kode referral diperbarui.</p>}</section>
    <section className="account-panel"><h2>Ajukan pencairan</h2><p className="muted">Minimal {rupiah(Number(settings.min_withdrawal_rp))}. Nominal yang diajukan langsung ditahan dari saldo tersedia. Admin memproses transfer secara manual.</p>{params.error && params.error !== "code" && <p className="form-error" role="alert">{params.error === "balance" ? "Saldo tidak cukup atau reseller tidak aktif." : "Periksa data pencairan."}</p>}{params.submitted && <p role="status">Pengajuan diterima. Saldo ditahan sampai admin memprosesnya.</p>}
      <form action={requestWithdrawal} className="reseller-form"><label>Nominal pencairan (rupiah)<input name="amount" type="number" min={settings.min_withdrawal_rp} step="1" required /></label><label>Jenis tujuan<select name="destination_type" required><option value="bank">Rekening bank</option><option value="ewallet">E-wallet</option></select></label><label>Nama bank atau e-wallet<input name="provider" minLength={2} maxLength={50} placeholder="Contoh: BCA atau DANA" required /></label><label>Nama pemilik akun<input name="account_name" minLength={3} maxLength={100} required /></label><label>Nomor rekening atau akun<input name="account_number" inputMode="numeric" pattern="[0-9]{6,24}" placeholder="Hanya angka" required /></label><div className="reseller-form-submit"><button className="button" type="submit">Ajukan pencairan</button></div></form></section>
    <section className="account-panel"><h2>Riwayat pencairan</h2>{withdrawals.length ? <ul className="account-history">{withdrawals.map(item => <li key={item.id}><span>{item.provider} · {item.account_number}<small>{item.status} · {item.created_at.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</small></span><strong>{rupiah(Number(item.amount_rp))}</strong></li>)}</ul> : <p className="muted">Belum ada pengajuan.</p>}</section>
    <section className="account-panel"><h2>Pesanan referral</h2>{referrals.length ? <ul className="account-history">{referrals.map(item => <li key={item.order_number}><span>{item.order_number}<small>{item.fulfillment_status} · {item.created_at.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</small></span><strong>{rupiah(Number(item.commission_rp))}</strong></li>)}</ul> : <p className="muted">Belum ada pesanan referral.</p>}</section>
  </main>;
}
