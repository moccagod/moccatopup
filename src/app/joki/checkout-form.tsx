"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { createJokiOrder } from "./actions";

type Service = { id: string; name: string; price: number; minimum: number; active: boolean };
const money = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
const loginMethods = ["Moonton", "VK", "TikTok", "Facebook"];
const roles = ["Semua role", "Jungler", "Gold Lane", "EXP Lane", "Mid Lane", "Roamer"];

export default function JokiCheckoutForm({ services, bookingOpen, canUseWallet, requestKey, accessKey, error }: { services: Service[]; bookingOpen: boolean; canUseWallet: boolean; requestKey: string; accessKey: string; error: string }) {
  const [selectedId, setSelectedId] = useState(services.find(service => service.active)?.id ?? services[0]?.id ?? "");
  const selected = services.find(service => service.id === selectedId) ?? services[0];
  const [stars, setStars] = useState(selected?.minimum ?? 5);
  const [payment, setPayment] = useState("midtrans");
  const total = selected ? selected.price * stars : 0;
  const canOrder = bookingOpen && !!selected?.active;

  return <form action={createJokiOrder} className="joki-layout">
    <input type="hidden" name="request_key" value={requestKey} />
    <input type="hidden" name="access_key" value={accessKey} />
    <input type="hidden" name="quoted_price" value={total} />
    <div className="joki-steps">
      {error && <p className="form-error" role="alert">{error === "balance" ? "Saldo MocCash belum cukup. Isi saldo atau pilih QRIS, E-Wallet, Virtual Account." : error === "limit" ? "Batas permintaan untuk nomor ini tercapai. Hubungi admin melalui WhatsApp." : error === "closed" ? "Pemesanan joki belum dibuka." : "Data belum valid atau harga berubah. Periksa kembali formulir."}</p>}
      <section className="joki-step" aria-labelledby="joki-service-title">
        <div className="joki-step-head"><span>1</span><div><h2 id="joki-service-title">Joki per bintang</h2><p>Pilih rank dan jumlah bintang. Harga dihitung sebelum pembayaran.</p></div></div>
        <div className="joki-step-body">
          <fieldset className="joki-services"><legend className="sr-only">Pilihan rank joki</legend>{services.map(service => <label key={service.id} className={`joki-service${selectedId === service.id ? " selected" : ""}`}><input type="radio" name="service" value={service.id} checked={selectedId === service.id} onChange={() => { setSelectedId(service.id); setStars(service.minimum); }} /><span><strong>{service.name}</strong><small>{money(service.price)} per bintang · minimal {service.minimum} bintang</small>{!service.active && <small>Belum dibuka</small>}</span></label>)}</fieldset>
          <label className="joki-field joki-stars">Jumlah bintang<input type="number" name="stars" min={selected?.minimum ?? 1} max={500} value={stars} onChange={event => setStars(Number(event.target.value))} required /><small>Minimal {selected?.minimum ?? 1} bintang untuk {selected?.name ?? "layanan ini"}.</small></label>
        </div>
      </section>

      <section className="joki-step" aria-labelledby="joki-account-title">
        <div className="joki-step-head"><span>2</span><div><h2 id="joki-account-title">Data akun game</h2><p>Isi data login yang digunakan untuk Mobile Legends.</p></div></div>
        <div className="joki-step-body joki-fields">
          <fieldset className="joki-login-method"><legend>Login melalui</legend>{loginMethods.map(method => <label key={method}><input type="radio" name="login_method" value={method} required />{method}</label>)}</fieldset>
          <label className="joki-field">Email, nomor HP, atau ID akun<input name="login_identifier" maxLength={254} autoComplete="off" placeholder="Contoh: email atau ID Moonton" required /></label>
          <label className="joki-field">Sandi akun game<input name="password" type="password" minLength={1} maxLength={256} autoComplete="new-password" placeholder="Sandi akun Mobile Legends" required /></label>
          <label className="joki-field">Nickname game <span className="muted">(opsional)</span><input name="nickname" maxLength={80} placeholder="Nickname di dalam game" /></label>
          <label className="joki-field">Hero yang diinginkan <span className="muted">(opsional)</span><input name="preferred_heroes" maxLength={300} placeholder="Contoh: Ling, Fanny, Hayabusa" /><small>Isi beberapa pilihan agar tetap ada alternatif.</small></label>
          <label className="joki-field">Pilihan role <span className="muted">(opsional)</span><select name="preferred_role" defaultValue="Semua role">{roles.map(role => <option key={role}>{role}</option>)}</select></label>
          <p className="joki-account-note joki-wide">Nonaktifkan verifikasi dua langkah sementara agar akun bisa diakses saat pengerjaan. Aktifkan kembali setelah pesanan selesai.</p>
          <p className="joki-security-note joki-wide">Data login disimpan terenkripsi dan hanya dapat dibuka admin setelah pembayaran terverifikasi. Data dihapus saat pesanan selesai atau dibatalkan.</p>
        </div>
      </section>

      <section className="joki-step" aria-labelledby="joki-payment-title">
        <div className="joki-step-head"><span>3</span><div><h2 id="joki-payment-title">Pembayaran</h2><p>Pilih cara bayar yang sama seperti topup Mobile Legends.</p></div></div>
        <div className="joki-step-body tp-payment-cards">
          <div className={`tp-payment-card${payment === "moccash" ? " is-selected" : ""}`}><label className="tp-payment-option"><span><strong>MocCash</strong><small>Bayar dengan saldo akun.</small></span><input type="radio" name="payment_method" value="moccash" checked={payment === "moccash"} onChange={() => setPayment("moccash")} disabled={!canUseWallet} /></label>{!canUseWallet && <p className="tp-payment-login">Perlu akun terverifikasi. <Link href="/account?mode=login">Masuk akun</Link></p>}</div>
          <div className={`tp-payment-card${payment === "midtrans" ? " is-selected" : ""}`}><label className="tp-payment-option"><span><strong>QRIS, E-Wallet, Virtual Account</strong><small>Pilih kanal di halaman pembayaran.</small></span><input type="radio" name="payment_method" value="midtrans" checked={payment === "midtrans"} onChange={() => setPayment("midtrans")} required /></label><p className="tp-payment-note">Ketersediaan metode mengikuti kanal Midtrans yang aktif.</p></div>
        </div>
      </section>

      <section className="joki-step" aria-labelledby="joki-contact-title">
        <div className="joki-step-head"><span>4</span><div><h2 id="joki-contact-title">Email penerima dan kontak</h2><p>Email untuk bukti transaksi dan WhatsApp untuk kabar pengerjaan.</p></div></div>
        <div className="joki-step-body joki-fields">
          <label className="joki-field">Alamat email<input name="email" type="email" maxLength={254} autoComplete="email" placeholder="kamu@email.com" required /></label>
          <label className="joki-field">Nomor WhatsApp<input name="whatsapp" type="tel" inputMode="tel" pattern="(\+62|62|0)[0-9\s-]{8,17}" maxLength={20} autoComplete="tel" placeholder="Contoh: 081234567890" required /></label>
          <label className="joki-field joki-wide">Catatan tambahan untuk penjoki <span className="muted">(opsional)</span><textarea name="details" rows={4} maxLength={300} placeholder="Contoh: waktu bermain yang diinginkan" /></label>
        </div>
      </section>
    </div>

    <aside className="tp-summary" aria-label="Ringkasan joki"><div className="tp-summary-head"><h2>Ringkasan pesanan</h2></div><div className="tp-summary-body"><div className="tp-summary-item"><Image src="/logo-mlbb.png" width={52} height={52} alt="" /><div><strong>Joki Mobile Legends</strong><p>{selected?.name ?? "Belum dipilih"}</p></div></div><dl><div><dt>Harga per bintang</dt><dd>{money(selected?.price ?? 0)}</dd></div><div><dt>Jumlah</dt><dd>{stars} bintang</dd></div><div><dt>Pembayaran</dt><dd>{payment === "moccash" ? "MocCash" : "QRIS, E-Wallet, Virtual Account"}</dd></div><div className="tp-summary-total"><dt>Total bayar</dt><dd aria-live="polite">{money(total)}</dd></div></dl><button className="tp-buy" type="submit" disabled={!canOrder}>{canOrder ? "Lanjutkan pembayaran" : "Layanan belum dibuka"}</button><p className="tp-summary-note">Admin akan menghubungi kamu untuk mengatur pengerjaan setelah pembayaran terverifikasi.</p></div></aside>
  </form>;
}
