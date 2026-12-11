import Image from "next/image";
import Link from "next/link";
import { activeVariants, rupiah, sellPrice } from "@/lib/topup";

export const dynamic = "force-dynamic";

export default async function Home() {
  const variants = (await activeVariants()).filter((variant) => variant.slug === "mobile-legends");
  const startingPrice = variants.length ? Math.min(...variants.map(sellPrice)) : null;

  return <>
    <main id="main">
      <section className="hero container" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">Mocca Topup / Mobile Legends</p>
          <h1 id="hero-title">Topup game.<br /><span>Tanpa tebak harga.</span></h1>
          <p>Pilih nominal, isi User ID dan Zone ID, lalu periksa total sebelum membayar. Status pesanan bisa kamu cek kapan saja.</p>
          <a className="button" href="#produk">Lihat produk <span aria-hidden="true">↗</span></a>
        </div>
        <div className="hero-mark">
          <span className="comic-corner comic-corner-top" aria-hidden="true">TOPUP!</span>
          <Image src="/logo-transparan.png" width={300} height={300} alt="" priority />
          <span className="comic-corner comic-corner-bottom" aria-hidden="true">MOC<span>CA</span></span>
        </div>
      </section>
      <section id="produk" className="container section" aria-labelledby="produk-title">
        <div className="section-head">
          <div>
            <p className="eyebrow">Pilih game</p>
            <h2 id="produk-title">Mobile Legends</h2>
          </div>
          <span className="status">{variants.length ? `${variants.length} nominal aktif` : "Belum menerima pesanan"}</span>
        </div>
        <article className="product-card">
          <Image className="product-logo" src="/logo-mlbb.png" width={64} height={64} alt="" aria-hidden="true" />
          <div>
            <p className="product-kind">Topup game</p>
            <h3>Mobile Legends</h3>
            <p>{startingPrice !== null ? `Mulai ${rupiah(startingPrice)}` : "Nominal akan tampil saat katalog dibuka."}</p>
          </div>
          {variants.length
            ? <Link className="button" href="/topup/mobile-legends">Pilih nominal <span aria-hidden="true">↗</span></Link>
            : <span className="status">Segera hadir</span>}
        </article>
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
      <section id="bantuan" className="container section help">
        <div>
          <p className="eyebrow">Sudah bayar?</p>
          <h2>Pesananmu ada di sini.</h2>
          <p>Masukkan nomor pesanan dan kode akses dari halaman checkout untuk melihat status terbaru.</p>
        </div>
        <Link className="button" href="/order">Cek status pesanan <span aria-hidden="true">↗</span></Link>
      </section>
    </main>
    <footer className="container footer">© {new Date().getFullYear()} Mocca Topup</footer>
  </>;
}
