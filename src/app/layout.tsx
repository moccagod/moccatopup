import type { Metadata } from "next";
import "./globals.css";
import "./topup.css";
import SiteHeaderGate from "./site-header-gate";
import DevelopmentNotice from "./development-notice";
import { currentUser } from "@/lib/user-account";
export const metadata: Metadata = {
  title: "Mocca Topup",
  description: "Topup game Mocca",
  icons: { icon: "/logo-transparan.png", shortcut: "/logo-transparan.png", apple: "/logo-transparan.png" },
};
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await currentUser();
  return <html lang="id"><body><a className="skip-link" href="#main">Lewati navigasi</a><SiteHeaderGate loggedIn={Boolean(user)} /><DevelopmentNotice />{children}</body></html>;
}
