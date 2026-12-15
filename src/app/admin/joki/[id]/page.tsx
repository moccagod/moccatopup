import PageNavLink from "@/app/page-nav-link";
import { notFound, redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { rupiah } from "@/lib/topup";
import { whatsAppLink } from "@/lib/support";
import { updateJokiRequest } from "../actions";
import RevealCredentials from "./reveal-credentials";

export const dynamic = "force-dynamic";
const labels: Record<string, string> = { new: "Baru", contacted: "Dihubungi", quoted: "Rincian dikonfirmasi", in_progress: "Dikerjakan", completed: "Selesai", cancelled: "Dibatalkan" };

export default async function AdminJokiDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const request = (await db().query<{ id: string; request_number: string | null; contact_name: string; contact_phone: string; contact_email: string | null; login_method: string | null; nickname: string | null; preferred_role: string | null; preferred_heroes: string | null; details: string; stars: number | null; amount_rp: string | null; payment_method: string | null; payment_status: string | null; status: string; admin_note: string | null; created_at: Date; name: string | null; has_credentials: boolean }>(
    `SELECT j.id,j.request_number,j.contact_name,j.contact_phone,j.contact_email,j.login_method,j.nickname,j.preferred_role,j.preferred_heroes,j.details,j.stars,j.amount_rp,j.payment_method,j.payment_status,j.status,j.admin_note,j.created_at,s.name,EXISTS(SELECT 1 FROM joki_credentials c WHERE c.request_id=j.id) AS has_credentials
     FROM joki_requests j LEFT JOIN joki_services s ON s.id=j.service_id WHERE j.id=$1`, [id],
  )).rows[0];
  if (!request) notFound();
  const events = (await db().query<{ id: string; source: string; event: string; created_at: Date }>("SELECT id,source,event,created_at FROM joki_events WHERE request_id=$1 ORDER BY created_at DESC LIMIT 50", [id])).rows;
  const time = (date: Date) => new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(date);
  return <main id="main" className="container admin-page"><div className="page-nav"><PageNavLink href="/admin/joki">Kembali ke permintaan joki</PageNavLink></div><p className="eyebrow">Permintaan joki</p><h1>{request.request_number ?? "Permintaan lama"}</h1><div className="admin-detail-grid"><section className="admin-form-section"><h2>Pesanan</h2><dl className="admin-detail-list"><div><dt>Layanan</dt><dd>{request.name ?? "Belum dipilih"}{request.stars ? `, ${request.stars} bintang` : ""}</dd></div><div><dt>Total</dt><dd>{request.amount_rp ? rupiah(Number(request.amount_rp)) : "Belum ditetapkan"}</dd></div><div><dt>Metode bayar</dt><dd>{request.payment_method === "moccash" ? "MocCash" : request.payment_method === "doku" ? "DOKU" : request.payment_method === "midtrans" ? "Midtrans" : "Belum ada"}</dd></div><div><dt>Status bayar</dt><dd>{request.payment_status ?? "Belum ada"}</dd></div><div><dt>Pengerjaan</dt><dd>{labels[request.status] ?? request.status}</dd></div><div><dt>Dibuat</dt><dd>{time(request.created_at)}</dd></div></dl></section><section className="admin-form-section"><h2>Kontak dan preferensi</h2><dl className="admin-detail-list"><div><dt>Nama</dt><dd>{request.contact_name}</dd></div><div><dt>WhatsApp</dt><dd><a href={whatsAppLink(request.contact_phone, `Halo, kami dari Mocca Topup mengenai pesanan joki ${request.request_number ?? "Anda"}.`)} target="_blank" rel="noopener noreferrer">{request.contact_phone}</a></dd></div><div><dt>Email</dt><dd>{request.contact_email ?? "Tidak diisi"}</dd></div><div><dt>Login melalui</dt><dd>{request.login_method ?? "Tidak diisi"}</dd></div><div><dt>Nickname</dt><dd>{request.nickname ?? "Tidak diisi"}</dd></div><div><dt>Hero</dt><dd>{request.preferred_heroes ?? "Bebas"}</dd></div><div><dt>Role</dt><dd>{request.preferred_role ?? "Bebas"}</dd></div><div><dt>Catatan</dt><dd>{request.details || "Tidak ada"}</dd></div></dl></section></div>
    <section className="admin-form-section"><h2>Tangani permintaan</h2>{request.payment_status !== "paid" && <p className="form-error">Pembayaran belum sah. Jangan mulai pengerjaan atau membuka data login.</p>}<form action={updateJokiRequest} className="admin-form"><input type="hidden" name="id" value={id} /><label>Status<select name="status" defaultValue={request.status}>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>Catatan internal<textarea name="note" rows={4} maxLength={1000} defaultValue={request.admin_note ?? ""} /></label><button className="button" type="submit">Simpan penanganan</button></form><p className="muted">Status selesai atau dibatalkan menghapus data login. Untuk pesanan berbayar yang perlu dibatalkan, selesaikan pengembalian dana lebih dulu.</p></section>
    {request.has_credentials && request.payment_status === "paid" && !["completed", "cancelled"].includes(request.status) && <RevealCredentials id={id} />}
    <section className="admin-form-section"><h2>Riwayat</h2>{events.length ? <ul className="admin-event-list">{events.map(event => <li key={event.id}><span>{event.event} <small>({event.source})</small></span><time>{time(event.created_at)}</time></li>)}</ul> : <p className="muted">Belum ada perubahan status.</p>}</section>
  </main>;
}
