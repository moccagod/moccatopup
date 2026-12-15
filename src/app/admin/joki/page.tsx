import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { rupiah } from "@/lib/topup";

export const dynamic = "force-dynamic";
const statuses = ["new", "contacted", "quoted", "in_progress", "completed", "cancelled"];
const labels: Record<string, string> = { new: "Baru", contacted: "Dihubungi", quoted: "Rincian dikonfirmasi", in_progress: "Dikerjakan", completed: "Selesai", cancelled: "Dibatalkan" };

export default async function AdminJoki({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  const { status = "" } = await searchParams;
  const filter = statuses.includes(status) ? status : "";
  const requests = (await db().query<{ id: string; request_number: string; contact_name: string; contact_phone: string; amount_rp: string; payment_status: string; status: string; created_at: Date; name: string }>(
    `SELECT j.id,j.request_number,j.contact_name,j.contact_phone,j.amount_rp,j.payment_status,j.status,j.created_at,s.name
     FROM joki_requests j LEFT JOIN joki_services s ON s.id=j.service_id WHERE ($1='' OR j.status=$1) ORDER BY j.created_at DESC LIMIT 100`, [filter],
  )).rows;
  return <main id="main" className="admin-page"><p className="eyebrow">Joki</p><h1>Pesanan joki</h1>
    <p className="muted">Pantau permintaan, pembayaran, dan pengerjaan. <Link href="/admin/joki/services">Atur layanan dan harga</Link></p>
    <section className="admin-form-section"><form className="admin-filter"><label>Status<select name="status" defaultValue={filter}><option value="">Semua</option>{statuses.map(value => <option key={value} value={value}>{labels[value]}</option>)}</select></label><button className="button" type="submit">Tampilkan</button></form>
      {requests.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Nomor</th><th>Waktu</th><th>Pelanggan</th><th>Layanan</th><th>Total</th><th>Bayar</th><th>Pengerjaan</th></tr></thead><tbody>{requests.map(request => <tr key={request.id}><td><Link href={`/admin/joki/${request.id}`}>{request.request_number || "Permintaan lama"}</Link></td><td>{new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(request.created_at)}</td><td>{request.contact_name}<small className="admin-secondary">{request.contact_phone}</small></td><td>{request.name ?? "Permintaan manual"}</td><td>{request.amount_rp ? rupiah(Number(request.amount_rp)) : "Menunggu harga"}</td><td>{request.payment_status ?? "Belum ada"}</td><td>{labels[request.status] ?? request.status}</td></tr>)}</tbody></table></div> : <p className="muted">Belum ada permintaan untuk status ini.</p>}
    </section></main>;
}
