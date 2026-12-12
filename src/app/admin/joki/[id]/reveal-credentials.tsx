"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { revealJokiCredentials, type RevealState } from "../actions";

function RevealButton() {
  const { pending } = useFormStatus();
  return <button className="button" type="submit" disabled={pending}>{pending ? "Membuka..." : "Buka data login"}</button>;
}

export default function RevealCredentials({ id }: { id: string }) {
  const [state, action] = useActionState<RevealState, FormData>(revealJokiCredentials, { loginIdentifier: "", password: "", error: "" });
  const [hidden, setHidden] = useState(false);
  return <section className="admin-form-section"><h2>Data login game</h2><p className="muted">Akses dicatat di audit. Gunakan hanya untuk pesanan ini, lalu tandai selesai agar data login dihapus.</p><form action={action}><input type="hidden" name="id" value={id} /><RevealButton /></form>{state.error && <p className="form-error" role="alert">{state.error}</p>}{state.password && <div className="joki-credentials"><button type="button" className="text-button" onClick={() => setHidden(!hidden)}>{hidden ? "Tampilkan kembali" : "Sembunyikan"}</button>{!hidden && <><p><strong>ID login:</strong> <span>{state.loginIdentifier}</span></p><p><strong>Sandi:</strong> <span>{state.password}</span></p></>}</div>}</section>;
}
