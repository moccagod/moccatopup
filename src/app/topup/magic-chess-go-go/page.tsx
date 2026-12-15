import Image from "next/image";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { catalogVariants, sellPrice } from "@/lib/topup";
import CheckoutForm from "../mobile-legends/checkout-form";
import { currentUser } from "@/lib/user-account";
import SiteFooter from "@/app/site-footer";
import { onlineGateway, onlinePaymentLabel } from "@/lib/payment-gateway";

export const dynamic = "force-dynamic";
export const metadata = { title: "Magic Chess: Go Go | Mocca Topup" };

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const user = await currentUser();
  const checkoutOpen = process.env.TOPUP_CHECKOUT_ENABLED === "true";
  const variants = (await catalogVariants()).filter(v => v.slug === "magic-chess-go-go").map(v => ({
    id: v.id, name: v.name, price: sellPrice(v),
    kind: /pass|membership|mingguan|bulanan|weekly|monthly|card/i.test(v.name) ? "pass" as const : "diamond" as const
  }));
  return <><main id="main" className="container checkout-page">
    <nav className="tp-crumb" aria-label="Breadcrumb"><Link href="/">Beranda</Link><span className="sep" aria-hidden="true">/</span><Link href="/#produk">Topup</Link><span className="sep" aria-hidden="true">/</span><span aria-current="page">Magic Chess: Go Go</span></nav>
    <section className="tp-hero" aria-labelledby="tp-title">
      <div className="tp-hero-banner"><Image className="tp-hero-logo" src="/mcgg.webp" width={96} height={96} alt="Logo Magic Chess: Go Go" priority /><p className="tp-hero-tag">Moonton</p></div>
      <div className="tp-hero-info"><h1 id="tp-title">Magic Chess: Go Go</h1><ul className="tp-chips" aria-label="Informasi pembelian"><li className="tp-chip">Harga terlihat sebelum bayar</li><li className="tp-chip">Tanpa akun</li><li className="tp-chip">Status bisa dicek</li></ul><p className="muted">Pilih diamond, pass, atau membership. Masukkan User ID dan Zone ID sesuai profil game, lalu bayar.</p></div>
    </section>
    {variants.length === 0 ? <div className="notice" style={{ marginTop: "1.5rem" }}><strong>Topup belum dibuka.</strong><p className="muted">Nominal Magic Chess: Go Go belum tersedia. Periksa kembali nanti.</p></div> : <>{!checkoutOpen && <div className="notice" style={{ marginTop: "1.5rem" }}><strong>Pembayaran belum dibuka.</strong><p className="muted">Nominal dan harga dapat dilihat. Pemesanan belum tersedia.</p></div>}<CheckoutForm game="magic-chess-go-go" variants={variants} error={error ?? ""} balanceError={error === "balance"} canUseWallet={!!user?.email_verified_at} requestKey={randomUUID()} checkoutOpen={checkoutOpen} gateway={onlineGateway()} onlineLabel={onlinePaymentLabel()} /></>}
  </main><SiteFooter /></>;
}
