import Link from "next/link";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { rupiah } from "@/lib/topup";
import { currentUser } from "@/lib/user-account";
import { changePassword, login, logout, register, requestReset, resendVerification, resetPassword, saveProfile, verifyEmail } from "./actions";
import { createWalletTopup } from "./wallet-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Akun dan MocCash | Mocca Topup" };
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
    const history = await db().query<{ id: string; amount_rp: string; entry_type: string; reason: string | null; created_at: Date }>(
      "SELECT id,amount_rp,entry_type,reason,created_at FROM wallet_ledger_entries WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30", [user.id],
    );
    const pending = await db().query<{ amount_rp: string; status: string; checkout_url: string | null; created_at: Date }>(
      `SELECT t.amount_rp,t.status,p.checkout_url,t.created_at FROM wallet_topups t JOIN payments p ON p.wallet_topup_id=t.id WHERE t.user_id=$1 ORDER BY t.created_at DESC LIMIT 10`, [user.id],
    );
    const orders = await db().query<{ order_number: string; total_rp: string; fulfillment_status: string; created_at: Date }>(
      "SELECT order_number,total_rp,fulfillment_status,created_at FROM orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20", [user.id],
    );
    return <main id="main" className="container account-page"><div className="account-heading"><div><p className="eyebrow">Akun</p><h1>MocCash</h1><p className="muted">{user.email}</p></div><form action={logout}><button className="text-button" type="submit">Keluar</button></form></div>
      {params.verified && <p className="account-message" role="status">Email berhasil diverifikasi.</p>}
      {params.profile && <p className="account-message" role="status">Profil disimpan.</p>}
      {params.verification && <p className="account-message" role="status">{params.verification === "unavailable" ? "Pengiriman email belum tersedia." : "Jika batas pengiriman belum tercapai, email verifikasi akan dikirim."}</p>}
      {params.error && <p className="form-error" role="alert">Periksa data profil atau kata sandi saat ini.</p>}
      <section className="account-panel"><p className="muted">Saldo tersedia</p><strong className="account-balance">{rupiah(Number(balance.rows[0]?.balance_rp ?? 0))}</strong><p>{user.email_verified_at ? "Email terverifikasi" : "Verifikasi email sebelum memakai MocCash."}</p>{user.email_verified_at ? <Link className="button" href="/account?mode=topup">Isi MocCash</Link> : <form action={resendVerification}><button className="button" type="submit">Kirim ulang email verifikasi</button></form>}</section>
      <section className="account-panel"><h2>Isi saldo terakhir</h2>{pending.rows.length ? <ul className="account-history">{pending.rows.map((item, index) => <li key={`${item.created_at.toISOString()}-${index}`}><span>{item.status === "pending" ? "Menunggu pembayaran" : item.status === "paid" ? "Sudah dibayar" : item.status === "expired" ? "Kedaluwarsa" : "Gagal"}<small>{item.created_at.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</small></span><span><strong>{rupiah(Number(item.amount_rp))}</strong>{item.status === "pending" && item.checkout_url && <small><a href={item.checkout_url}>Lanjut bayar</a></small>}</span></li>)}</ul> : <p className="muted">Belum ada isi saldo.</p>}</section>
      <section className="account-panel"><h2>Pesanan akun</h2>{orders.rows.length ? <ul className="account-history">{orders.rows.map(order => <li key={order.order_number}><span><Link href={`/order/${order.order_number}`}>{order.order_number}</Link><small>{order.fulfillment_status} · {order.created_at.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</small></span><strong>{rupiah(Number(order.total_rp))}</strong></li>)}</ul> : <p className="muted">Belum ada pesanan dari akun ini.</p>}</section>
      <section className="account-panel"><h2>Riwayat saldo</h2>{history.rows.length ? <ul className="account-history">{history.rows.map(item => <li key={item.id}><span>{item.entry_type === "topup" ? "Isi saldo" : item.entry_type === "purchase" ? "Pembelian" : item.entry_type === "refund" ? "Pengembalian" : "Penyesuaian"}<small>{item.created_at.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}{item.reason ? ` · ${item.reason}` : ""}</small></span><strong>{Number(item.amount_rp) > 0 ? "+" : ""}{rupiah(Number(item.amount_rp))}</strong></li>)}</ul> : <p className="muted">Belum ada transaksi MocCash.</p>}</section>
      <section className="account-panel"><h2>Profil</h2><form className="account-settings" action={saveProfile}><label htmlFor="display-name">Nama tampilan</label><input id="display-name" name="display_name" minLength={2} maxLength={80} defaultValue={user.display_name ?? ""} required/><button className="button" type="submit">Simpan profil</button></form><h3>Ganti kata sandi</h3><form className="account-settings" action={changePassword}><label htmlFor="current-password">Kata sandi saat ini</label><input id="current-password" name="current_password" type="password" autoComplete="current-password" required/><label htmlFor="next-password">Kata sandi baru</label><input id="next-password" name="new_password" type="password" minLength={8} maxLength={1024} autoComplete="new-password" required/><p className="muted">Minimal 8 karakter.</p><button className="button" type="submit">Ganti kata sandi</button></form></section></main>;
  }

  if (mode === "topup") {
    if (!user?.email_verified_at) redirect("/account?mode=login");
    const settings = await db().query<{ min_topup_rp: string; max_topup_rp: string }>("SELECT min_topup_rp,max_topup_rp FROM wallet_settings WHERE id=true");
    const limits = settings.rows[0];
    return <main id="main" className="auth-shell"><div className="auth-card"><p className="eyebrow">MocCash</p><h1>Isi saldo</h1><p className="muted">Pilih nominal antara {rupiah(Number(limits.min_topup_rp))} dan {rupiah(Number(limits.max_topup_rp))}. Pembayaran dibuka melalui Midtrans.</p>{params.error && <p className="form-error" role="alert">{params.error === "amount" ? "Nominal di luar batas yang berlaku." : "Pembayaran belum dapat dibuka. Coba lagi nanti."}</p>}<form action={createWalletTopup}><input type="hidden" name="request_key" value={randomUUID()}/><label htmlFor="wallet-amount">Nominal (rupiah)</label><input id="wallet-amount" name="amount" type="number" min={limits.min_topup_rp} max={limits.max_topup_rp} step="1" required/><button className="button" type="submit">Lanjut bayar</button></form><p><Link href="/account">Kembali ke MocCash</Link></p></div></main>;
  }

  if (mode === "verify") return <main id="main" className="auth-shell"><div className="auth-card"><p className="eyebrow">Akun</p><h1>Verifikasi email</h1><p className="muted">Konfirmasi alamat email untuk mengaktifkan MocCash.</p><form action={verify}><input type="hidden" name="token" value={params.token ?? ""}/><button className="button" type="submit">Verifikasi email</button></form></div></main>;

  if (mode === "reset") return <main id="main" className="auth-shell"><div className="auth-card"><p className="eyebrow">Akun</p><h1>Kata sandi baru</h1><form action={resetPassword}><input type="hidden" name="token" value={params.token ?? ""}/><label htmlFor="new-password">Kata sandi baru</label><input id="new-password" name="password" type="password" minLength={8} maxLength={1024} autoComplete="new-password" required/><p className="muted">Minimal 8 karakter.</p><button className="button" type="submit">Simpan kata sandi</button></form></div></main>;

  if (mode === "forgot") return <main id="main" className="auth-shell"><div className="auth-card"><p className="eyebrow">Akun</p><h1>Lupa kata sandi</h1>{params.sent && <p role="status">Jika alamat terdaftar, tautan reset akan dikirim.</p>}{params.error && <p className="form-error" role="alert">{params.error === "unavailable" ? "Pengiriman email belum tersedia." : "Tautan tidak berlaku. Minta tautan baru."}</p>}<form action={requestReset}><label htmlFor="forgot-email">Email</label><input id="forgot-email" name="email" type="email" maxLength={254} autoComplete="email" required/><button className="button" type="submit">Kirim tautan reset</button></form><p><Link href="/account?mode=login">Kembali ke login</Link></p></div></main>;

  if (mode === "register") return <main id="main" className="auth-shell"><div className="auth-card"><p className="eyebrow">MocCash</p><h1>Buat akun</h1><p className="muted">Periksa email setelah mendaftar untuk mengaktifkan MocCash.</p>{params.error && <p className="form-error" role="alert">{params.error === "unavailable" ? "Pendaftaran belum tersedia." : params.error === "email" ? "Email verifikasi belum terkirim. Masuk untuk meminta tautan baru." : params.error === "exists" ? "Email sudah terdaftar." : "Periksa email dan kata sandi."}</p>}<form action={register}><label htmlFor="register-email">Email</label><input id="register-email" name="email" type="email" maxLength={254} autoComplete="email" required/><label htmlFor="register-password">Kata sandi</label><input id="register-password" name="password" type="password" minLength={8} maxLength={1024} autoComplete="new-password" required/><p className="muted">Minimal 8 karakter.</p><button className="button" type="submit">Daftar</button></form><p>Sudah punya akun? <Link href="/account?mode=login">Masuk</Link></p></div></main>;

  return <main id="main" className="auth-shell"><div className="auth-card"><p className="eyebrow">MocCash</p><h1>Masuk</h1>{(params.registered || params.reset) && <p role="status">{params.registered ? "Akun dibuat. Periksa email untuk verifikasi." : "Kata sandi diperbarui."}</p>}{params.error && <p className="form-error" role="alert">Email atau kata sandi salah, atau terlalu banyak percobaan.</p>}<form action={login}><label htmlFor="login-email">Email</label><input id="login-email" name="email" type="email" maxLength={254} autoComplete="email" required/><label htmlFor="login-password">Kata sandi</label><input id="login-password" name="password" type="password" autoComplete="current-password" required/><button className="button" type="submit">Masuk</button></form><p><Link href="/account?mode=forgot">Lupa kata sandi?</Link></p><p>Belum punya akun? <Link href="/account?mode=register">Daftar</Link></p></div></main>;
}
