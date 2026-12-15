"use client";
import { useRef } from "react";

export default function InviteModal({ action }: { action: (form: FormData) => Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <><button className="button" type="button" onClick={() => dialog.current?.showModal()}>Tambah reseller</button><dialog ref={dialog} className="admin-modal" aria-labelledby="invite-title" onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}><div className="admin-modal-head"><div><p className="eyebrow">Mitra</p><h2 id="invite-title">Tambah reseller</h2></div><button type="button" className="admin-modal-close" onClick={() => dialog.current?.close()} aria-label="Tutup">×</button></div><form action={action} className="admin-modal-form"><p>Undang akun yang emailnya sudah terverifikasi. Reseller dapat mengatur kode referral sendiri.</p><label>Email akun<input name="email" type="email" maxLength={254} required /></label><div className="admin-modal-actions"><button type="button" onClick={() => dialog.current?.close()}>Batal</button><button className="button">Tambah reseller</button></div></form></dialog></>;
}
