import { redirect } from "next/navigation";
import Link from "next/link";
export default function OrderLookup() {
  async function lookup(form: FormData) { "use server"; const number=String(form.get("number")||"").trim().toUpperCase(); const key=String(form.get("key")||"").trim(); if (!/^MC-[A-F0-9]{16}$/.test(number)|| !/^[A-Za-z0-9_-]{32}$/.test(key)) redirect("/order?error=1"); redirect(`/order/${number}?key=${key}`); }
  return <main id="main" className="container lookup-page"><div className="page-top"><Link href="/">← Mocca Topup</Link></div><p className="eyebrow">Pesanan</p><h1>Cek status pesanan</h1><p className="muted">Masukkan nomor pesanan dan kode akses yang muncul setelah checkout.</p><form action={lookup} className="lookup-form"><label>Nomor pesanan<input name="number" required placeholder="MC-..." autoComplete="off"/></label><label>Kode akses<input name="key" required autoComplete="off"/></label><button className="button" type="submit">Cek status</button></form></main>;
}
