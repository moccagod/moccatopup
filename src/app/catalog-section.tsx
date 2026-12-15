"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import "./catalog.css";

type CatalogItem = { name: string; publisher: string; image: string; href: string; price: string; available: boolean; category: "topup" | "joki" };

export default function CatalogSection({ items }: { items: CatalogItem[] }) {
  const [category, setCategory] = useState<"all" | "topup" | "joki">("all");
  const visible = items.filter(item => category === "all" || item.category === category);

  return <section id="produk" className="container section catalog-section" aria-labelledby="produk-title">
    <div className="catalog-heading">
      <span className="catalog-heading-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="5"/><path d="M7 12h5m-2.5-2.5v5M16 10.5h.01M18 13.5h.01"/></svg></span>
      <div><h2 id="produk-title">Pilih game atau layanan</h2><p>Pilih item dan nominal yang ingin kamu beli.</p></div>
    </div>
    <div className="catalog-toolbar">
      <div className="catalog-tabs" role="group" aria-label="Filter katalog">
        {([ ["all", "Semua", items.length], ["topup", "Game Top Up", items.filter(item => item.category === "topup").length], ["joki", "Jasa Joki", items.filter(item => item.category === "joki").length] ] as const).map(([value, label, count]) => <button key={value} type="button" className={category === value ? "catalog-tab is-active" : "catalog-tab"} aria-pressed={category === value} onClick={() => setCategory(value)}>{label}<span>{count}</span></button>)}
      </div>
      <span className="catalog-count" aria-live="polite">{visible.length} pilihan</span>
    </div>
    <div className="catalog-grid">
      {visible.map(item => {
        const content = <><span className="catalog-card-art"><Image src={item.image} width={320} height={320} alt="" sizes="(max-width: 520px) 45vw, (max-width: 900px) 30vw, 240px" /></span><span className="catalog-card-info"><strong>{item.name}</strong><span>{item.publisher}</span><span className="catalog-card-price">{item.available ? item.category === "joki" ? <b>Lihat layanan</b> : <>mulai <b>{item.price}</b></> : "Belum menerima pesanan"}</span></span></>;
        return item.available ? <Link className="catalog-card" href={item.href} key={item.name} aria-label={item.category === "joki" ? item.name : `${item.name}, mulai ${item.price}`}>{content}</Link> : <article className="catalog-card catalog-card-inactive" key={item.name}>{content}</article>;
      })}
    </div>
  </section>;
}
