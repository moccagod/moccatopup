import PageNavLink from "@/app/page-nav-link";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { rupiah } from "@/lib/topup";
import { saveJokiService, toggleJokiService } from "../actions";

export const dynamic = "force-dynamic";

export default async function JokiServices() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  const services = (await db().query<{ id: string; name: string; price_per_star_rp: string; minimum_stars: number; active: boolean }>("SELECT id,name,price_per_star_rp,minimum_stars,active FROM joki_services ORDER BY price_per_star_rp")).rows;
  return <main id="main" className="admin-page"><div className="page-nav"><PageNavLink href="/admin/joki">Pesanan joki</PageNavLink></div><p className="eyebrow">Joki</p><h1>Layanan dan harga</h1>
    <p className="muted">Atur harga per bintang, jumlah minimum, dan ketersediaan layanan.</p>
    {process.env.JOKI_BOOKING_ENABLED !== "true" && <div className="notice"><strong>Pemesanan publik ditutup</strong><p>Layanan baru dapat dibuka setelah kunci enkripsi dan kanal pembayaran siap.</p></div>}
    <div className="joki-admin-services">{services.map(service => <article className="joki-admin-service" key={service.id}><div className="admin-product-card-head"><h2>{service.name}</h2><span className={service.active ? "admin-state is-on" : "admin-state"}>{service.active ? "Aktif" : "Nonaktif"}</span></div>
      {admin.role === "owner" ? <><form action={saveJokiService}><input type="hidden" name="id" value={service.id} /><label>Harga per bintang<input name="price" type="number" min="1" max="1000000" defaultValue={service.price_per_star_rp} required /></label><label>Minimal bintang<input name="minimum" type="number" min="1" max="500" defaultValue={service.minimum_stars} required /></label><button type="submit">Simpan harga</button></form><form action={toggleJokiService}><input type="hidden" name="id" value={service.id} /><button className="text-button" type="submit" disabled={!service.active && process.env.JOKI_BOOKING_ENABLED !== "true"}>{service.active ? "Tutup layanan" : "Buka layanan"}</button></form></> : <p>{rupiah(Number(service.price_per_star_rp))} per bintang, minimal {service.minimum_stars}</p>}
    </article>)}</div>
    {!services.length && <p className="notice">Belum ada layanan joki.</p>}
  </main>;
}
