"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supportWhatsApp, whatsAppLink } from "@/lib/support";

function NavIcon({ name }: { name: "home" | "game" | "receipt" | "joki" | "user" }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/></>,
    game: <><rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 12h5M9.5 9.5v5M16.5 11.5h.01M19 14h.01"/></>,
    receipt: <><path d="M5 3h14v18l-3-2-4 2-4-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h4"/></>,
    joki: <><path d="M4 20h16M7 20l2-8 3 3 3-3 2 8M8 8l4-5 4 5"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
  };
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export default function SiteHeader({ loggedIn = false }: { loggedIn?: boolean }) {
  const pathname = usePathname();
  return <>
    <header className="site-header">
      <div className="container header-inner">
        <Link className="brand" href="/" aria-label="Mocca Topup, beranda">
          <Image src="/logo-transparan.png" width={48} height={48} alt="" priority />
          <span>Mocca Topup</span>
        </Link>
        <nav className="desktop-nav" aria-label="Navigasi utama">
          <Link className={pathname === "/" ? "active" : undefined} aria-current={pathname === "/" ? "page" : undefined} href="/">Beranda</Link>
          <Link className={pathname.startsWith("/topup") ? "active" : undefined} aria-current={pathname.startsWith("/topup") ? "page" : undefined} href="/#produk">Topup Game</Link>
          <Link className={pathname.startsWith("/joki") ? "active" : undefined} aria-current={pathname.startsWith("/joki") ? "page" : undefined} href="/joki">Joki MLBB</Link>
          <Link className={pathname.startsWith("/order") ? "active" : undefined} aria-current={pathname.startsWith("/order") ? "page" : undefined} href="/order">Cek Pesanan</Link>
        </nav>
        {loggedIn ? (
          <Link className="account-icon" href="/account" aria-label="Buka akun saya" title="Akun saya">
            <NavIcon name="user"/>
          </Link>
        ) : (
          <Link className="login-button" href="/account?mode=login">Masuk <span aria-hidden="true">↗</span></Link>
        )}
      </div>
    </header>
    <a className="floating-whatsapp" href={whatsAppLink(supportWhatsApp, "Halo Mocca Topup, saya ingin bertanya.")} target="_blank" rel="noopener noreferrer" aria-label="Chat CS Mocca Topup di WhatsApp" title="Chat CS di WhatsApp">
      <Image src="/WA-ChatBadge.png" width={96} height={96} alt="" />
    </a>
    <nav className="mobile-nav" aria-label="Navigasi bawah">
      <Link aria-current={pathname === "/" ? "page" : undefined} href="/"><NavIcon name="home"/><span>Beranda</span></Link>
      <Link aria-current={pathname.startsWith("/topup") ? "page" : undefined} href="/#produk"><NavIcon name="game"/><span>Topup</span></Link>
      <Link aria-current={pathname.startsWith("/joki") ? "page" : undefined} href="/joki"><NavIcon name="joki"/><span>Joki</span></Link>
      <Link aria-current={pathname.startsWith("/order") ? "page" : undefined} href="/order"><NavIcon name="receipt"/><span>Cek</span></Link>
      <Link aria-current={pathname.startsWith("/account") ? "page" : undefined} href="/account"><NavIcon name="user"/><span>{loggedIn ? "Akun" : "Masuk"}</span></Link>
    </nav>
  </>;
}
