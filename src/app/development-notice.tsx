"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { supportWhatsApp, whatsAppLink } from "@/lib/support";

export default function DevelopmentNotice() {
  const pathname = usePathname();
  const [open, setOpen] = useState(true);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!pathname.startsWith("/admin") && open) closeButton.current?.focus();
  }, [pathname, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (pathname.startsWith("/admin") || !open) return null;

  return <div className="development-notice-backdrop">
    <section className="development-notice" role="dialog" aria-modal="true" aria-labelledby="development-notice-title" aria-describedby="development-notice-description">
      <button ref={closeButton} className="development-notice-close" type="button" onClick={() => setOpen(false)} aria-label="Tutup pemberitahuan">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>
      </button>
      <span className="development-notice-label">PENGUMUMAN</span>
      <h2 id="development-notice-title">Mocca Topup masih dalam pengembangan</h2>
      <p id="development-notice-description">Saat ini transaksi belum dapat dilakukan melalui website. Untuk informasi lebih lanjut, hubungi kami lewat Instagram atau WhatsApp.</p>
      <div className="development-notice-links">
        <a href="https://www.instagram.com/moccatopup/" target="_blank" rel="noopener noreferrer" aria-label="Instagram Mocca Topup, buka di tab baru">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="18" cy="6" r="1" fill="currentColor" stroke="none"/></svg>
          Instagram
        </a>
        <a href={whatsAppLink(supportWhatsApp, "Halo Mocca Topup, saya ingin bertanya tentang website yang sedang dikembangkan.")} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp Mocca Topup, buka di tab baru">
          <svg viewBox="0 0 32 32" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true"><path d="M16 3.5a12.5 12.5 0 0 0-10.7 19L3.5 28.5l6.2-1.7A12.5 12.5 0 1 0 16 3.5Z"/><path d="M11.2 10.2c-.7-.4-1.5.2-1.7 1.2-.5 2.3 2.9 7.4 7.2 9.3 2.1.9 4.1.7 4.8-.4l.7-1.6-3.3-1.5-1.5 1.4c-2.4-1.1-4.1-2.8-5-5l1.3-1.5-1.5-2.8Z" fill="currentColor" stroke="none"/></svg>
          WhatsApp
        </a>
      </div>
    </section>
  </div>;
}
