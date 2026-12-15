"use client";

import { useState } from "react";

type Props = { id: string; name: string; autoComplete: string; placeholder?: string };

export default function PasswordField({ id, name, autoComplete, placeholder }: Props) {
  const [visible, setVisible] = useState(false);
  return <span className="auth-password-wrap"><input id={id} name={name} type={visible ? "text" : "password"} autoComplete={autoComplete} placeholder={placeholder} minLength={name === "password" || name === "confirm_password" ? 8 : undefined} maxLength={1024} required /><button type="button" className="auth-eye" onClick={() => setVisible(value => !value)} aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} aria-pressed={visible}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>{visible && <path d="M3 21 21 3"/>}</svg></button></span>;
}
