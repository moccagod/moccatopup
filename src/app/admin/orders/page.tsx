import Link from "next/link";
import PageNavLink from "@/app/page-nav-link";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { rupiah } from "@/lib/topup";

export const dynamic = "force-dynamic";
const payments = ["pending", "paid", "failed", "expired"];
const fulfillments = ["waiting", "queued", "processing", "success", "failed", "needs_help"];
const labels: Record<string, string> = { pending: "Menunggu", paid: "Dibayar", expired: "Kedaluwarsa", waiting: "Menunggu", queued: "Antrean", processing: "Diproses", success: "Berhasil", failed: "Gagal", needs_help: "Perlu bantuan" };
function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00+07:00`);
  return !Number.isNaN(parsed.getTime()) && new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(parsed) === value;
}

export default async function OrdersAdmin({ searchParams }: { searchParams: Promise<{ q?: string; payment?: string; fulfillment?: string; cases?: string; from?: string; to?: string }> }) {
  if (!await currentAdmin()) redirect("/admin/login");
  const params = await searchParams;
  const term = String(params.q ?? "").trim().slice(0, 60);
  const payment = payments.includes(params.payment ?? "") ? params.payment! : "";
  const fulfillment = fulfillments.includes(params.fulfillment ?? "") ? params.fulfillment! : "";
  const cases = params.cases === "1";
  const from = validDate(params.from ?? "") ? params.from! : "";
  const to = validDate(params.to ?? "") ? params.to! : "";
  const orders = (await db().query<{ order_number: string; created_at: Date; payment_status: string; fulfillment_status: string; total_rp: string; product_name: string; variant_name: string; response_code: string | null }>(
    `SELECT o.order_number,o.created_at,o.payment_status,o.fulfillment_status,o.total_rp,i.product_name,i.variant_name,t.response_code
     FROM orders o JOIN order_items i ON i.order_id=o.id LEFT JOIN provider_transactions t ON t.order_id=o.id
     WHERE ($1='' OR o.order_number ILIKE '%' || $1 || '%')
       AND ($2='' OR o.payment_status=$2) AND ($3='' OR o.fulfillment_status=$3)
       AND ($4='' OR o.created_at >= (NULLIF($4,'')::date::timestamp AT TIME ZONE 'Asia/Jakarta'))
       AND ($5='' OR o.created_at < ((NULLIF($5,'')::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta'))
       AND (NOT $6::boolean OR o.fulfillment_status IN ('needs_help','failed') OR (o.payment_status='paid' AND o.fulfillment_status IN ('waiting','queued','processing') AND o.updated_at < now() - interval '30 minutes'))
     ORDER BY o.created_at DESC LIMIT 100`, [term, payment, fulfillment, from, to, cases],
  )).rows;
  return <main id="main" className="container admin-page"><div className="page-nav"><PageNavLink href="/admin">Kembali ke panel admin</PageNavLink></div><p className="eyebrow">Pesanan topup</p><h1>{cases ? "Kasus yang perlu ditinjau" : "Pesanan"}</h1><p className="muted">Kasus mencakup kegagalan, status perlu bantuan, dan pesanan berbayar yang belum final lebih dari 30 menit.</p><nav className="admin-tabs" aria-label="Tampilan pesanan"><Link href="/admin/orders" aria-current={!cases ? "page" : undefined}>Semua pesanan</Link><Link href="/admin/orders?cases=1" aria-current={cases ? "page" : undefined}>Kasus</Link></nav><form className="admin-filter"><input type="hidden" name="cases" value={cases ? "1" : ""} /><label>Nomor pesanan<input name="q" defaultValue={term} placeholder="MC-..." /></label><label>Status bayar<select name="payment" defaultValue={payment}><option value="">Semua</option>{payments.map(value => <option key={value} value={value}>{labels[value] ?? value}</option>)}</select></label><label>Status topup<select name="fulfillment" defaultValue={fulfillment}><option value="">Semua</option>{fulfillments.map(value => <option key={value} value={value}>{labels[value] ?? value}</option>)}</select></label><label>Dari tanggal<input name="from" type="date" defaultValue={from} /></label><label>Sampai tanggal<input name="to" type="date" defaultValue={to} /></label><button type="submit" className="button">Terapkan filter</button></form>{orders.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Nomor</th><th>Waktu</th><th>Produk</th><th>Total</th><th>Bayar</th><th>Topup</th><th>Provider</th></tr></thead><tbody>{orders.map(order => <tr key={order.order_number}><td><Link href={`/admin/orders/${order.order_number}`}>{order.order_number}</Link></td><td>{new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(order.created_at)}</td><td>{order.product_name} {order.variant_name}</td><td>{rupiah(Number(order.total_rp))}</td><td>{labels[order.payment_status] ?? order.payment_status}</td><td>{labels[order.fulfillment_status] ?? order.fulfillment_status}</td><td>{order.response_code ?? "Belum ada"}</td></tr>)}</tbody></table></div> : <p className="muted">Tidak ada pesanan yang cocok dengan filter ini.</p>}</main>;
}
