import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { rupiah } from "@/lib/topup";
import { saveJokiService, toggleJokiService } from "./actions";

export const dynamic = "force-dynamic";
const statuses = ["new", "contacted", "quoted", "in_progress", "completed", "cancelled"];
const labels: Record<string, string> = { new: "Baru", contacted: "Dihubungi", quoted: "Rincian dikonfirmasi", in_progress: "Dikerjakan", completed: "Selesai", cancelled: "Dibatalkan" };

export default async function AdminJoki({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  const { status = "" } = await searchParams;
  const filter = statuses.includes(status) ? status : "";
  const services = (await db().query<{ id: string; name: string; price_per_star_rp: string; minimum_stars: number; active: boolean }>("SELECT id,name,price_per_star_rp,minimum_stars,active FROM joki_services ORDER BY price_per_star_rp")).rows;
  const requests = (await db().query<{ id: string; request_number: string; contact_name: string; contact_phone: string; amount_rp: string; payment_status: string; status: string; created_at: Date; name: string }>(
    `SELECT j.id,j.request_number,j.contact_name,j.contact_phone,j.amount_rp,j.payment_status,j.status,j.created_at,s.name
     FROM joki_requests j LEFT JOIN joki_services s ON s.id=j.service_id WHERE ($1='' OR j.status=$1) ORDER BY j.created_at DESC LIMIT 100`, [filter],
  )).rows;
  return <main id="main" className="container admin-page"><div className="page-top"><Link href="/admin">Kembali ke panel admin</Link></div><p className="eyebrow">Layanan manual</p><h1>Joki Mobile Legends</h1><p className="muted">Paket per bintang. Admin menangani pengerjaan dan komunikasi melalui WhatsApp. Tidak ada pengiriman Digiflazz.</p>{process.env.JOKI_BOOKING_ENABLED !== "true" && <div className="notice"><strong>Pemesanan publik ditutup</strong><p>Layanan baru dapat dibuka setelah kunci enkripsi dan kanal pembayaran siap.</p></div>}
    <section className="admin-form-section"><h2>Harga dan ketersediaan</h2><div className="joki-admin-services">{services.map(service => <div className="joki-admin-service" key={service.id}><strong>{service.name}</strong><span>{service.active ? "Aktif" : "Nonaktif"}</span>{admin.role === "owner" ? <><form action={saveJokiService}><input type="hidden" name="id" value={service.id} /><label>Harga per bintang<input name="price" type="number" min="1" max="1000000" defaultValue={service.price_per_star_rp} required /></label><label>Minimal bintang<input name="minimum" type="number" min="1" max="500" defaultValue={service.minimum_stars} required /></label><button type="submit">Simpan harga</button></form><form action={toggleJokiService}><input type="hidden" name="id" value={service.id} /><button className="text-button" type="submit" disabled={!service.active && process.env.JOKI_BOOKING_ENABLED !== "true"}>{service.active ? "Tutup layanan" : "Buka layanan"}</button></form></> : <p>{rupiah(Number(service.price_per_star_rp))} per bintang, minimal {service.minimum_stars}</p>}</div>)}</div></section>
    <section className="admin-form-section"><h2>Permintaan joki</h2><form className="admin-filter"><label>Status<select name="status" defaultValue={filter}><option value="">Semua</option>{statuses.map(value => <option key={value} value={value}>{labels[value]}</option>)}</select></label><button className="button" type="submit">Tampilkan</button></form>{requests.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Nomor</th><th>Waktu</th><th>Pelanggan</th><th>Layanan</th><th>Total</th><th>Bayar</th><th>Pengerjaan</th></tr></thead><tbody>{requests.map(request => <tr key={request.id}><td>{request.request_number ? <Link href={`/admin/joki/${request.id}`}>{request.request_number}</Link> : <Link href={`/admin/joki/${request.id}`}>Permintaan lama</Link>}</td><td>{new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(request.created_at)}</td><td>{request.contact_name}<small className="admin-secondary">{request.contact_phone}</small></td><td>{request.name ?? "Permintaan manual"}</td><td>{request.amount_rp ? rupiah(Number(request.amount_rp)) : "Menunggu harga"}</td><td>{request.payment_status ?? "Belum ada"}</td><td>{labels[request.status] ?? request.status}</td></tr>)}</tbody></table></div> : <p className="muted">Belum ada permintaan untuk status ini.</p>}</section>
  </main>;
}
