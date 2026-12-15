"use client";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const messages: Record<string, string> = {
  promo: "Kode promo berhasil disimpan.", reseller: "Data reseller berhasil diperbarui.", reseller_added: "Reseller berhasil ditambahkan.", reseller_removed: "Reseller dihapus dari daftar aktif.", rule: "Aturan diskon dan komisi berhasil disimpan.", withdrawal: "Pengajuan pencairan berhasil diproses.", wallet: "Pengaturan MocCash berhasil disimpan.", catalog: "Data katalog berhasil diperbarui.", joki: "Data joki berhasil diperbarui.", banner: "Banner berhasil disimpan.", announcement: "Pengumuman berhasil disimpan.", order: "Catatan pesanan berhasil disimpan.", profile: "Profil berhasil disimpan.", code: "Kode referral berhasil diperbarui.", submitted: "Pengajuan pencairan berhasil dikirim.", reset: "Kata sandi berhasil diperbarui.", verified: "Email berhasil diverifikasi.", registered: "Akun berhasil dibuat. Silakan masuk setelah verifikasi email.",
};

export default function ActionNotice() {
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const pathname = usePathname();
  const search = useSearchParams();
  useEffect(() => {
    const url = new URL(window.location.href);
    if (pathname === "/account/reseller" && url.searchParams.has("error")) {
      const error = url.searchParams.get("error");
      setIsError(true);
      setMessage(error === "balance" ? "Saldo MocCash tidak cukup untuk nominal pencairan." : error === "code" ? "Kode referral tidak valid atau sudah dipakai." : "Periksa kembali data pencairan.");
      url.searchParams.delete("error");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      const timer = window.setTimeout(() => setMessage(""), 5500);
      return () => window.clearTimeout(timer);
    }
    const key = url.searchParams.get("notice") || (url.searchParams.has("profile") ? "profile" : "") || (url.searchParams.has("code_saved") ? "code" : "") || (url.searchParams.has("submitted") ? "submitted" : "") || (url.searchParams.has("reset") ? "reset" : "") || (url.searchParams.has("verified") ? "verified" : "") || (url.searchParams.has("registered") ? "registered" : "");
    if (!messages[key]) return;
    setIsError(false);
    setMessage(messages[key]);
    url.searchParams.delete("notice"); url.searchParams.delete("profile"); url.searchParams.delete("code_saved"); url.searchParams.delete("submitted"); url.searchParams.delete("reset"); url.searchParams.delete("verified"); url.searchParams.delete("registered");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    const timer = window.setTimeout(() => setMessage(""), 5500);
    return () => window.clearTimeout(timer);
  }, [pathname, search]);
  if (!message) return null;
  return <div className={`action-notice${isError ? " action-notice-error" : ""}`} role={isError ? "alert" : "status"}><span className="action-notice-mark" aria-hidden="true">{isError ? "!" : "✓"}</span><div><strong>{isError ? "Pengajuan belum berhasil" : "Berhasil"}</strong><p>{message}</p></div><button type="button" onClick={() => setMessage("")} aria-label="Tutup notifikasi">×</button></div>;
}
