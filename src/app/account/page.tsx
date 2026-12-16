import Link from "next/link";
import PageNavLink from "@/app/page-nav-link";
import Image from "next/image";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { rupiah } from "@/lib/topup";
import { currentUser } from "@/lib/user-account";
import { onlineGateway, onlinePaymentLabel } from "@/lib/payment-gateway";
import { changePassword, logout, requestReset, resendVerification, resetPassword, saveProfile, verifyEmail } from "./actions";
import { createWalletTopup } from "./wallet-actions";
import AuthPage from "./auth-page";
import MocCashMark from "@/app/moccash-mark";
import PaymentVaIcon from "@/app/payment-va-icon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mocca Topup" };
type Params = { mode?: string; error?: string; token?: string; sent?: string; registered?: string; reset?: string };

async function verify(form: FormData) {
  "use server";
  const ok = await verifyEmail(String(form.get("token") ?? ""));
  redirect(ok ? "/account?verified=1" : "/account?mode=login&error=verify");
}

export default async function Account({ searchParams }: { searchParams: Promise<Params & { verified?: string; profile?: string; verification?: string }> }) {
  const params = await searchParams;
  const user = await currentUser();
  const mode = params.mode ?? (user ? "dashboard" : "login");
  if (mode === "dashboard" && !user) redirect("/account?mode=login");

  if (mode === "dashboard" && user) {
    const balance = await db().query<{ balance_rp: string }>("SELECT balance_rp FROM wallet_accounts WHERE user_id = $1", [user.id]);
    const reseller = await db().query("SELECT 1 FROM resellers WHERE user_id=$1 AND active", [user.id]);
    const history = await db().query<{ id: string; amount_rp: string; entry_type: string; reason: string | null; created_at: Date }>(
      "SELECT id,amount_rp,entry_type,reason,created_at FROM wallet_ledger_entries WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30", [user.id],
    );
    const pending = await db().query<{ amount_rp: string; status: string; checkout_url: string | null; created_at: Date }>(
      `SELECT t.amount_rp,t.status,p.checkout_url,t.created_at FROM wallet_topups t JOIN payments p ON p.wallet_topup_id=t.id WHERE t.user_id=$1 ORDER BY t.created_at DESC LIMIT 10`, [user.id],
    );
    const orders = await db().query<{ order_number: string; total_rp: string; fulfillment_status: string; created_at: Date }>(
      "SELECT order_number,total_rp,fulfillment_status,created_at FROM orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20", [user.id],
    );
    const displayName = user.display_name?.trim() || user.email.split("@")[0] || "User";
    return <main id="main" className="container account-page"><header className="account-hero"><div className="account-identity"><span className="account-avatar"><Image src="/logo-transparan.png" width={96} height={96} alt="Avatar Mocca" /></span><div><p className="account-kicker">Akun Mocca Topup</p><h1>{displayName}</h1><p className="account-email">{user.email}</p></div></div><form action={logout}><button className="account-logout" type="submit">Keluar <span aria-hidden="true">↗</span></button></form></header>
      {params.verified && <p className="account-message" role="status">Email berhasil diverifikasi.</p>}
      {params.profile && <p className="account-message" role="status">Profil disimpan.</p>}
      {params.verification && <p className="account-message" role="status">{params.verification === "unavailable" ? "Pengiriman email belum tersedia." : "Jika batas pengiriman belum tercapai, email verifikasi akan dikirim."}</p>}
      {params.error && <p className="form-error" role="alert">Periksa data profil atau kata sandi saat ini.</p>}
      <section className="account-wallet" aria-labelledby="account-wallet-title"><div className="account-wallet-top"><div><p className="account-wallet-label">Dompet kamu</p><h2 id="account-wallet-title">MocCash</h2></div><MocCashMark className="account-wallet-mark" /></div><p className="account-wallet-balance-label">Saldo tersedia</p><strong className="account-balance">{rupiah(Number(balance.rows[0]?.balance_rp ?? 0))}</strong><div className="account-wallet-bottom"><p>{user.email_verified_at ? "Email terverifikasi" : "Verifikasi email sebelum memakai MocCash."}</p>{user.email_verified_at ? <Link className="account-wallet-action" href="/account?mode=topup">Isi saldo <span aria-hidden="true">↗</span></Link> : <form action={resendVerification}><button className="account-wallet-action" type="submit">Kirim ulang verifikasi</button></form>}</div></section>
      {reseller.rowCount ? <section className="account-panel"><h2>Reseller</h2><p>Kelola kode referral, komisi, dan pencairan MocCash.</p><Link className="button" href="/account/reseller">Buka halaman reseller</Link></section> : null}<section className="account-panel"><h2>Isi saldo terakhir</h2>{pending.rows.length ? <ul className="account-history">{pending.rows.map((item, index) => <li key={`${item.created_at.toISOString()}-${index}`}><span>{item.status === "pending" ? "Menunggu pembayaran" : item.status === "paid" ? "Sudah dibayar" : item.status === "expired" ? "Kedaluwarsa" : "Gagal"}<small>{item.created_at.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</small></span><span><strong>{rupiah(Number(item.amount_rp))}</strong>{item.status === "pending" && item.checkout_url && <small><a href={item.checkout_url}>Lanjut bayar</a></small>}</span></li>)}</ul> : <p className="muted">Belum ada isi saldo.</p>}</section>
      <section className="account-panel"><h2>Pesanan akun</h2>{orders.rows.length ? <ul className="account-history">{orders.rows.map(order => <li key={order.order_number}><span><Link href={`/order/${order.order_number}`}>{order.order_number}</Link><small>{order.fulfillment_status} Â· {order.created_at.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</small></span><strong>{rupiah(Number(order.total_rp))}</strong></li>)}</ul> : <p className="muted">Belum ada pesanan dari akun ini.</p>}</section>
      <section className="account-panel"><h2>Riwayat saldo</h2>{history.rows.length ? <ul className="account-history">{history.rows.map(item => <li key={item.id}><span>{item.entry_type === "topup" ? "Isi saldo" : item.entry_type === "purchase" ? "Pembelian" : item.entry_type === "refund" ? "Pengembalian" : item.entry_type === "commission" ? "Komisi reseller" : item.entry_type === "withdrawal" ? "Pencairan" : item.entry_type === "withdrawal_refund" ? "Pengajuan ditolak" : "Penyesuaian"}<small>{item.created_at.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}{item.reason ? ` Â· ${item.reason}` : ""}</small></span><strong>{Number(item.amount_rp) > 0 ? "+" : ""}{rupiah(Number(item.amount_rp))}</strong></li>)}</ul> : <p className="muted">Belum ada transaksi MocCash.</p>}</section>
      <section className="account-panel"><h2>Profil</h2><form className="account-settings" action={saveProfile}><label htmlFor="display-name">Nama tampilan</label><input id="display-name" name="display_name" minLength={2} maxLength={80} defaultValue={user.display_name ?? ""} required/><button className="button" type="submit">Simpan profil</button></form><h3>Ganti kata sandi</h3><form className="account-settings" action={changePassword}><label htmlFor="current-password">Kata sandi saat ini</label><input id="current-password" name="current_password" type="password" autoComplete="current-password" required/><label htmlFor="next-password">Kata sandi baru</label><input id="next-password" name="new_password" type="password" minLength={8} maxLength={1024} autoComplete="new-password" required/><p className="muted">Minimal 8 karakter.</p><button className="button" type="submit">Ganti kata sandi</button></form></section></main>;
  }

  if (mode === "topup") {
    if (!user?.email_verified_at) redirect("/account?mode=login");
    const settings = await db().query<{ min_topup_rp: string; max_topup_rp: string }>("SELECT min_topup_rp,max_topup_rp FROM wallet_settings WHERE id=true");
    const limits = settings.rows[0];
    return <main id="main" className="auth-shell"><div className="auth-card"><p className="eyebrow">MocCash</p><h1>Isi saldo</h1><p className="muted">Pilih nominal antara {rupiah(Number(limits.min_topup_rp))} dan {rupiah(Number(limits.max_topup_rp))}. {onlineGateway() === "doku" ? "Bayar dengan QRIS atau Virtual Account DOKU. Virtual Account dikenakan biaya Rp4.500 di luar saldo yang masuk." : "Pembayaran dibuka melalui halaman pembayaran."}</p>{params.error && <p className="form-error" role="alert">{params.error === "amount" ? "Nominal di luar batas yang berlaku." : params.error === "closed" ? "Pembayaran QRIS belum tersedia. Coba lagi nanti." : "Pembayaran belum dapat dibuka. Coba lagi nanti."}</p>}<form action={createWalletTopup}><input type="hidden" name="request_key" value={randomUUID()}/><label htmlFor="wallet-amount">Nominal (rupiah)</label><input id="wallet-amount" name="amount" type="number" min={limits.min_topup_rp} max={limits.max_topup_rp} step="1" required/>{onlineGateway() === "doku" && <fieldset><legend>Metode pembayaran</legend><label><input type="radio" name="payment_method" value="doku" defaultChecked /> QRIS</label>{onlinePaymentLabel().includes("Virtual Account") && <label><input type="radio" name="payment_method" value="doku_va" /> <PaymentVaIcon /> Virtual Account (Multiple Banks) · BRI, BNI, Permata · BCA dan Mandiri menunggu aktivasi DOKU · biaya Rp4.500</label>}</fieldset>}<button className="button" type="submit">Lanjut bayar</button></form><div className="page-nav page-nav-after"><PageNavLink href="/account">Kembali ke MocCash</PageNavLink></div></div></main>;
  }

  if (mode === "verify") return <main id="main" className="auth-shell"><div className="auth-card"><p className="eyebrow">Akun</p><h1>Verifikasi email</h1><p className="muted">Konfirmasi alamat email untuk mengaktifkan MocCash.</p><form action={verify}><input type="hidden" name="token" value={params.token ?? ""}/><button className="button" type="submit">Verifikasi email</button></form></div></main>;

  if (mode === "reset") return <main id="main" className="auth-shell"><div className="auth-card"><p className="eyebrow">Akun</p><h1>Kata sandi baru</h1><form action={resetPassword}><input type="hidden" name="token" value={params.token ?? ""}/><label htmlFor="new-password">Kata sandi baru</label><input id="new-password" name="password" type="password" minLength={8} maxLength={1024} autoComplete="new-password" required/><p className="muted">Minimal 8 karakter.</p><button className="button" type="submit">Simpan kata sandi</button></form></div></main>;

  if (mode === "forgot") return <main id="main" className="auth-shell"><div className="auth-card"><p className="eyebrow">Akun</p><h1>Lupa kata sandi</h1>{params.sent && <p role="status">Jika alamat terdaftar, tautan reset akan dikirim.</p>}{params.error && <p className="form-error" role="alert">{params.error === "unavailable" ? "Pengiriman email belum tersedia." : "Tautan tidak berlaku. Minta tautan baru."}</p>}<form action={requestReset}><label htmlFor="forgot-email">Email</label><input id="forgot-email" name="email" type="email" maxLength={254} autoComplete="email" required/><button className="button" type="submit">Kirim tautan reset</button></form><div className="page-nav page-nav-after"><PageNavLink href="/account?mode=login">Kembali ke login</PageNavLink></div></div></main>;

  if (mode === "register") return <AuthPage mode="register" error={params.error}/>;

  return <AuthPage mode="login" error={params.error} registered={params.registered} reset={params.reset}/>;
}
