import Image from "next/image";
import Link from "next/link";

export default function SiteFooter() {
  return <footer className="site-footer">
    <div className="container footer-grid">
      <div className="footer-brand-block">
        <Link className="brand footer-brand" href="/"><Image src="/logo-transparan.png" width={52} height={52} alt="" /><span>Mocca Topup</span></Link>
        <p>Topup Mobile Legends dengan harga yang terlihat sebelum bayar. Simpan nomor pesanan dan kode akses untuk memantau statusnya.</p>
      </div>
      <nav aria-label="Navigasi footer"><h2>Jelajahi</h2><Link href="/">Beranda</Link><Link href="/#produk">Topup Game</Link><Link href="/joki">Joki MLBB</Link><Link href="/order">Cek Pesanan</Link></nav>
      <div className="footer-info"><h2>Informasi</h2><Link href="/account?mode=login">Masuk akun</Link><Link href="/account?mode=register">Daftar akun</Link><Link href="/#bantuan">Bantuan pesanan</Link></div>
      <div className="footer-payment"><h2>Pembayaran</h2><p>QRIS, E-Wallet, Virtual Account, dan MocCash.</p><p>Total biaya ditampilkan sebelum kamu melanjutkan pembayaran.</p></div>
    </div>
    <div className="container footer-bottom"><span>© {new Date().getFullYear()} Mocca Topup</span><span>Topup jelas dari awal.</span></div>
  </footer>;
}
