import Link from "next/link";
import { notFound } from "next/navigation";
import SiteFooter from "@/app/site-footer";
import "../order.css";
import { authorizedOrder, rupiah } from "@/lib/topup";
import { supportWhatsApp, whatsAppLink } from "@/lib/support";
import { StatusRefresh } from "./status-refresh";

export const dynamic = "force-dynamic";
export const metadata = { title: "Status Pesanan | Mocca Topup", robots: { index: false, follow: false } };

export default async function OrderStatus({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const order = await authorizedOrder(number.toUpperCase());
  if (!order) notFound();

  const pending = order.payment_status === "pending";
  const failedPayment = order.payment_status === "failed";
  const expired = order.payment_status === "expired";
  const needsHelp = order.payment_status === "paid" && ["failed", "needs_help"].includes(order.fulfillment_status);
  const success = order.fulfillment_status === "success";
  const title = pending ? "Menunggu pembayaran" : failedPayment ? "Pembayaran gagal" : expired ? "Pembayaran kedaluwarsa" : needsHelp ? "Perlu bantuan" : success ? "Topup berhasil" : "Topup sedang diproses";
  const description = pending ? "Selesaikan pembayaran melalui tautan di bawah, lalu kembali untuk melihat status terbaru." : failedPayment ? "Pembayaran belum berhasil. Buat pesanan baru jika masih ingin topup." : expired ? "Batas waktu pembayaran telah lewat. Buat pesanan baru untuk melanjutkan." : needsHelp ? "Pembayaran diterima, tetapi topup belum berhasil. Hubungi tim kami dengan nomor pesanan ini." : success ? "Produk sudah diproses untuk akun game yang tertera." : "Pembayaran diterima. Status akan berubah setelah topup selesai diproses.";
  const updated = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(order.updated_at);
  const helpLink = whatsAppLink(supportWhatsApp, `Halo Mocca Topup, saya butuh bantuan untuk pesanan ${order.order_number}.`);

  return <><main id="main" className="container lookup-page order-status-page"><div className="lookup-grid">
    <section className="lookup-card" aria-labelledby="order-title">
      <div className="lookup-banner"><span className="lookup-kicker">Status pesanan</span><h1 id="order-title">{title}</h1><p>{description}</p></div>
      <div className="lookup-body">
        <div className="order-status-heading"><div><span className="order-status-label">Nomor pesanan</span><strong>{order.order_number}</strong></div><span className={`order-status-badge${success ? " is-success" : needsHelp || failedPayment ? " is-problem" : ""}`}>{title}</span></div>
        <p className="order-updated">Terakhir diperbarui {updated} WIB</p>
        <section className="order-summary" aria-labelledby="order-summary-title"><h2 id="order-summary-title">Rincian pesanan</h2><dl>
          <div><dt>Produk</dt><dd>{order.product_name} · {order.variant_name}</dd></div>
          <div><dt>Tujuan topup</dt><dd>{order.game_user_id}{order.game_zone_id ? order.game_zone_id.startsWith("#") ? order.game_zone_id : ` (${order.game_zone_id})` : ""}</dd></div>
          <div className="order-total"><dt>Total pembayaran</dt><dd>{rupiah(Number(order.total_rp))}</dd></div>
        </dl></section>
        {pending && order.checkout_url && <a className="button order-primary-action" href={order.checkout_url} rel="noreferrer" referrerPolicy="no-referrer">Lanjutkan pembayaran <span aria-hidden="true">→</span></a>}
        {pending && !order.checkout_url && <p className="form-error" role="alert">Tautan pembayaran belum tersedia. Simpan nomor pesanan dan hubungi bantuan.</p>}
        {(order.fulfillment_status === "queued" || order.fulfillment_status === "processing") && <StatusRefresh />}
        <p className="field-help">Simpan nomor pesanan ini untuk mengecek statusnya lagi kapan saja.</p>
      </div>
    </section>
    <aside className="lookup-aside" aria-label="Langkah berikutnya">
      <section className="lookup-info"><h2>Langkah berikutnya</h2><p>{pending ? "Selesaikan pembayaran melalui tombol di samping. Setelah membayar, buka kembali halaman ini untuk memantau topup." : failedPayment || expired ? "Kamu dapat membuat pesanan baru dan memilih metode pembayaran yang tersedia." : needsHelp ? "Kirim nomor pesanan ini saat menghubungi tim kami agar pesanan lebih mudah ditelusuri." : success ? "Topup sudah selesai. Periksa akun game yang tertera pada rincian pesanan." : "Tunggu proses topup selesai. Kamu dapat membuka kembali halaman ini untuk melihat status terbaru."}</p>{(failedPayment || expired) && <Link href="/topup/mobile-legends">Buat pesanan baru <span aria-hidden="true">→</span></Link>}</section>
      <section className="lookup-info lookup-account"><h2>Cek pesanan lain</h2><p>Cari status pesanan lain menggunakan nomor pesanannya.</p><Link href="/order">Cek pesanan lain <span aria-hidden="true">→</span></Link></section>
      <section className="lookup-info lookup-help"><h2>Butuh bantuan?</h2><p>Sertakan nomor {order.order_number} saat menghubungi tim kami.</p><a href={helpLink} target="_blank" rel="noopener noreferrer">Chat WhatsApp</a></section>
    </aside>
  </div></main><SiteFooter /></>;
}
