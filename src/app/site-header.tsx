import Image from "next/image";
import Link from "next/link";

export default function SiteHeader() {
  return <header className="site-header">
    <div className="container header-inner">
      <Link className="brand" href="/" aria-label="Mocca Topup, beranda">
        <Image src="/logo-transparan.png" width={46} height={46} alt="" priority />
        <span>Mocca Topup</span>
      </Link>
      <nav aria-label="Navigasi utama">
        <Link href="/#produk">Topup</Link>
        <Link href="/order">Cek pesanan</Link>
      </nav>
    </div>
  </header>;
}
