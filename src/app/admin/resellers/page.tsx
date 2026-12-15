import Link from "next/link";
import PageNavLink from "@/app/page-nav-link";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { inviteReseller, removeReseller } from "./actions";
import InviteModal from "./invite-modal";

export const dynamic = "force-dynamic";
export default async function AdminResellers() {
  const admin = await currentAdmin(); if (!admin) redirect("/admin/login");
  const resellers = (await db().query<{ user_id: string; email: string; code: string; games: string; referrals: string }>(`SELECT r.user_id,u.email,r.code,(SELECT count(*) FROM reseller_game_rules g WHERE g.reseller_id=r.user_id) games,(SELECT count(*) FROM order_incentives i WHERE i.reseller_id=r.user_id) referrals FROM resellers r JOIN users u ON u.id=r.user_id WHERE r.active ORDER BY r.created_at DESC`)).rows;
  const pending = (await db().query<{ count: string }>("SELECT count(*) FROM reseller_withdrawals WHERE status='pending'")).rows[0];
  return <main id="main" className="admin-page"><p className="eyebrow">Keuangan</p><div className="admin-list-head"><div><h1>Reseller</h1><p className="muted">Pantau kode referral dan atur diskon serta komisi dari detail reseller.</p></div>{admin.role === "owner" && <InviteModal action={inviteReseller} />}</div><div className="page-nav page-nav-after"><PageNavLink href="/admin/resellers/withdrawals" pending={pending.count}>Pengajuan pencairan</PageNavLink></div>
    <section className="admin-form-section"><h2>Reseller aktif</h2>{resellers.length ? <div className="admin-promo-list">{resellers.map(item => <article key={item.user_id}><h3>{item.email}</h3><p>Kode: <strong>{item.code}</strong> · {item.games} game diatur · {item.referrals} pesanan referral</p><div className="admin-list-actions"><Link className="admin-inline-action" href={`/admin/resellers/${item.user_id}`}>Lihat dan atur</Link>{admin.role === "owner" && <form action={removeReseller}><input type="hidden" name="id" value={item.user_id} /><button type="submit" className="admin-inline-action" aria-label={`Hapus reseller ${item.email}`}>Hapus reseller</button></form>}</div></article>)}</div> : <p>Belum ada reseller aktif.</p>}</section>
  </main>;
}
