import Link from "next/link";
import { redirect } from "next/navigation";
import { supportWhatsApp, whatsAppLink } from "@/lib/support";
import SiteFooter from "@/app/site-footer";
import "./order.css";

export const metadata = { title: "Cek Pesanan | Mocca Topup" };

export default async function OrderLookup({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  async function lookup(form: FormData) {
    "use server";
    const number = String(form.get("number") || "").trim().toUpperCase();
    if (!/^MC-[A-F0-9]{16}$/.test(number)) redirect("/order?error=1");
    redirect(`/order/${number}`);
  }

  return <><main id="main" className="container lookup-page"><div className="lookup-grid">
    <section className="lookup-card" aria-labelledby="lookup-title">
      <div className="lookup-banner"><span className="lookup-kicker">Lacak pesanan</span><h1 id="lookup-title">Cek pesananmu</h1><p>Masukkan nomor pesanan untuk melihat status pembayaran dan topup. Tidak perlu masuk ke akun.</p></div>
      <div className="lookup-body"><form action={lookup} className="lookup-form">
        <label htmlFor="order-number">Nomor pesanan</label>
        <input id="order-number" name="number" required maxLength={19} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="MC-XXXXXXXXXXXXXXXX" aria-describedby="order-hint" />
        <p id="order-hint" className="lookup-hint">Nomor pesanan dimulai dengan MC-, diikuti 16 huruf atau angka.</p>
        {error && <p className="form-error" role="alert">Format nomor pesanan belum tepat. Periksa kembali nomor yang kamu masukkan.</p>}
        <button className="button" type="submit">Cek status pesanan <span aria-hidden="true">→</span></button>
      </form><div className="lookup-status"><h2>Arti status pesanan</h2><div className="lookup-status-grid">
        <div><strong>Menunggu pembayaran</strong><p>Pesanan dibuat. Selesaikan pembayaran lewat tautan pada halaman status.</p></div>
        <div><strong>Diproses</strong><p>Pembayaran diterima dan topup sedang diproses.</p></div>
        <div><strong>Berhasil</strong><p>Topup selesai untuk akun game yang tertera.</p></div>
        <div><strong>Perlu bantuan</strong><p>Pembayaran diterima, tetapi topup belum berhasil. Hubungi tim kami.</p></div>
      </div></div></div>
    </section>
    <aside className="lookup-aside" aria-label="Bantuan cek pesanan">
      <section className="lookup-info"><h2>Di mana nomor pesanan?</h2><p>Nomor pesanan tampil setelah checkout. Jika kamu masuk ke akun saat memesan, nomor itu juga ada di riwayat pesanan.</p><p>Simpan nomor pesanan agar mudah mengecek status kapan saja.</p></section>
      <section className="lookup-info lookup-account"><h2>Punya akun Mocca?</h2><p>Lihat semua pesanan yang terhubung ke akunmu.</p><Link href="/account">Buka akun <span aria-hidden="true">→</span></Link></section>
      <section className="lookup-info lookup-help"><h2>Butuh bantuan?</h2><p>Sertakan nomor pesanan saat menghubungi tim kami.</p><a href={whatsAppLink(supportWhatsApp, "Halo Mocca Topup, saya ingin bertanya tentang pesanan saya.")} target="_blank" rel="noopener noreferrer">Chat WhatsApp</a></section>
    </aside>
  </div></main><SiteFooter /></>;
}
