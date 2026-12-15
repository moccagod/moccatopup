import Link from "next/link";
import PageNavLink from "@/app/page-nav-link";
import Image from "next/image";
import "./auth.css";
import type { ReactNode } from "react";
import PasswordField from "./password-field";
import { login, register } from "./actions";

type Props = { mode: "login" | "register"; error?: string; registered?: string; reset?: string };

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return <div className="auth-field"><label htmlFor={id}>{label} <span aria-hidden="true">*</span></label>{children}</div>;
}

export default function AuthPage({ mode, error, registered, reset }: Props) {
  const signup = mode === "register";
  return <main id="main" className="account-auth">
    <aside className="account-auth-art" aria-hidden="true"><div className="auth-art-brand"><Image src="/logo-transparan.png" width={52} height={52} alt=""/> Mocca Topup</div><div className="auth-art-center"><div className="auth-speech">{signup ? "Bikin akun, top up jadi gampang!" : "Yuk masuk, top up makin gampang!"}</div><div className="auth-mascot"><Image src="/logo-transparan.png" width={240} height={240} alt=""/></div></div><div className="auth-benefits"><strong>Keuntungan punya akun Mocca Topup</strong><p>Riwayat pesanan dan saldo MocCash tersimpan di satu tempat.</p><p>Cek status transaksi lebih cepat saat kamu kembali.</p></div></aside>
    <div className="account-auth-main"><section className="account-auth-card"><div className="auth-card-body"><div className="auth-intro"><span className="auth-wave" aria-hidden="true">👋</span><div><h1>{signup ? "Daftar dulu, yuk!" : "Masuk dulu, yuk!"}</h1><p>{signup ? "Isi data kamu untuk membuat akun Mocca Topup." : "Masuk dengan email atau nomor HP dan kata sandi kamu."}</p></div></div>
    {(registered || reset) && <p className="auth-feedback" role="status">{registered ? "Akun dibuat. Periksa email untuk verifikasi." : "Kata sandi diperbarui."}</p>}
    {error && <p className="form-error" role="alert">{error === "unavailable" ? "Pendaftaran belum tersedia." : error === "email" ? "Email verifikasi belum terkirim. Masuk untuk meminta tautan baru." : error === "exists" ? "Email atau nomor HP sudah terdaftar." : error === "match" ? "Ulangi kata sandi belum cocok." : signup ? "Periksa nama, email, nomor HP, dan kata sandi." : "Email, nomor HP, atau kata sandi salah, atau terlalu banyak percobaan."}</p>}
    <form action={signup ? register : login} className={`account-auth-form${signup ? " account-auth-form-register" : ""}`}>
      {signup && <Field id="register-name" label="Nama"><input id="register-name" name="name" type="text" minLength={2} maxLength={80} autoComplete="name" placeholder="Nama lengkap kamu" required/></Field>}
      <Field id="auth-email" label={signup ? "Email" : "Email atau Nomor HP"}><input id="auth-email" name="email" type={signup ? "email" : "text"} maxLength={254} autoComplete={signup ? "email" : "username"} placeholder={signup ? "Email kamu" : "Email atau 0812xxxxxx"} required/></Field>
      {signup && <Field id="register-phone" label="Nomor HP / WhatsApp"><input id="register-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} pattern="(\+62|62|0)8[0-9\s()-]{8,16}" placeholder="08xxxxxxxxxx" required/></Field>}
      <Field id="auth-password" label="Kata sandi"><PasswordField id="auth-password" name="password" autoComplete={signup ? "new-password" : "current-password"} placeholder="Kata sandi kamu"/></Field>
      {signup && <Field id="confirm-password" label="Ulangi kata sandi"><PasswordField id="confirm-password" name="confirm_password" autoComplete="new-password" placeholder="Ulangi kata sandi"/></Field>}
      {signup && <p className="auth-hint">Minimal 8 karakter. Kami akan mengirim tautan verifikasi ke email kamu.</p>}
      {!signup && <Link className="auth-forgot" href="/account?mode=forgot">Lupa kata sandi?</Link>}
      <button className="auth-submit" type="submit">{signup ? "Daftar" : "Masuk"}</button>
    </form><div className="auth-back"><PageNavLink href="/">Kembali ke toko</PageNavLink></div></div><div className="auth-card-foot">{signup ? <>Sudah punya akun? <Link href="/account?mode=login">Masuk</Link></> : <>Belum punya akun? <Link href="/account?mode=register">Daftar gratis</Link></>}</div></section><p className="auth-legal">© 2026 Mocca Topup · Data akun kamu tersimpan dengan aman.</p></div>
  </main>;
}
