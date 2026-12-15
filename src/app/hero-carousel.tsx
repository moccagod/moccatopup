"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const banners = [
  { src: "/banner/moccatopup.png", alt: "MoccaTopup, cepat, aman, terpercaya" },
  { src: "/banner/moccash.png", alt: "MocCash untuk topup digital" },
  { src: "/banner/bantuan.png", alt: "Butuh bantuan? Hubungi MoccaTopup" },
];

export default function HeroCarousel() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    const timer = window.setInterval(() => setActive(index => (index + 1) % banners.length), 6000);
    return () => window.clearInterval(timer);
  }, []);

  return <div className="home-carousel" aria-label="Banner MoccaTopup">
    {banners.map((banner, index) => <Image key={banner.src} className="home-carousel-image" src={banner.src} fill sizes="(max-width: 980px) 100vw, 60vw" alt={index === active ? banner.alt : ""} aria-hidden={index !== active} priority={index === 0} style={{ opacity: index === active ? 1 : 0 }} />)}
    <div className="home-carousel-controls" aria-label="Pilih banner">
      {banners.map((banner, index) => <button key={banner.src} type="button" aria-label={`Banner ${index + 1}: ${banner.alt}`} aria-current={index === active ? "true" : undefined} onClick={() => setActive(index)} />)}
    </div>
  </div>;
}
