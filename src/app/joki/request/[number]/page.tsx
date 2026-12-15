import PageNavLink from "@/app/page-nav-link";
import { timingSafeEqual } from "node:crypto";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { digest, rupiah } from "@/lib/topup";
import { supportWhatsApp, whatsAppLink } from "@/lib/support";
import SiteFooter from "@/app/site-footer";
import { allowedCheckoutUrl } from "@/lib/payment-gateway";

export const dynamic = "force-dynamic";

const paymentLabels: Record<string, string> = { pending: "Menunggu pembayaran", paid: "Sudah dibayar", failed: "Pembayaran gagal", expired: "Pembayaran kedaluwarsa" };
const workLabels: Record<string, string> = { new: "Menunggu admin", contacted: "Admin sudah menghubungi", quoted: "Rincian dikonfirmasi", in_progress: "Sedang dikerjakan", completed: "Selesai", cancelled: "Dibatalkan" };

export default async function JokiRequestStatus({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ key?: string }> }) {
  const { number } = await params;
  const { key = "" } = await searchParams;
  if (!/^JK-[A-F0-9]{16}$/.test(number) || !/^[A-Za-z0-9_-]{32}$/.test(key)) notFound();
  const result = await db().query<{ request_number: string; access_token_hash: string; amount_rp: string; stars: number; payment_status: string; status: string; updated_at: Date; name: string; checkout_url: string | null }>(
    `SELECT j.request_number,j.access_token_hash,j.amount_rp,j.stars,j.payment_status,j.status,j.updated_at,s.name,p.checkout_url
     FROM joki_requests j JOIN joki_services s ON s.id=j.service_id LEFT JOIN joki_payments p ON p.request_id=j.id WHERE j.request_number=$1`, [number],
  );
  const row = result.rows[0];
  if (!row?.access_token_hash || !timingSafeEqual(Buffer.from(digest(key), "hex"), Buffer.from(row.access_token_hash, "hex"))) notFound();
  const checkout = allowedCheckoutUrl(row.checkout_url);
  return <><main id="main" className="container joki-status-page"><div className="page-nav"><PageNavLink href="/joki">Kembali ke joki</PageNavLink></div><p className="eyebrow">Status joki</p><h1>{number}</h1><p className="muted">Simpan tautan halaman ini untuk memeriksa status pesanan.</p><section className="order-detail"><dl><div><dt>Layanan</dt><dd>Joki {row.name}, {row.stars} bintang</dd></div><div><dt>Total</dt><dd>{rupiah(Number(row.amount_rp))}</dd></div><div><dt>Pembayaran</dt><dd>{paymentLabels[row.payment_status] ?? row.payment_status}</dd></div><div><dt>Pengerjaan</dt><dd>{workLabels[row.status] ?? row.status}</dd></div><div><dt>Diperbarui</dt><dd>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(row.updated_at)}</dd></div></dl>{row.payment_status === "pending" && checkout && <a className="button" href={checkout}>Buka halaman pembayaran</a>}{row.payment_status === "paid" && <p className="account-message">Pembayaran tercatat. Admin akan menghubungi WhatsApp yang diisi untuk mengatur pengerjaan.</p>}{row.payment_status === "pending" && !checkout && <p className="form-error">Tautan pembayaran belum tersedia. Hubungi admin dan sertakan nomor pesanan.</p>}{["failed", "expired"].includes(row.payment_status) && <p className="form-error">Pembayaran belum berhasil. Hubungi admin sebelum membuat pesanan baru.</p>}<p><a href={whatsAppLink(supportWhatsApp, `Halo Mocca Topup, saya ingin menanyakan pesanan joki ${number}.`)} target="_blank" rel="noopener noreferrer">Hubungi admin melalui WhatsApp</a></p></section></main><SiteFooter /></>;
}
