import PageNavLink from "@/app/page-nav-link";
import { notFound, redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { rupiah } from "@/lib/topup";
import { saveVariant, toggleProduct, toggleVariant, updatePrice } from "../actions";

export const dynamic = "force-dynamic";

export default async function GameCatalog({ params }: { params: Promise<{ slug: string }> }) {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  const { slug } = await params;
  const product = (await db().query<{ id: string; slug: string; name: string; active: boolean }>("SELECT id,slug,name,active FROM products WHERE slug=$1 AND category='Game'", [slug])).rows[0];
  if (!product) notFound();
  const variants = (await db().query<{ id: string; name: string; provider_sku: string; base_price_rp: string; margin_rp: string; manual_price_rp: string | null; active: boolean }>(
    `SELECT v.id,v.name,v.provider_sku,v.base_price_rp,r.margin_rp,r.manual_price_rp,v.active FROM product_variants v JOIN price_rules r ON r.variant_id=v.id WHERE v.product_id=$1 ORDER BY v.name`, [product.id],
  )).rows;
  const owner = admin.role === "owner";
  return <main id="main" className="admin-page">
    <div className="page-nav"><PageNavLink href="/admin/catalog">Semua game topup</PageNavLink></div>
    <p className="eyebrow">Katalog topup</p><h1>{product.name}</h1>
    <div className="admin-product-status"><span className={product.active ? "admin-state is-on" : "admin-state"}>{product.active ? "Aktif" : "Nonaktif"}</span><p>Nominal tampil di toko saat game dan nominal sama-sama aktif.</p>
      {owner && <form action={toggleProduct}><input type="hidden" name="slug" value={slug} /><button className="button" type="submit">{product.active ? "Tutup game" : "Buka game"}</button></form>}
    </div>
    <section className="admin-form-section"><h2>Nominal dan harga</h2>
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Nominal</th><th>SKU</th><th>Harga dasar</th><th>Harga jual</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
        {variants.map(v => <tr key={v.id}><td>{v.name}</td><td>{v.provider_sku}</td><td>{rupiah(Number(v.base_price_rp))}</td><td>{rupiah(Number(v.manual_price_rp ?? Number(v.base_price_rp) + Number(v.margin_rp)))}</td><td>{v.active ? "Aktif" : "Nonaktif"}</td><td>{owner && <form action={toggleVariant}><input type="hidden" name="id" value={v.id} /><input type="hidden" name="slug" value={slug} /><button className="text-button" type="submit">{v.active ? "Nonaktifkan" : "Aktifkan"}</button></form>}</td></tr>)}
      </tbody></table></div>
      {!variants.length && <p className="muted">Belum ada nominal. Tambahkan SKU yang sudah dicocokkan dengan penyedia.</p>}
    </section>
    {owner && <section className="admin-form-section"><h2>Ubah harga</h2><div className="admin-price-list">{variants.map(v => <form key={v.id} action={updatePrice} className="admin-form price-form"><input type="hidden" name="id" value={v.id} /><input type="hidden" name="slug" value={slug} /><strong>{v.name}</strong><label>Harga dasar<input name="base" type="number" min="1" defaultValue={v.base_price_rp} required /></label><label>Margin (Rp, kosong = 5% modal)<input name="margin" type="number" min="0" defaultValue={v.margin_rp} placeholder="Otomatis 5%" /></label><label>Harga manual<input name="manual" type="number" min="1" defaultValue={v.manual_price_rp ?? ""} /></label><button className="button" type="submit">Simpan harga</button></form>)}</div></section>}
    {owner && <section className="admin-form-section"><h2>Tambah nominal</h2><p className="muted">Cocokkan SKU dan harga dasar dengan daftar penyedia sebelum mengaktifkan nominal.</p><form action={saveVariant} className="admin-form"><input type="hidden" name="slug" value={slug} /><label>Nama nominal<input name="name" required maxLength={80} placeholder="Contoh: 86 Diamond" /></label><label>SKU Digiflazz<input name="sku" required maxLength={60} /></label><label>Harga dasar (Rp)<input name="base" type="number" min="1" required /></label><label>Margin (Rp, kosong = 5% modal)<input name="margin" type="number" min="0" placeholder="Otomatis 5%" /></label><label>Harga manual (Rp, opsional)<input name="manual" type="number" min="1" /></label><button className="button" type="submit">Simpan nominal</button></form></section>}
  </main>;
}
