import type { Metadata } from "next";
import "./globals.css";
import "./topup.css";
import SiteHeader from "./site-header";
export const metadata: Metadata = { title: "Mocca Topup", description: "Topup game Mocca" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body><a className="skip-link" href="#main">Lewati navigasi</a><SiteHeader />{children}</body></html>;
}
