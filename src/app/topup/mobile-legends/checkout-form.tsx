"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createOrder } from "@/app/topup/actions";
import PaymentQrIcon from "@/app/payment-qr-icon";
import PaymentVaIcon from "@/app/payment-va-icon";
import MocCashMark from "@/app/moccash-mark";
import { serviceFee } from "@/lib/service-fee";

type Choice = { id: string; name: string; price: number; kind: "diamond" | "pass" };
const rupiah = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);

export default function CheckoutForm({ variants, error, balanceError, canUseWallet, requestKey, checkoutOpen, game = "mobile-legends", gateway = "midtrans", onlineLabel = "QRIS, E-Wallet, Virtual Account" }: { variants: Choice[]; error: string; balanceError: boolean; canUseWallet: boolean; requestKey: string; checkoutOpen: boolean; game?: "mobile-legends" | "free-fire" | "magic-chess-go-go" | "valorant-point"; gateway?: "midtrans" | "doku"; onlineLabel?: string }) {
  const isFreeFire = game === "free-fire";
  const isValorant = game === "valorant-point";
  const gameName = isValorant ? "Valorant Point" : isFreeFire ? "Free Fire" : game === "magic-chess-go-go" ? "Magic Chess: Go Go" : "Mobile Legends";
  const [selected, setSelected] = useState(variants[0].id);
  const [payment, setPayment] = useState<"midtrans" | "doku" | "doku_va" | "moccash">(gateway);
  const [openGroup, setOpenGroup] = useState<"diamond" | "pass" | null>(null);
  const [promoCode, setPromoCode] = useState("");
  const [quote, setQuote] = useState<{ subtotal: number; fee: number; total: number; discount: number; code: string; variantId: string; error?: string } | null>(null);
  const quoteRequest = useRef(0);
  const current = variants.find((variant) => variant.id === selected) ?? variants[0];
  const validQuote = !!quote && !quote.error && quote.code === promoCode && quote.variantId === selected;
  const subtotal = validQuote ? quote.subtotal : current.price;
  const fee = serviceFee(subtotal, payment);
  useEffect(() => {
    const referral = new URLSearchParams(window.location.search).get("ref");
    if (referral && /^[A-Za-z0-9_-]{3,32}$/.test(referral)) setPromoCode(referral.toUpperCase());
  }, []);
  const checkCode = useCallback(async (code: string, variantId: string) => {
    const request = ++quoteRequest.current;
    try {
      const response = await fetch("/api/promo-quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, variantId }) });
      const data = await response.json();
      if (request !== quoteRequest.current) return;
      setQuote(response.ok ? { ...data, code, variantId } : { subtotal: current.price, fee: serviceFee(current.price), total: current.price + serviceFee(current.price), discount: 0, code, variantId, error: code.trim() ? data.error ?? "Kode tidak berlaku" : undefined });
    } catch { if (request === quoteRequest.current) setQuote({ subtotal: current.price, fee: serviceFee(current.price), total: current.price + serviceFee(current.price), discount: 0, code, variantId, error: "Kode belum dapat diperiksa" }); }
  }, [current.price]);
  useEffect(() => { const timer = setTimeout(() => { void checkCode(promoCode, selected); }, 300); return () => clearTimeout(timer); }, [selected, promoCode, checkCode]);

  return <form id="ml-checkout" action={createOrder} className="tp-layout">
    <input type="hidden" name="product_slug" value={game} />
    <input type="hidden" name="quoted_price" value={current.price} />
    <input type="hidden" name="request_key" value={requestKey} />
    <input type="hidden" name="promo_code" value={promoCode} />
    <div className="tp-steps">
      {error && <p className="form-error" role="alert">{balanceError ? `Saldo MocCash belum cukup. Isi saldo atau pilih ${onlineLabel}.` : error === "referral" ? "Kode referral milik akun sendiri tidak dapat digunakan." : error === "promo" ? "Kode promo tidak berlaku atau kuotanya habis. Periksa kembali kode dan pilihan nominal." : "Data atau harga berubah. Periksa kembali pilihan dan ID game."}</p>}

      <section className="tp-step" aria-labelledby="step-account">
        <div className="tp-step-head">
          <span className="tp-step-num" aria-hidden="true">1</span>
          <div><h2 id="step-account">Data akun game</h2><p>{isValorant ? "Isi Riot ID dan tagline sesuai profil Valorant." : isFreeFire ? "Isi Player ID sesuai profil Free Fire." : `Isi User ID dan Zone ID sesuai profil ${gameName}.`}</p></div>
        </div>
        <div className="tp-step-body">
          <div className="tp-fields">
            <label className="tp-field" htmlFor="user_id">{isValorant ? "Riot ID" : isFreeFire ? "Player ID" : "User ID"}
              <input id="user_id" name="user_id" inputMode={isValorant ? "text" : "numeric"} pattern={isValorant ? "[A-Za-z0-9 _.-]{3,32}" : "[0-9]{5,20}"} maxLength={isValorant ? 32 : 20} required autoComplete="off" placeholder={isValorant ? "Contoh: MoccaPlayer" : "Contoh: 123456789"} />
              <small>{isValorant ? "Nama sebelum tanda # pada Riot ID." : "Angka ID akun, bukan nama pemain."}</small>
            </label>
            {!isFreeFire && <label className="tp-field" htmlFor="zone_id">{isValorant ? "Tagline (#)" : "Zone ID"}
              <input id="zone_id" name="zone_id" inputMode={isValorant ? "text" : "numeric"} pattern={isValorant ? "#[A-Za-z0-9]{3,10}" : "[0-9]{3,10}"} maxLength={isValorant ? 11 : 10} required autoComplete="off" placeholder={isValorant ? "Contoh: #APAC" : "Contoh: 1234"} />
              <small>{isValorant ? "Sertakan tanda #, seperti yang tampil di profil." : "Angka dalam tanda kurung setelah User ID."}</small>
            </label>}
          </div>
          <details className="tp-help">
            <summary>{isFreeFire ? "Cara menemukan Player ID" : isValorant ? "Cara menemukan Riot ID" : "Cara menemukan ID"}</summary>
            <p>{isValorant ? "Buka profil Riot dan salin nama serta tagline setelah tanda #. Periksa kembali sebelum membayar." : isFreeFire ? "Buka profil Free Fire dan salin Player ID yang tertera. Periksa kembali sebelum membayar." : "Buka profil Mobile Legends. Salin User ID dan angka Zone ID di sampingnya, lalu periksa kembali sebelum membayar."}</p>
          </details>
        </div>
      </section>

      <section className="tp-step" aria-labelledby="step-nominal">
        <div className="tp-step-head">
          <span className="tp-step-num" aria-hidden="true">2</span>
          <div><h2 id="step-nominal">Pilih nominal</h2><p>Harga setiap pilihan terlihat sebelum pesanan dibuat.</p></div>
        </div>
        <div className="tp-step-body">
          <fieldset className="tp-fieldset">
            <legend className="sr-only">Nominal {gameName}</legend>
            {(["diamond", "pass"] as const).filter(kind => !isValorant || kind === "diamond").map((kind) => <div className="tp-nominal-group" key={kind}>
              <button className="tp-nominal-toggle" type="button" aria-expanded={openGroup === kind} aria-controls={`tp-nominals-${kind}`} onClick={() => setOpenGroup(openGroup === kind ? null : kind)}>
                <Image src={isValorant ? "/Valorant-Point.png" : kind === "pass" ? (isFreeFire ? "/membership-ff.png" : "/pass-diamond-pile.png") : "/diamond-mlbb.png"} width={44} height={44} alt="" />
                <span><strong>{isValorant ? "Valorant Point" : kind === "pass" ? (isFreeFire ? "Membership" : game === "magic-chess-go-go" ? "Pass & Membership" : "Weekly Diamond Pass") : "Top Up Diamond"}</strong><small>{variants.filter((variant) => variant.kind === kind).length} produk</small></span>
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </button>
              <div className={`tp-nominals tp-nominals-${kind}`} id={`tp-nominals-${kind}`} hidden={openGroup !== kind}>
              {variants.filter((variant) => variant.kind === kind).map((variant) => <label key={variant.id} className="tp-opt">
                <input type="radio" name="variant" value={variant.id} checked={selected === variant.id} onChange={() => { quoteRequest.current++; setSelected(variant.id); setQuote(null); }} required />
                <span className="tp-opt-card">
                  <Image className="tp-opt-diamond" src={isValorant ? "/Valorant-Point.png" : kind === "pass" ? (isFreeFire ? "/membership-ff.png" : "/pass-diamond-pile.png") : "/diamond-mlbb.png"} width={40} height={40} alt="" />
                  <strong>{variant.name}</strong>
                  <small>{rupiah(variant.price)}</small>
                  <span className="tp-opt-check" aria-hidden="true">✓</span>
                </span>
              </label>)}
              </div>
            </div>)}
          </fieldset>
        </div>
      </section>

      <section className="tp-step" aria-labelledby="step-contact">
        <div className="tp-step-head">
          <span className="tp-step-num" aria-hidden="true">3</span>
          <div><h2 id="step-contact">Kontak</h2><p>Email dan nomor WhatsApp boleh dikosongkan.</p></div>
        </div>
        <div className="tp-step-body tp-contact">
          <label className="tp-field" htmlFor="email">Email (opsional)
            <input id="email" name="email" type="email" maxLength={254} autoComplete="email" placeholder="nama@email.com" />
          </label>
          <label className="tp-field" htmlFor="whatsapp">Nomor WhatsApp (opsional)
            <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" pattern="(\+62|62|0)[0-9\s-]{8,17}" maxLength={20} autoComplete="tel" placeholder="Contoh: 081234567890" />
            <small>Gunakan nomor Indonesia yang aktif jika ingin mencantumkan kontak WhatsApp.</small>
          </label>
          <p className="tp-contact-note">Setelah kembali dari pembayaran, simpan nomor pesanan pada halaman status.</p>
        </div>
      </section>
      <section className="tp-step" aria-labelledby="step-payment">
        <div className="tp-step-head"><span className="tp-step-num" aria-hidden="true">4</span><div><h2 id="step-payment">Pembayaran</h2><p>Pilih salah satu cara bayar.</p></div></div>
        <div className="tp-step-body tp-payment-cards">
          <div className={`tp-payment-card${payment === "moccash" ? " is-selected" : ""}`}>
            <label className="tp-payment-option">
              <span><strong className="moccash-label"><MocCashMark /> MocCash</strong><small>Bayar dengan saldo akun.</small></span>
              <input type="radio" name="payment_method" value="moccash" checked={payment === "moccash"} onChange={() => setPayment("moccash")} disabled={!canUseWallet} />
            </label>
            {!canUseWallet && <p className="tp-payment-login">Harus login dan verifikasi email dulu. <Link href="/account?mode=login">Masuk akun</Link></p>}
          </div>
          <div className={`tp-payment-card${payment === gateway ? " is-selected" : ""}`}>
            <label className="tp-payment-option">
              <span><strong>{gateway === "doku" && <PaymentQrIcon />}{gateway === "doku" ? "QRIS" : onlineLabel}</strong><small>{gateway === "doku" ? "Bayar melalui halaman DOKU." : "Pilih metode dan penyedia di halaman pembayaran."}</small></span>
              <input type="radio" name="payment_method" value={gateway} checked={payment === gateway} onChange={() => setPayment(gateway)} required />
            </label>
            <p className="tp-payment-note">Ketersediaan metode mengikuti kanal pembayaran yang aktif.</p>
          </div>
          {gateway === "doku" && onlineLabel.includes("Virtual Account") && <div className={`tp-payment-card${payment === "doku_va" ? " is-selected" : ""}`}><label className="tp-payment-option"><span><strong><PaymentVaIcon /> Virtual Account (Multiple Banks)</strong><small>BRI, BNI, Permata. BCA dan Mandiri menunggu aktivasi DOKU. Biaya Rp4.500.</small></span><input type="radio" name="payment_method" value="doku_va" checked={payment === "doku_va"} onChange={() => setPayment("doku_va")} /></label></div>}
        </div>
      </section>
    </div>

    <aside className="tp-summary" aria-label="Ringkasan pesanan">
      <div className="tp-summary-head"><h2>Ringkasan pesanan</h2></div>
      <div className="tp-summary-body">
        <div className="tp-summary-item">
          <Image src={isValorant ? "/valorant-logo.jpg" : isFreeFire ? "/free fire.jpg" : game === "magic-chess-go-go" ? "/mcgg.webp" : "/logo-mlbb.png"} width={52} height={52} alt="" />
          <div><strong>{gameName}</strong><p>{current.name}</p></div>
        </div>
        <dl>
          <div><dt>Nominal</dt><dd>{current.name}</dd></div>
          <div><dt>Harga produk</dt><dd>{rupiah(current.price)}</dd></div>
          <div><dt>Pembayaran</dt><dd>{payment === "moccash" ? "MocCash" : payment === "doku_va" ? "Virtual Account" : onlineLabel}</dd></div>
          {validQuote && quote.discount > 0 && <div><dt>Potongan</dt><dd>-{rupiah(quote.discount)}</dd></div>}
          {fee > 0 && <div><dt>Biaya layanan QRIS</dt><dd>{rupiah(fee)}</dd></div>}
          {payment === "doku_va" && <div><dt>Biaya Virtual Account</dt><dd>{rupiah(4500)}</dd></div>}
          <div className="tp-summary-total"><dt>Total bayar</dt><dd aria-live="polite">{rupiah(subtotal + fee + (payment === "doku_va" ? 4500 : 0))}</dd></div>
        </dl>
        <div className="tp-promo"><label htmlFor="promo-code">Kode promo atau referral</label><div className="tp-promo-entry"><input id="promo-code" value={promoCode} maxLength={32} autoComplete="off" onChange={event => { quoteRequest.current++; setPromoCode(event.target.value.toUpperCase()); setQuote(null); }} placeholder="Masukkan kode" /><button type="button" onClick={() => checkCode(promoCode, selected)}>Terapkan</button></div>{quote && !quote.error && promoCode && <small role="status">Kode berlaku. Potongan sudah dihitung di atas.</small>}</div>
        {quote?.error && <p className="form-error" role="alert">{quote.error}</p>}
        <button className="tp-buy" type="submit" disabled={!checkoutOpen || (!!promoCode && !validQuote)}>{!checkoutOpen ? "Pembayaran belum dibuka" : promoCode && !validQuote ? "Periksa kode promo" : "Lanjutkan pembayaran"}</button>
        <p className="tp-summary-note">Periksa ID game dan total sebelum melanjutkan ke pembayaran.</p>
      </div>
    </aside>
  </form>;
}
