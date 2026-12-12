import type { ReactNode } from "react";
import SiteFooter from "@/app/site-footer";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return <>{children}<SiteFooter /></>;
}
