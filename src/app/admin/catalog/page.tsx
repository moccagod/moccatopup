import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function TopupCatalog() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  const products = (await db().query<{ slug: string; name: string; active: boolean; variants: string; enabled: string }>(`
    SELECT p.slug,p.name,p.active,count(v.id)::text AS variants,
      count(v.id) FILTER (WHERE v.active)::text AS enabled
    FROM products p LEFT JOIN product_variants v ON v.product_id=p.id
    WHERE p.category='Game' GROUP BY p.id ORDER BY p.name
  `)).rows;
  return <main id="main" className="admin-page">
    <p className="eyebrow">Katalog topup</p><h1>Topup</h1>
    <p className="muted">Pilih game untuk mengatur nominal, harga, dan ketersediaannya.</p>
    <div className="admin-product-grid">
      {products.map(product => <article className="admin-product-card" key={product.slug}>
        <div className="admin-product-card-head"><h2>{product.name}</h2><span className={product.active ? "admin-state is-on" : "admin-state"}>{product.active ? "Aktif" : "Nonaktif"}</span></div>
        <p>{product.enabled} dari {product.variants} nominal aktif</p>
        <Link className="button" href={`/admin/catalog/${product.slug}`}>Edit game</Link>
      </article>)}
    </div>
    {!products.length && <p className="notice">Belum ada game topup di katalog.</p>}
  </main>;
}
