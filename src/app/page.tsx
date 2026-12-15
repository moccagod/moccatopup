import Link from "next/link";
import { catalogVariants, rupiah, sellPrice } from "@/lib/topup";
import { db } from "@/lib/db";
import SiteFooter from "./site-footer";
import { supportWhatsApp, whatsAppLink } from "@/lib/support";
import CatalogSection from "./catalog-section";
import HeroCarousel from "./hero-carousel";

export const dynamic = "force-dynamic";

export default async function Home() {
  const allVariants = await catalogVariants();
  const variants = allVariants.filter(v => v.slug === "mobile-legends");
  const ffVariants = allVariants.filter(v => v.slug === "free-fire");
  const mcggVariants = allVariants.filter(v => v.slug === "magic-chess-go-go");
  const valorantVariants = allVariants.filter(v => v.slug === "valorant-point");
  const startingPrice = variants.length ? Math.min(...variants.map(sellPrice)) : null;
  const ffStartingPrice = ffVariants.length ? Math.min(...ffVariants.map(sellPrice)) : null;
  const mcggStartingPrice = mcggVariants.length ? Math.min(...mcggVariants.map(sellPrice)) : null;
  const valorantStartingPrice = valorantVariants.length ? Math.min(...valorantVariants.map(sellPrice)) : null;
  const promotions = (await db().query<{ id: string; title: string; description: string }>("SELECT id,title,description FROM promotions WHERE active=true AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now()) ORDER BY updated_at DESC LIMIT 3")).rows;

  return <>
    <main id="main">
      <section className="home-hero container" aria-labelledby="hero-title">
        <HeroCarousel />
        <div className="hero-panel">
          <p className="hero-kicker"><span aria-hidden="true">●</span> Online 24/7 Setiap Hari</p>
          <h1 id="hero-title">Mocca <span>Topup</span></h1>
          <p>Topup &amp; Joki game kesayangan kalian di sini.</p>
          <ul className="hero-points">
            <li><span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m13 2-9 12h7l-1 8 10-12h-7l1-8" /></svg></span><div><strong>Proses Otomatis 1–3 Detik</strong><small>Masuk otomatis detik itu juga 24 jam.</small></div></li>
            <li><span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3h14v18l-3-2-4 2-4-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h4"/></svg></span><div><strong>Pembayaran tercatat</strong><small>Invoice dan status pesanan bisa diperiksa kapan saja.</small></div></li>
            <li><span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8.5 9.5c.8 2.5 2 3.7 4.5 4.5l1.4-1.2 2.1 1.1c-.6 1.5-1.7 2.1-3.3 1.8-3.6-.6-5.9-2.9-6.5-6.5-.3-1.6.3-2.7 1.8-3.3l1.1 2.1-1.2 1.4Z"/></svg></span><div><strong>Bantuan pelanggan</strong><small><a href={whatsAppLink(supportWhatsApp, "Halo Mocca Topup, saya ingin bertanya tentang layanan Mobile Legends.")} target="_blank" rel="noopener noreferrer">Hubungi tim kami lewat WhatsApp.</a></small></div></li>
          </ul>
          <div className="hero-actions"><a className="button" href="#produk"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 12h5M9.5 9.5v5M16.5 11.5h.01M19 14h.01"/></svg>Lihat Topup</a><Link className="button hero-joki-button" href="/joki">Lihat Joki</Link></div>
          <Link className="hero-help-link" href="/order">Sudah pesan? Cek status pesanan <span aria-hidden="true">→</span></Link>
        </div>
      </section>
      {promotions.length > 0 && <section className="container home-promotions" aria-label="Pengumuman toko">{promotions.map(promo => <article key={promo.id}><strong>{promo.title}</strong><p>{promo.description}</p></article>)}</section>}
      <CatalogSection items={[
        { name: "Mobile Legends", publisher: "Moonton", image: "/logo-mlbb.png", href: "/topup/mobile-legends", price: startingPrice !== null ? rupiah(startingPrice) : "", available: variants.length > 0, category: "topup" },
        { name: "Free Fire", publisher: "Garena", image: "/free fire.jpg", href: "/topup/free-fire", price: ffStartingPrice !== null ? rupiah(ffStartingPrice) : "", available: ffVariants.length > 0, category: "topup" },
        { name: "Magic Chess: Go Go", publisher: "Moonton", image: "/mcgg.webp", href: "/topup/magic-chess-go-go", price: mcggStartingPrice !== null ? rupiah(mcggStartingPrice) : "", available: mcggVariants.length > 0, category: "topup" },
        { name: "Valorant Point", publisher: "Riot Games", image: "/valorant-logo.jpg", href: "/topup/valorant-point", price: valorantStartingPrice !== null ? rupiah(valorantStartingPrice) : "", available: valorantVariants.length > 0, category: "topup" },
        { name: "Joki Mobile Legends", publisher: "Layanan joki", image: "/logo-mlbb.png", href: "/joki", price: "", available: true, category: "joki" },
      ]} />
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
          <li><span>03</span><strong>Bayar dan pantau</strong><p>Selesaikan pembayaran, lalu cek status dengan nomor pesanan.</p></li>
        </ol>
      </section>
      <section className="container section home-joki" aria-labelledby="home-joki-title">
        <div className="home-joki-intro">
          <p className="eyebrow">Layanan joki</p>
          <h2 id="home-joki-title">Push rank Mobile Legends, pilih targetmu.</h2>
          <p>Pilih layanan, tentukan jumlah bintang, dan lihat total biaya sebelum membayar. Tim Mocca menghubungi kamu setelah pembayaran terverifikasi untuk mengatur pengerjaan.</p>
          <Link className="button" href="/joki">Lihat layanan joki <span aria-hidden="true">→</span></Link>
        </div>
        <ol className="home-joki-steps">
          <li><span>01</span><strong>Pilih target</strong><p>Tentukan rank, jumlah bintang, dan layanan yang sesuai.</p></li>
          <li><span>02</span><strong>Isi data akun</strong><p>Lengkapi informasi yang diperlukan untuk permintaan joki.</p></li>
          <li><span>03</span><strong>Periksa dan bayar</strong><p>Lihat rincian biaya, lalu selesaikan pembayaran.</p></li>
          <li><span>04</span><strong>Pantau pesanan</strong><p>Simpan nomor pesanan untuk memeriksa status pengerjaan.</p></li>
        </ol>
      </section>
      <section className="container section home-faq" aria-labelledby="home-faq-title">
        <div className="home-faq-intro">
          <p className="eyebrow">Bantuan</p>
          <h2 id="home-faq-title">Pertanyaan umum</h2>
          <p>Jawaban singkat sebelum kamu memesan.</p>
          <div className="home-faq-help">
            <strong>Masih perlu bantuan?</strong>
            <p>Ceritakan kendalamu ke tim Mocca lewat WhatsApp.</p>
            <a className="button" href={whatsAppLink(supportWhatsApp, "Halo Mocca Topup, saya ingin bertanya tentang pesanan.")} target="_blank" rel="noopener noreferrer">Chat tim Mocca <span aria-hidden="true">↗</span></a>
          </div>
        </div>
        <div className="home-faq-list">
          <details><summary>Bagaimana cara topup di Mocca Topup?</summary><p>Pilih game dan nominal, masukkan ID game dengan benar, lalu selesaikan pembayaran. Nomor pesanan dapat dipakai untuk memantau status di halaman <Link href="/order">Cek Pesanan</Link>.</p></details>
          <details><summary>Berapa lama topup masuk ke akun?</summary><p>Pesanan topup diproses otomatis setelah pembayaran terverifikasi. Jika status belum berubah, periksa kembali nomor pesananmu di halaman Cek Pesanan.</p></details>
          <details><summary>Metode pembayaran apa yang tersedia?</summary><p>Metode yang tersedia ditampilkan saat checkout. Periksa pilihan dan total pembayaran di sana sebelum menyelesaikan pesanan.</p></details>
          <details><summary>Bagaimana jika saya salah memasukkan ID game?</summary><p>Segera hubungi tim Mocca lewat WhatsApp dan sertakan nomor pesanan. Kami akan memeriksa status pesanan dan membantu sesuai kondisi transaksi.</p></details>
          <details><summary>Bagaimana proses joki Mobile Legends?</summary><p>Pilih layanan dan target bintang di <Link href="/joki">halaman joki</Link>, isi data yang diminta, lalu bayar. Admin akan menghubungi kamu setelah pembayaran terverifikasi untuk mengatur pengerjaan.</p></details>
          <details><summary>Bagaimana cara mengajukan kendala atau pengembalian dana?</summary><p>Hubungi tim Mocca dengan nomor pesanan dan jelaskan kendalanya. Tim kami akan meninjau transaksi dan memberi tahu langkah berikutnya.</p></details>
        </div>
      </section>
      <section id="bantuan" className="container section help home-cta">
        <div>
          <p className="eyebrow">Sudah bayar?</p>
          <h2>Pesananmu ada di sini.</h2>
          <p>Masukkan nomor pesanan dari halaman checkout untuk melihat status terbaru.</p>
        </div>
        <Link className="button" href="/order">Cek status pesanan <span aria-hidden="true">↗</span></Link>
      </section>
    </main>
    <SiteFooter />
  </>;
}
