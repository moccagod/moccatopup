"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function StatusRefresh() {
  const router = useRouter();

  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), 15000);
    return () => window.clearInterval(timer);
  }, [router]);

  return <p className="field-help">Status diperbarui otomatis setiap 15 detik.</p>;
}
