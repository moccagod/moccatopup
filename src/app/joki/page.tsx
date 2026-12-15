import Link from "next/link";
import Image from "next/image";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { newAccessKey } from "@/lib/topup";
import { currentUser } from "@/lib/user-account";
import { supportWhatsApp, whatsAppLink } from "@/lib/support";
import SiteFooter from "@/app/site-footer";
import JokiCheckoutForm from "./checkout-form";
import { onlineGateway, onlinePaymentLabel } from "@/lib/payment-gateway";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mocca Topup", description: "Pilih layanan joki per bintang Mobile Legends dan lihat total sebelum membayar." };

export default async function JokiPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const services = (await db().query<{ id: string; slug: string; name: string; price_per_star_rp: string; minimum_stars: number; active: boolean }>("SELECT id,slug,name,price_per_star_rp,minimum_stars,active FROM joki_services ORDER BY price_per_star_rp")).rows.map(row => ({ id: row.id, slug: row.slug, name: row.name, price: Number(row.price_per_star_rp), minimum: row.minimum_stars, active: row.active }));
  const account = await currentUser();
  const { error = "" } = await searchParams;
  return <><main id="main" className="container joki-page">
    <nav className="tp-crumb" aria-label="Breadcrumb"><Link href="/">Beranda</Link><span className="sep" aria-hidden="true">/</span><span aria-current="page">Joki Mobile Legends</span></nav>
    <section className="tp-hero" aria-labelledby="joki-title">
      <div className="tp-hero-banner"><Image className="tp-hero-logo" src="/logo-mlbb.png" width={96} height={96} alt="Logo Mobile Legends" priority /><p className="tp-hero-tag">Joki per bintang</p></div>
      <div className="tp-hero-info"><h1 id="joki-title">Joki Mobile Legends</h1><ul className="tp-chips" aria-label="Informasi layanan"><li className="tp-chip">Harga per bintang terlihat</li><li className="tp-chip">Pilih rank dan jumlah bintang</li><li className="tp-chip">Status bisa dicek</li></ul><p className="muted">Pilih rank, isi data akun game, lalu pilih cara bayar. Admin menghubungi kamu untuk mengatur pengerjaan setelah pembayaran terverifikasi.</p></div>
    </section>
    <JokiCheckoutForm services={services} bookingOpen={process.env.JOKI_BOOKING_ENABLED === "true"} canUseWallet={!!account?.email_verified_at} requestKey={randomUUID()} accessKey={newAccessKey()} error={error} gateway={onlineGateway()} onlineLabel={onlinePaymentLabel()} />
    <p className="joki-contact">Ada pertanyaan sebelum memesan? <a href={whatsAppLink(supportWhatsApp, "Halo Mocca Topup, saya ingin bertanya tentang joki Mobile Legends.")} target="_blank" rel="noopener noreferrer">Chat admin di WhatsApp</a>.</p>
  </main><SiteFooter /></>;
}
