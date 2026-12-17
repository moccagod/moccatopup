"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { createJokiOrder } from "./actions";
import PaymentQrIcon from "@/app/payment-qr-icon";
import PaymentVaIcon from "@/app/payment-va-icon";
import MocCashMark from "@/app/moccash-mark";
import { serviceFee } from "@/lib/service-fee";
import { jokiTarget, quoteJoki, type RankPosition, type RankSlug } from "@/lib/joki-rank";

type Service = { id: string; slug: string; name: string; price: number; minimum: number; active: boolean };
const money = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
const numerals = ["", "I", "II", "III", "IV", "V"];
const rankFloor = (rank: RankSlug) => rank === "mythical-honor" ? 25 : rank === "mythical-glory" ? 50 : rank === "mythical-immortal" ? 100 : 0;
const rankCeiling = (rank: RankSlug) => rank === "master" ? 4 : ["grandmaster", "epic", "legend"].includes(rank) ? 5 : rank === "mythic" ? 24 : rank === "mythical-honor" ? 49 : rank === "mythical-glory" ? 99 : 999999;
const loginMethods = ["Moonton", "VK", "TikTok", "Facebook"];
const rankIcons: Record<string, string> = {
  master: "/rank-master.png",
  grandmaster: "/rank-grandmaster.png",
  epic: "/rank-epic.png",
  legend: "/legend.png",
  mythic: "/rank-mythic.png",
  "mythical-honor": "/rank-mythical-honor.png",
  "mythical-glory": "/rank-mythical-glory.png",
  "mythical-immortal": "/rank-mythical-immortal.png",
};
const roles = [
  { value: "Semua role", label: "Semua role", icon: "/all-role.png" },
  { value: "Jungler", label: "Jungler", icon: "/jungler.png" },
  { value: "Gold Lane", label: "Gold Lane", icon: "/gold-lane.png" },
  { value: "EXP Lane", label: "EXP Lane", icon: "/exp-lane.png" },
  { value: "Mid Lane", label: "Mid Lane", icon: "/mid-lane.png" },
  { value: "Roamer", label: "Roamer", icon: "/roamer.png" },
];

export default function JokiCheckoutForm({ services, bookingOpen, canUseWallet, requestKey, accessKey, error, gateway = "midtrans", onlineLabel = "QRIS, E-Wallet, Virtual Account" }: { services: Service[]; bookingOpen: boolean; canUseWallet: boolean; requestKey: string; accessKey: string; error: string; gateway?: "midtrans" | "doku"; onlineLabel?: string }) {
  const [selectedId, setSelectedId] = useState(services.find(service => service.active)?.id ?? services[0]?.id ?? "");
  const selected = services.find(service => service.id === selectedId) ?? services[0];
  const [stars, setStars] = useState(selected?.minimum ?? 5);
  const [division, setDivision] = useState(selected?.slug === "master" ? 4 : 5);
  const [currentStars, setCurrentStars] = useState(selected?.slug === "mythical-honor" ? 25 : selected?.slug === "mythical-glory" ? 50 : selected?.slug === "mythical-immortal" ? 100 : 0);
  const [payment, setPayment] = useState<"midtrans" | "doku" | "doku_va" | "moccash">(gateway);
  const rank = (selected?.slug ?? "master") as RankSlug;
  const isDivisionRank = ["master", "grandmaster", "epic", "legend"].includes(rank);
  const position = { rank, division: isDivisionRank ? division : 0, stars: currentStars };
  const quote = selected ? quoteJoki(position, stars, services) : null;
  const target = quote ? jokiTarget(position, stars) : null;
  const labelPosition = (value: RankPosition | null) => value ? `${services.find(service => service.slug === value.rank)?.name ?? value.rank}${value.division ? ` ${numerals[value.division]} · ${value.stars} bintang` : ` · ${value.stars} bintang`}` : "—";
  const setAddedStars = (value: number) => setStars(Math.max(selected?.minimum ?? 1, Math.min(500, value)));
  const total = quote?.total ?? 0;
  const fee = total > 0 ? serviceFee(total, payment) : 0;
  const canOrder = bookingOpen && !!selected?.active && !!quote && stars >= selected.minimum;

  return <form action={createJokiOrder} className="joki-layout">
    <input type="hidden" name="request_key" value={requestKey} />
    <input type="hidden" name="access_key" value={accessKey} />
    <input type="hidden" name="quoted_price" value={total} />
    <input type="hidden" name="start_division" value={position.division} />
    <input type="hidden" name="start_stars" value={position.stars} />
    <div className="joki-steps">
      {error && <p className="form-error" role="alert">{error === "balance" ? `Saldo MocCash belum cukup. Isi saldo atau pilih ${onlineLabel}.` : error === "limit" ? "Batas permintaan untuk nomor ini tercapai. Hubungi admin melalui WhatsApp." : error === "closed" ? "Pemesanan joki belum dibuka." : "Data belum valid atau harga berubah. Periksa kembali formulir."}</p>}
      <section className="joki-step" aria-labelledby="joki-service-title">
        <div className="joki-step-head"><span>1</span><div><h2 id="joki-service-title">Joki per bintang</h2><p>Pilih rank dan jumlah bintang. Harga dihitung sebelum pembayaran.</p></div></div>
        <div className="joki-step-body">
          <fieldset className="joki-services"><legend className="sr-only">Pilihan rank joki</legend>{services.map(service => <label key={service.id} className={`joki-service${selectedId === service.id ? " selected" : ""}`}><input type="radio" name="service" value={service.id} checked={selectedId === service.id} onChange={() => { setSelectedId(service.id); setStars(service.minimum); setDivision(service.slug === "master" ? 4 : 5); setCurrentStars(service.slug === "mythical-honor" ? 25 : service.slug === "mythical-glory" ? 50 : service.slug === "mythical-immortal" ? 100 : 0); }} /><Image className="joki-rank-icon" src={rankIcons[service.slug] ?? "/logo-mlbb.png"} width={56} height={56} alt="" aria-hidden="true" /><span><strong>{service.name}</strong><small>{money(service.price)} per bintang · minimal {service.minimum} bintang</small>{!service.active && <small>Belum dibuka</small>}</span></label>)}</fieldset>
          <section className="joki-rank-position" aria-labelledby="joki-position-title">
            <div className="joki-panel-heading"><div><h3 id="joki-position-title">Posisi rank akun saat ini</h3><p>Sesuaikan tingkat dan bintang yang ada di akunmu.</p></div><span>Hitung otomatis</span></div>
            <div className="joki-position-grid">
              <div className="joki-current-rank"><span>Rank sekarang</span><strong><Image src={rankIcons[rank]} width={30} height={30} alt="" />{selected?.name}</strong><small>{money(selected?.price ?? 0)} per bintang</small></div>
              {isDivisionRank && <fieldset className="joki-choice-group"><legend>Tingkat</legend><div className="joki-choice-row">{Array.from({ length: rank === "master" ? 4 : 5 }, (_, i) => (rank === "master" ? 4 : 5) - i).map(level => <button key={level} type="button" aria-pressed={division === level} onClick={() => setDivision(level)}>{numerals[level]}</button>)}</div></fieldset>}
              <fieldset className="joki-choice-group"><legend>Bintang sekarang</legend>{isDivisionRank ? <div className="joki-choice-row">{Array.from({ length: rankCeiling(rank) + 1 }, (_, value) => <button key={value} type="button" aria-pressed={currentStars === value} onClick={() => setCurrentStars(value)}>{value}</button>)}</div> : <input aria-label="Bintang saat ini" type="number" inputMode="numeric" min={rankFloor(rank)} max={rankCeiling(rank)} value={currentStars} onChange={event => setCurrentStars(Number(event.target.value))} required />}</fieldset>
            </div>
          </section>
          <section className="joki-add-stars" aria-labelledby="joki-add-title"><h3 id="joki-add-title">Mau tambah berapa bintang?</h3><div className="joki-add-controls"><div className="joki-stepper"><button type="button" aria-label="Kurangi satu bintang" onClick={() => setAddedStars(stars - 1)} disabled={stars <= (selected?.minimum ?? 1)}>−</button><label><span className="sr-only">Jumlah bintang tambahan</span><input type="number" name="stars" min={selected?.minimum ?? 1} max={500} value={stars} onChange={event => setStars(Number(event.target.value))} required /> bintang</label><button type="button" aria-label="Tambah satu bintang" onClick={() => setAddedStars(stars + 1)} disabled={stars >= 500}>+</button></div><div className="joki-quick-stars">{[5, 10, 25].map(amount => <button key={amount} type="button" onClick={() => setAddedStars(stars + amount)} disabled={stars >= 500}>+{amount}</button>)}</div></div>
            <div className="joki-target-card"><p>Target rank selesai <strong>{labelPosition(target)}</strong></p>{quote && <div className="joki-quote-lines"><strong>Perhitungan bintang lintas rank</strong>{quote.lines.map(line => <p key={line.slug}><span>{line.count} bintang {line.name} × {money(line.price)}</span><b>{money(line.subtotal)}</b></p>)}</div>}<p className="joki-target-total"><span>Total {quote?.lines.map(line => `${line.count} ${line.name}`).join(" + ") ?? "—"}</span><strong>Subtotal: {money(total)}</strong></p></div><small>Minimal {selected?.minimum ?? 1} bintang · maksimal 500 bintang per pesanan.</small>
          </section>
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
          <fieldset className="joki-role-field joki-wide"><legend>Pilihan role <span className="muted">(opsional)</span></legend><div className="joki-role-grid">{roles.map(role => <label key={role.value} className="joki-role-option"><input type="radio" name="preferred_role" value={role.value} defaultChecked={role.value === "Semua role"} /><Image className="joki-role-icon" src={role.icon} width={40} height={40} alt="" aria-hidden="true" /><span>{role.label}</span></label>)}</div><small className="joki-role-hint">Pilih lane atau role khusus yang kamu inginkan untuk dimainkan oleh penjoki.</small></fieldset>
          <p className="joki-account-note joki-wide">Nonaktifkan verifikasi dua langkah sementara agar akun bisa diakses saat pengerjaan. Aktifkan kembali setelah pesanan selesai.</p>
          <p className="joki-security-note joki-wide">Data login disimpan terenkripsi dan hanya dapat dibuka admin setelah pembayaran terverifikasi. Data dihapus saat pesanan selesai atau dibatalkan.</p>
        </div>
      </section>

      <section className="joki-step" aria-labelledby="joki-payment-title">
        <div className="joki-step-head"><span>3</span><div><h2 id="joki-payment-title">Pembayaran</h2><p>Pilih cara bayar yang sama seperti topup Mobile Legends.</p></div></div>
        <div className="joki-step-body tp-payment-cards">
          <div className={`tp-payment-card${payment === "moccash" ? " is-selected" : ""}`}><label className="tp-payment-option"><span><strong className="moccash-label"><MocCashMark /> MocCash</strong><small>Bayar dengan saldo akun.</small></span><input type="radio" name="payment_method" value="moccash" checked={payment === "moccash"} onChange={() => setPayment("moccash")} disabled={!canUseWallet} /></label>{!canUseWallet && <p className="tp-payment-login">Perlu akun terverifikasi. <Link href="/account?mode=login">Masuk akun</Link></p>}</div>
          <div className={`tp-payment-card${payment === gateway ? " is-selected" : ""}`}><label className="tp-payment-option"><span><strong>{gateway === "doku" && <PaymentQrIcon />}{gateway === "doku" ? "QRIS" : onlineLabel}</strong><small>{gateway === "doku" ? "Bayar melalui halaman DOKU." : "Pilih kanal di halaman pembayaran."}</small></span><input type="radio" name="payment_method" value={gateway} checked={payment === gateway} onChange={() => setPayment(gateway)} required /></label><p className="tp-payment-note">Ketersediaan metode mengikuti kanal pembayaran yang aktif.</p></div>
          {gateway === "doku" && onlineLabel.includes("Virtual Account") && <div className={`tp-payment-card${payment === "doku_va" ? " is-selected" : ""}`}><label className="tp-payment-option"><span><strong><PaymentVaIcon /> Virtual Account (Multiple Banks)</strong><small>BRI, BNI, Permata. BCA dan Mandiri menunggu aktivasi DOKU. Biaya Rp4.500.</small></span><input type="radio" name="payment_method" value="doku_va" checked={payment === "doku_va"} onChange={() => setPayment("doku_va")} /></label></div>}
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

    <aside className="tp-summary joki-summary" aria-label="Ringkasan joki"><div className="tp-summary-head"><h2>Ringkasan pesanan</h2></div><div className="tp-summary-body"><div className="tp-summary-item"><Image src="/logo-mlbb.png" width={52} height={52} alt="" /><div><strong>Joki Mobile Legends</strong><p>{selected?.name ?? "Belum dipilih"}</p></div></div><div className="joki-summary-route"><div><span>Rank awal</span><strong>{labelPosition(position)}</strong></div><div><span>Target rank</span><strong>{labelPosition(target)}</strong></div><p>{quote?.lines.map(line => `${line.count} ${line.name}`).join(" + ") ?? "Pilih posisi dan jumlah bintang"}</p></div><dl><div><dt>Pembayaran</dt><dd>{payment === "moccash" ? "MocCash" : payment === "doku_va" ? "Virtual Account" : onlineLabel}</dd></div><div><dt>Subtotal</dt><dd>{money(total)}</dd></div>{fee > 0 && <div><dt>Biaya layanan QRIS</dt><dd>{money(fee)}</dd></div>}{payment === "doku_va" && <div><dt>Biaya Virtual Account</dt><dd>{money(4500)}</dd></div>}<div className="tp-summary-total"><dt>Total bayar</dt><dd aria-live="polite">{money(total + fee + (payment === "doku_va" ? 4500 : 0))}</dd></div></dl><button className="tp-buy" type="submit" disabled={!canOrder}>{canOrder ? "Lanjutkan pembayaran" : "Layanan belum dibuka"}</button><p className="tp-summary-note">Admin akan menghubungi kamu untuk mengatur pengerjaan setelah pembayaran terverifikasi.</p></div></aside>
  </form>;
}
