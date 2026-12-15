"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { logoutAdmin } from "@/app/actions";

type IconName = "dashboard" | "receipt" | "alert" | "gamepad" | "catalog" | "megaphone" | "wallet" | "store" | "logout" | "menu";

type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  exact?: boolean;
};

type NavSection = {
  label: string;
  items: NavItem[];
};

type AdminInfo = {
  email: string;
  role: string;
};

const navSections: NavSection[] = [
  {
    label: "Utama",
    items: [{ href: "/admin", label: "Ringkasan", icon: "dashboard", exact: true }],
  },
];

const segmentLabels: Record<string, string> = {
  orders: "Pesanan Topup",
  cases: "Kasus Topup",
  joki: "Joki",
  catalog: "Topup",
  services: "Layanan & harga",
  promotions: "Banner & Promo",
  wallet: "MocCash",
  codes: "Kode promo",
  resellers: "Reseller",
};

function NavIcon({ name }: { name: IconName }) {
  const paths: Record<IconName, ReactNode> = {
    dashboard: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    receipt: (
      <>
        <path d="M5 3h14v18l-3-2-4 2-4-2-3 2z" />
        <path d="M9 8h6M9 12h6M9 16h4" />
      </>
    ),
    alert: (
      <>
        <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
        <path d="M12 9v4M12 17h.01" />
      </>
    ),
    gamepad: (
      <>
        <rect x="2" y="7" width="20" height="11" rx="5" />
        <path d="M7 12h5M9.5 9.5v5M16.5 11.5h.01M19 14h.01" />
      </>
    ),
    catalog: (
      <>
        <path d="m12 3 9 5-9 5-9-5 9-5Z" />
        <path d="m3 8 9 5 9-5M3 16l9 5 9-5M12 13v8" />
      </>
    ),
    megaphone: (
      <>
        <path d="m3 11 18-5v12L3 14v-3Z" />
        <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
      </>
    ),
    wallet: (
      <>
        <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <path d="M16 12h5M16 12a2 2 0 1 0 0 4h5" />
      </>
    ),
    store: (
      <>
        <path d="M3 9 5 3h14l2 6" />
        <path d="M3 9h18v11H3z" />
        <path d="M9 20v-6h6v6" />
      </>
    ),
    logout: (
      <>
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <path d="m16 17 5-5-5-5M21 12H9" />
      </>
    ),
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  };

  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function breadcrumbs(pathname: string, games: { slug: string; name: string }[]) {
  if (pathname === "/admin") return [];
  const parts = pathname.split("/").filter(Boolean);
  const crumbs = [{ href: "/admin", label: "Panel Admin" }];
  if (parts[1]) crumbs.push({ href: `/admin/${parts[1]}`, label: segmentLabels[parts[1]] ?? parts[1] });
  if (parts[2]) crumbs.push({ href: pathname, label: games.find(game => game.slug === parts[2])?.name ?? segmentLabels[parts[2]] ?? "Detail" });
  return crumbs;
}

export default function AdminChrome({ admin, games, children }: { admin: AdminInfo | null; games: { slug: string; name: string }[]; children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  if (pathname === "/admin/login") return <>{children}</>;

  const crumbs = breadcrumbs(pathname, games);
  const roleLabel = admin?.role === "owner" ? "Owner" : "Admin";

  return (
    <div className={`admin-shell${open ? " admin-nav-open" : ""}`}>
      {open && <button className="admin-scrim" type="button" onClick={() => setOpen(false)} aria-label="Tutup menu admin" />}
      <aside className="admin-side" id="admin-sidebar">
        <Link className="admin-brand" href="/admin" onClick={() => setOpen(false)}>
          <Image src="/logo-transparan.png" width={42} height={42} alt="" />
          <span>
            <strong>Mocca Topup</strong>
            <small>Panel Admin</small>
          </span>
        </Link>
        <nav className="admin-nav" aria-label="Navigasi admin">
          {navSections.map((section) => (
            <div className="admin-nav-section" key={section.label}>
              <p className="admin-nav-label">{section.label}</p>
              {section.items.map((item) => {
                const active = isActive(pathname, item);
                return (
                  <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} onClick={() => setOpen(false)}>
                    <NavIcon name={item.icon} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
          <div className="admin-nav-section">
            <p className="admin-nav-label">Topup</p>
            <Link href="/admin/catalog" aria-current={pathname === "/admin/catalog" ? "page" : undefined} onClick={() => setOpen(false)}><NavIcon name="catalog" /><span>Semua game</span></Link>
            {games.map(game => <Link className="admin-nav-child" key={game.slug} href={`/admin/catalog/${game.slug}`} aria-current={pathname === `/admin/catalog/${game.slug}` ? "page" : undefined} onClick={() => setOpen(false)}><span>{game.name}</span></Link>)}
            <Link href="/admin/orders" aria-current={pathname.startsWith("/admin/orders") ? "page" : undefined} onClick={() => setOpen(false)}><NavIcon name="receipt" /><span>Pesanan topup</span></Link>
            <Link href="/admin/cases" aria-current={pathname === "/admin/cases" ? "page" : undefined} onClick={() => setOpen(false)}><NavIcon name="alert" /><span>Kasus topup</span></Link>
          </div>
          <div className="admin-nav-section">
            <p className="admin-nav-label">Joki</p>
            <Link href="/admin/joki" aria-current={pathname === "/admin/joki" || /^\/admin\/joki\/(?!services)/.test(pathname) ? "page" : undefined} onClick={() => setOpen(false)}><NavIcon name="gamepad" /><span>Pesanan joki</span></Link>
            <Link href="/admin/joki/services" aria-current={pathname === "/admin/joki/services" ? "page" : undefined} onClick={() => setOpen(false)}><NavIcon name="catalog" /><span>Layanan &amp; harga</span></Link>
          </div>
          <div className="admin-nav-section"><p className="admin-nav-label">Konten</p><Link href="/admin/promotions" aria-current={pathname === "/admin/promotions" ? "page" : undefined} onClick={() => setOpen(false)}><NavIcon name="megaphone" /><span>Banner &amp; Promo</span></Link></div>
          <div className="admin-nav-section"><p className="admin-nav-label">Keuangan</p><Link href="/admin/wallet" aria-current={pathname === "/admin/wallet" ? "page" : undefined} onClick={() => setOpen(false)}><NavIcon name="wallet" /><span>MocCash</span></Link><Link href="/admin/codes" aria-current={pathname === "/admin/codes" ? "page" : undefined} onClick={() => setOpen(false)}><NavIcon name="megaphone" /><span>Kode promo</span></Link><Link href="/admin/resellers" aria-current={pathname === "/admin/resellers" ? "page" : undefined} onClick={() => setOpen(false)}><NavIcon name="store" /><span>Reseller</span></Link></div>
        </nav>
        <div className="admin-side-footer">
          {admin && (
            <div className="admin-identity">
              <span>{admin.email}</span>
              <small>{roleLabel}</small>
            </div>
          )}
          <Link className="admin-store-link" href="/" target="_blank" rel="noreferrer">
            <NavIcon name="store" />
            <span>Lihat toko</span>
          </Link>
          <form action={logoutAdmin}>
            <button className="admin-logout" type="submit">
              <NavIcon name="logout" />
              <span>Keluar</span>
            </button>
          </form>
        </div>
      </aside>
      <div className="admin-content">
        <header className="admin-mobile-head">
          <button className="admin-menu-button" type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-controls="admin-sidebar">
            <NavIcon name="menu" />
            <span>Menu</span>
          </button>
          <Link href="/admin" className="admin-mobile-brand">
            Panel Admin
          </Link>
        </header>
        {crumbs.length > 0 && (
          <nav className="admin-breadcrumbs" aria-label="Breadcrumb">
            {crumbs.map((crumb, index) => (
              <span key={`${crumb.href}-${index}`}>
                {index > 0 && <span className="sep"> / </span>}
                {index === crumbs.length - 1 ? (
                  <span aria-current="page">{crumb.label}</span>
                ) : (
                  <Link href={crumb.href}>{crumb.label}</Link>
                )}
              </span>
            ))}
          </nav>
        )}
        {children}
      </div>
    </div>
  );
}
