"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { createOrder } from "@/app/topup/actions";

type Choice = { id: string; name: string; price: number };
const rupiah = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);

export default function CheckoutForm({ variants, error, balanceError, canUseWallet, requestKey }: { variants: Choice[]; error: boolean; balanceError: boolean; canUseWallet: boolean; requestKey: string }) {
  const [selected, setSelected] = useState(variants[0].id);
  const [payment, setPayment] = useState("midtrans");
  const current = variants.find((variant) => variant.id === selected) ?? variants[0];

  return <form id="ml-checkout" action={createOrder} className="tp-layout">
    <input type="hidden" name="quoted_price" value={current.price} />
    <input type="hidden" name="request_key" value={requestKey} />
    <div className="tp-steps">
      {error && <p className="form-error" role="alert">{balanceError ? "Saldo MocCash belum cukup. Isi saldo atau pilih QRIS, E-Wallet, Virtual Account." : "Data atau harga berubah. Periksa kembali pilihan dan ID game."}</p>}

      <section className="tp-step" aria-labelledby="step-account">
        <div className="tp-step-head">
          <span className="tp-step-num" aria-hidden="true">1</span>
          <div><h2 id="step-account">Data akun game</h2><p>Isi User ID dan Zone ID sesuai profil Mobile Legends.</p></div>
        </div>
        <div className="tp-step-body">
          <div className="tp-fields">
            <label className="tp-field" htmlFor="user_id">User ID
              <input id="user_id" name="user_id" inputMode="numeric" pattern="[0-9]{5,20}" maxLength={20} required autoComplete="off" placeholder="Contoh: 123456789" />
              <small>Angka ID akun, bukan nama pemain.</small>
            </label>
            <label className="tp-field" htmlFor="zone_id">Zone ID
              <input id="zone_id" name="zone_id" inputMode="numeric" pattern="[0-9]{3,10}" maxLength={10} required autoComplete="off" placeholder="Contoh: 1234" />
              <small>Angka dalam tanda kurung setelah User ID.</small>
            </label>
          </div>
          <details className="tp-help">
            <summary>Cara menemukan ID</summary>
            <p>Buka profil Mobile Legends. Salin User ID dan angka Zone ID di sampingnya, lalu periksa kembali sebelum membayar.</p>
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
            <legend className="sr-only">Nominal Mobile Legends</legend>
            <div className="tp-nominals">
              {variants.map((variant) => <label key={variant.id} className="tp-opt">
                <input type="radio" name="variant" value={variant.id} checked={selected === variant.id} onChange={() => setSelected(variant.id)} required />
                <span className="tp-opt-card">
                  <strong>{variant.name}</strong>
                  <small>{rupiah(variant.price)}</small>
                  <span className="tp-opt-check" aria-hidden="true">✓</span>
                </span>
              </label>)}
            </div>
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
          <p className="tp-contact-note">Setelah kembali dari pembayaran, simpan nomor pesanan dan kode akses pada halaman status.</p>
        </div>
      </section>
      <section className="tp-step" aria-labelledby="step-payment">
        <div className="tp-step-head"><span className="tp-step-num" aria-hidden="true">4</span><div><h2 id="step-payment">Pembayaran</h2><p>Pilih salah satu cara bayar.</p></div></div>
        <div className="tp-step-body tp-payment-cards">
          <div className={`tp-payment-card${payment === "moccash" ? " is-selected" : ""}`}>
            <label className="tp-payment-option">
              <span><strong>MocCash</strong><small>Bayar dengan saldo akun.</small></span>
              <input type="radio" name="payment_method" value="moccash" checked={payment === "moccash"} onChange={() => setPayment("moccash")} disabled={!canUseWallet} />
            </label>
            {!canUseWallet && <p className="tp-payment-login">Harus login dan verifikasi email dulu. <Link href="/account?mode=login">Masuk akun</Link></p>}
          </div>
          <div className={`tp-payment-card${payment === "midtrans" ? " is-selected" : ""}`}>
            <label className="tp-payment-option">
              <span><strong>QRIS, E-Wallet, Virtual Account</strong><small>Pilih metode dan penyedia di halaman pembayaran.</small></span>
              <input type="radio" name="payment_method" value="midtrans" checked={payment === "midtrans"} onChange={() => setPayment("midtrans")} required />
            </label>
            <p className="tp-payment-note">Ketersediaan metode mengikuti kanal pembayaran yang aktif.</p>
          </div>
        </div>
      </section>
    </div>

    <aside className="tp-summary" aria-label="Ringkasan pesanan">
      <div className="tp-summary-head"><h2>Ringkasan pesanan</h2></div>
      <div className="tp-summary-body">
        <div className="tp-summary-item">
          <Image src="/logo-mlbb.png" width={52} height={52} alt="" />
          <div><strong>Mobile Legends</strong><p>{current.name}</p></div>
        </div>
        <dl>
          <div><dt>Nominal</dt><dd>{current.name}</dd></div>
          <div><dt>Pembayaran</dt><dd>{payment === "moccash" ? "MocCash" : "QRIS, E-Wallet, Virtual Account"}</dd></div>
          <div className="tp-summary-total"><dt>Total bayar</dt><dd aria-live="polite">{rupiah(current.price)}</dd></div>
        </dl>
        <button className="tp-buy" type="submit">Lanjutkan pembayaran</button>
        <p className="tp-summary-note">Periksa ID game dan total sebelum melanjutkan ke pembayaran.</p>
      </div>
    </aside>
  </form>;
}
