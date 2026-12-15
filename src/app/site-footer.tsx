import Image from "next/image";
import Link from "next/link";
import PaymentQrIcon from "./payment-qr-icon";
import MocCashMark from "./moccash-mark";
import { supportWhatsApp, whatsAppLink } from "@/lib/support";

export default function SiteFooter() {
  return <footer className="site-footer">
    <div className="container footer-grid">
      <div className="footer-brand-block">
        <Link className="brand footer-brand" href="/"><Image src="/logo-transparan.png" width={52} height={52} alt="" /><span>Mocca Topup</span></Link>
        <p>Topup & Joki game kesayangan kalian di Mocca Topup!</p>
      </div>
      <nav aria-label="Navigasi footer"><h2>Jelajahi</h2><div className="footer-nav-links"><Link href="/">Beranda</Link><Link href="/#produk">Topup Game</Link><Link href="/joki">Joki MLBB</Link><Link href="/order">Cek Pesanan</Link></div></nav>
      <div className="footer-info"><h2>Bantuan &amp; Sosial Media</h2><div className="footer-nav-links"><a href={whatsAppLink(supportWhatsApp, "Halo Mocca Topup, saya butuh bantuan.")} target="_blank" rel="noopener noreferrer">WhatsApp CS ↗</a><a href="https://www.instagram.com/moccatopup/" target="_blank" rel="noopener noreferrer">Instagram @moccatopup ↗</a></div></div>
      <div className="footer-payment"><h2>Pembayaran</h2><div className="footer-payment-methods"><span className="footer-payment-method"><PaymentQrIcon /> QRIS</span><span className="footer-payment-method"><MocCashMark /> MocCash</span></div></div>
    </div>
    <div className="container footer-bottom"><span>© {new Date().getFullYear()} Mocca Topup</span></div>
  </footer>;
}
