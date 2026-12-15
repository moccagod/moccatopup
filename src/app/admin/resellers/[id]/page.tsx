import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { saveResellerRule } from "../actions";

export const dynamic = "force-dynamic";
export default async function ResellerDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin(); if (!admin) redirect("/admin/login");
  const { id } = await params; if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const reseller = (await db().query<{ email: string; code: string; active: boolean }>("SELECT u.email,r.code,r.active FROM resellers r JOIN users u ON u.id=r.user_id WHERE r.user_id=$1", [id])).rows[0];
  if (!reseller) notFound();
  const products = (await db().query<{ id: string; name: string }>("SELECT id,name FROM products WHERE category='Game' ORDER BY name")).rows;
  const rules = (await db().query<{ product_id: string; referral_discount_rp: string; referral_discount_percent: number; commission_rp: string; commission_percent: number }>("SELECT product_id,referral_discount_rp,referral_discount_percent,commission_rp,commission_percent FROM reseller_game_rules WHERE reseller_id=$1", [id])).rows;
  return <main id="main" className="admin-page"><p><Link href="/admin/resellers">← Kembali ke reseller</Link></p><p className="eyebrow">Detail reseller</p><h1>{reseller.email}</h1><p>Kode referral: <strong>{reseller.code}</strong> · {reseller.active ? "Aktif" : "Nonaktif"}. Kode diatur oleh reseller dari akun mereka.</p><section className="admin-form-section"><h2>Diskon dan komisi per game</h2><p className="muted">Komisi persen dihitung dari total yang dibayar pembeli setelah diskon, lalu dibulatkan ke bawah.</p><div className="admin-rule-list">{products.map(product => { const rule = rules.find(item => item.product_id === product.id); return <article key={product.id}><h3>{product.name}</h3><form action={saveResellerRule} className="admin-wallet-form"><input type="hidden" name="reseller_id" value={id} /><input type="hidden" name="product_id" value={product.id} /><label>Jenis diskon<select name="discount_type" defaultValue={rule && rule.referral_discount_percent > 0 ? "percent" : "fixed"} disabled={admin.role !== "owner"}><option value="fixed">Rupiah</option><option value="percent">Persen</option></select></label><label>Nilai diskon<input name="discount" type="number" min="0" defaultValue={rule && rule.referral_discount_percent > 0 ? rule.referral_discount_percent : rule?.referral_discount_rp ?? 0} required disabled={admin.role !== "owner"} /></label><label>Jenis komisi<select name="commission_type" defaultValue={rule && rule.commission_percent > 0 ? "percent" : "fixed"} disabled={admin.role !== "owner"}><option value="fixed">Rupiah</option><option value="percent">Persen</option></select></label><label>Nilai komisi<input name="commission" type="number" min="0" defaultValue={rule && rule.commission_percent > 0 ? rule.commission_percent : rule?.commission_rp ?? 0} required disabled={admin.role !== "owner"} /></label>{admin.role === "owner" && <button className="button">Simpan aturan</button>}</form></article>; })}</div></section></main>;
}
