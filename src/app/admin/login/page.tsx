import { loginAdmin } from "@/app/actions";
export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const error = (await searchParams).error;
  return <main id="main" className="auth-shell"><div className="auth-card"><p className="eyebrow">Panel admin</p><h1>Masuk ke panel</h1><p className="muted">Gunakan akun admin yang telah dibuat saat penyiapan sistem.</p>{error && <p className="form-error" role="alert">Email atau kata sandi salah, atau terlalu banyak percobaan. Coba lagi nanti.</p>}<form action={loginAdmin}><label htmlFor="email">Email admin</label><input id="email" name="email" type="email" autoComplete="username" required/><label htmlFor="password">Kata sandi</label><input id="password" name="password" type="password" autoComplete="current-password" required/><button className="button" type="submit">Masuk</button></form></div></main>;
}
