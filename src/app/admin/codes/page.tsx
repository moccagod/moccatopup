import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { saveCode } from "./actions";
import CodeEditor from "./code-editor";

export const dynamic = "force-dynamic";
export default async function CodesAdmin() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  const products = (await db().query<{ id: string; name: string }>("SELECT id,name FROM products WHERE category='Game' ORDER BY name")).rows;
  const variants = (await db().query<{ id: string; name: string; product_name: string }>("SELECT v.id,v.name,p.name product_name FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.category='Game' ORDER BY p.name,v.name")).rows;
  const codes = (await db().query<{ id: string; code: string; active: boolean; discount_type: string; discount_value: number; max_discount_rp: string | null; min_order_rp: string; quota: number | null; per_user_limit: number | null; new_user_only: boolean; product_id: string | null; variant_id: string | null; used: string }>(`SELECT c.*, (SELECT count(*) FROM order_incentives i JOIN orders o ON o.id=i.order_id WHERE i.promo_id=c.id AND o.payment_status='paid') used FROM promo_codes c ORDER BY c.created_at DESC`)).rows;
  return <main id="main" className="admin-page"><p className="eyebrow">Katalog & Konten</p><h1>Kode promo</h1>
    {admin.role === "owner" && <CodeEditor products={products} variants={variants} action={saveCode} />}
    <section className="admin-form-section"><h2>Kode tersimpan</h2>{codes.length ? <div className="admin-promo-list">{codes.map(code => <article key={code.id}><h3>{code.code}</h3><p>{code.discount_type === "fixed" ? `Rp${Number(code.discount_value).toLocaleString("id-ID")}` : `${code.discount_value}%`} · {code.active ? "Aktif" : "Nonaktif"} · Terpakai {code.used}{code.quota ? `/${code.quota}` : ""}</p>{admin.role === "owner" && <details><summary>Ubah kode</summary><CodeEditor products={products} variants={variants} action={saveCode} code={code} /></details>}</article>)}</div> : <p>Belum ada kode promo.</p>}</section>
  </main>;
}
