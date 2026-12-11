"use client";

import Image from "next/image";
import { useState } from "react";
import { createOrder } from "@/app/topup/actions";

type Choice = { id: string; name: string; price: number };
const rupiah = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);

export default function CheckoutForm({ variants, error }: { variants: Choice[]; error: boolean }) {
  const [selected, setSelected] = useState(variants[0].id);
  const current = variants.find((variant) => variant.id === selected) ?? variants[0];

  return <form id="ml-checkout" action={createOrder} className="tp-layout">
    <input type="hidden" name="quoted_price" value={current.price} />
    <div className="tp-steps">
      {error && <p className="form-error" role="alert">Data atau harga berubah. Periksa kembali pilihan dan ID game.</p>}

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
          <div><h2 id="step-contact">Kontak</h2><p>Email boleh dikosongkan.</p></div>
        </div>
        <div className="tp-step-body tp-contact">
          <label className="tp-field" htmlFor="email">Email (opsional)
            <input id="email" name="email" type="email" maxLength={254} autoComplete="email" placeholder="nama@email.com" />
          </label>
          <p className="tp-contact-note">Nomor pesanan dan kode akses akan muncul setelah pesanan dibuat. Simpan keduanya untuk mengecek status.</p>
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
          <div><dt>Pembayaran</dt><dd>Midtrans</dd></div>
          <div className="tp-summary-total"><dt>Total bayar</dt><dd aria-live="polite">{rupiah(current.price)}</dd></div>
        </dl>
        <button className="tp-buy" type="submit">Buat pesanan</button>
        <p className="tp-summary-note">Periksa ID game dan total sebelum melanjutkan ke pembayaran.</p>
      </div>
    </aside>
  </form>;
}
