import Image from "next/image";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { catalogVariants, sellPrice } from "@/lib/topup";
import CheckoutForm from "../mobile-legends/checkout-form";
import { currentUser } from "@/lib/user-account";
import SiteFooter from "@/app/site-footer";
import { onlineGateway, onlinePaymentLabel } from "@/lib/payment-gateway";

export const dynamic = "force-dynamic";
export const metadata = { title: "Valorant Point | Mocca Topup" };

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const user = await currentUser();
  const checkoutOpen = process.env.TOPUP_CHECKOUT_ENABLED === "true";
  const variants = (await catalogVariants()).filter(v => v.slug === "valorant-point").map(v => ({
    id: v.id, name: v.name, price: sellPrice(v), kind: "diamond" as const
  }));
  return <><main id="main" className="container checkout-page">
    <nav className="tp-crumb" aria-label="Breadcrumb"><Link href="/">Beranda</Link><span className="sep" aria-hidden="true">/</span><Link href="/#produk">Topup</Link><span className="sep" aria-hidden="true">/</span><span aria-current="page">Valorant Point</span></nav>
    <section className="tp-hero" aria-labelledby="tp-title">
      <div className="tp-hero-banner"><Image className="tp-hero-logo" src="/valorant-logo.jpg" width={96} height={96} alt="Logo Valorant" priority /><p className="tp-hero-tag">Riot Games</p></div>
      <div className="tp-hero-info"><h1 id="tp-title">Valorant Point</h1><ul className="tp-chips" aria-label="Informasi pembelian"><li className="tp-chip">Harga terlihat sebelum bayar</li><li className="tp-chip">Riot ID dan tagline</li><li className="tp-chip">Status bisa dicek</li></ul><p className="muted">Pilih nominal VP, masukkan Riot ID dan tagline (#), lalu bayar.</p></div>
    </section>
    {variants.length === 0 ? <div className="notice" style={{ marginTop: "1.5rem" }}><strong>Topup belum dibuka.</strong><p className="muted">Nominal Valorant Point belum tersedia. Periksa kembali nanti.</p></div> : <>{!checkoutOpen && <div className="notice" style={{ marginTop: "1.5rem" }}><strong>Pembayaran belum dibuka.</strong><p className="muted">Nominal dan harga dapat dilihat. Pemesanan belum tersedia.</p></div>}<CheckoutForm game="valorant-point" variants={variants} error={error ?? ""} balanceError={error === "balance"} canUseWallet={!!user?.email_verified_at} requestKey={randomUUID()} checkoutOpen={checkoutOpen} gateway={onlineGateway()} onlineLabel={onlinePaymentLabel()} /></>}
  </main><SiteFooter /></>;
}
