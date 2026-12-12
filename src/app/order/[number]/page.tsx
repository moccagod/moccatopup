import Link from "next/link";
import { notFound } from "next/navigation";
import { authorizedOrder, rupiah } from "@/lib/topup";
import { StatusRefresh } from "./status-refresh";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function OrderStatus({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ key?: string }> }) {
  const { number } = await params;
  const { key } = await searchParams;
  const order = await authorizedOrder(number, key || "");
  if (!order) notFound();
  const state = order.payment_status === "pending" ? ["Menunggu pembayaran", "Bayar lewat tautan Midtrans, lalu kembali untuk melihat status terbaru."]
    : order.payment_status === "failed" ? ["Pembayaran gagal", "Buat pesanan baru jika masih ingin topup."]
    : order.payment_status === "expired" ? ["Pembayaran kedaluwarsa", "Buat pesanan baru untuk melanjutkan."]
    : order.fulfillment_status === "success" ? ["Topup berhasil", "Produk sudah diproses untuk akun game yang tertera."]
    : ["Topup sedang diproses", "Pembayaran diterima. Status akan berubah setelah penyedia menyelesaikan topup."];
  if (["failed", "needs_help"].includes(order.fulfillment_status) && order.payment_status === "paid") {
    state[0] = "Perlu bantuan";
    state[1] = "Pembayaran diterima, tetapi topup belum berhasil. Simpan nomor pesanan ini untuk bantuan.";
  }
  return <main id="main" className="container order-page"><div className="page-top"><Link href="/">← Mocca Topup</Link><Link href="/order">Cari pesanan lain</Link></div>
    <p className="eyebrow">Status pesanan</p><h1>{state[0]}</h1><p className="muted">{state[1]}</p>
    <div className="order-detail"><dl><div><dt>Nomor pesanan</dt><dd>{order.order_number}</dd></div><div><dt>Produk</dt><dd>{order.product_name} · {order.variant_name}</dd></div><div><dt>Tujuan</dt><dd>{order.game_user_id}{order.game_zone_id ? ` (${order.game_zone_id})` : ""}</dd></div><div><dt>Total</dt><dd>{rupiah(Number(order.total_rp))}</dd></div><div><dt>Diperbarui</dt><dd>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(order.updated_at)} WIB</dd></div></dl>
      {order.payment_status === "pending" && order.checkout_url ? <a className="button" href={order.checkout_url} rel="noreferrer" referrerPolicy="no-referrer">Lanjutkan pembayaran</a> : null}
      {order.payment_status === "pending" && !order.checkout_url ? <p className="form-error">Tautan pembayaran belum tersedia. Simpan nomor pesanan dan hubungi bantuan.</p> : null}
      {order.fulfillment_status === "queued" || order.fulfillment_status === "processing" ? <StatusRefresh /> : null}
      <p className="field-help">Simpan tautan ini atau buka pesanan dari akun Anda. Pesanan tanpa akun memerlukan kode akses pada tautan.</p>
    </div>
  </main>;
}
