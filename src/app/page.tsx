import Image from "next/image";
import Link from "next/link";
import { activeVariants, rupiah, sellPrice } from "@/lib/topup";
import { db } from "@/lib/db";
import SiteFooter from "./site-footer";

export const dynamic = "force-dynamic";

export default async function Home() {
  const variants = (await activeVariants()).filter((variant) => variant.slug === "mobile-legends");
  const startingPrice = variants.length ? Math.min(...variants.map(sellPrice)) : null;
  const banner = (await db().query<{ headline: string; body: string; active: boolean }>("SELECT headline,body,active FROM site_banner WHERE id=true")).rows[0];
  const promotions = (await db().query<{ id: string; title: string; description: string }>("SELECT id,title,description FROM promotions WHERE active=true AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now()) ORDER BY updated_at DESC LIMIT 3")).rows;

  return <>
    <main id="main">
      <section className="home-hero container" aria-labelledby="hero-title">
        <Image className="home-banner" src="/banner.png" width={1280} height={720} alt="Mocca Topup. Topup dan joki game kesayangan kalian di sini." priority sizes="(max-width: 760px) 100vw, 650px" />
        <div className="hero-panel">
          <p className="hero-kicker">Mobile Legends</p>
          <h1 id="hero-title">{banner?.active ? banner.headline : <>Mocca <span>Topup</span></>}</h1>
          <p>{banner?.active ? banner.body : "Topup Mobile Legends dengan harga yang terlihat sebelum bayar."}</p>
          <ul className="hero-points">
            <li><span aria-hidden="true">01</span><div><strong>Harga terlihat di awal</strong><small>Nominal dan total tampil sebelum bayar.</small></div></li>
            <li><span aria-hidden="true">02</span><div><strong>Pembayaran tercatat</strong><small>Detail pesanan tersedia untuk dicek.</small></div></li>
          </ul>
          <div className="hero-actions"><a className="button" href="#produk"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 12h5M9.5 9.5v5M16.5 11.5h.01M19 14h.01"/></svg>Lihat Topup</a><Link href="/joki">Lihat joki</Link></div>
        </div>
      </section>
      {promotions.length > 0 && <section className="container home-promotions" aria-label="Pengumuman toko">{promotions.map(promo => <article key={promo.id}><strong>{promo.title}</strong><p>{promo.description}</p></article>)}</section>}
      <section id="produk" className="container section" aria-labelledby="produk-title">
        <div className="section-head">
          <div>
            <p className="eyebrow">Katalog topup</p>
            <h2 id="produk-title">Pilih game atau layanan</h2>
            <p className="catalog-intro">Pilih item dan nominal yang ingin kamu beli.</p>
          </div>
          <span className="status">{variants.length ? `${variants.length} nominal aktif` : "Belum menerima pesanan"}</span>
        </div>
        {variants.length ? <Link className="game-card" href="/topup/mobile-legends" aria-label={`Topup Mobile Legends, mulai ${startingPrice !== null ? rupiah(startingPrice) : "lihat nominal"}`}>
          <span className="game-card-art"><Image src="/banner.png" width={320} height={320} alt="" /></span>
          <span className="game-card-info"><strong>Mobile Legends</strong><span>Moonton</span><span>{startingPrice !== null ? `mulai ${rupiah(startingPrice)}` : "Lihat nominal"}</span></span>
        </Link> : <article className="game-card game-card-inactive">
          <span className="game-card-art"><Image src="/banner.png" width={320} height={320} alt="" /></span>
          <span className="game-card-info"><strong>Mobile Legends</strong><span>Moonton</span><span>Belum menerima pesanan</span></span>
        </article>}
      </section>
      <section className="container section comic-steps" aria-labelledby="steps-title">
        <div className="section-head">
          <div>
            <p className="eyebrow">Cara beli</p>
            <h2 id="steps-title">Tiga langkah, jelas dari awal.</h2>
          </div>
        </div>
        <ol>
          <li><span>01</span><strong>Pilih nominal</strong><p>Lihat harga sebelum membuat pesanan.</p></li>
          <li><span>02</span><strong>Isi ID game</strong><p>Masukkan User ID dan Zone ID sesuai akun.</p></li>
          <li><span>03</span><strong>Bayar dan pantau</strong><p>Selesaikan pembayaran, lalu cek status dengan kode akses.</p></li>
        </ol>
      </section>
      <section id="bantuan" className="container section help home-cta">
        <div>
          <p className="eyebrow">Sudah bayar?</p>
          <h2>Pesananmu ada di sini.</h2>
          <p>Masukkan nomor pesanan dan kode akses dari halaman checkout untuk melihat status terbaru.</p>
        </div>
        <Link className="button" href="/order">Cek status pesanan <span aria-hidden="true">↗</span></Link>
      </section>
    </main>
    <SiteFooter />
  </>;
}
