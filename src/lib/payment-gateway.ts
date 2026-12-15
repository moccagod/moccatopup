export type OnlineGateway = "midtrans" | "doku";

export function onlineGateway(): OnlineGateway {
  return process.env.PAYMENT_GATEWAY === "doku" ? "doku" : "midtrans";
}

export function gatewayReady() {
  return onlineGateway() === "doku"
    ? !!process.env.DOKU_CLIENT_ID && !!process.env.DOKU_SECRET_KEY
    : !!process.env.MIDTRANS_SERVER_KEY && !!process.env.MIDTRANS_SIGNATURE_KEY;
}

export function onlinePaymentLabel() {
  if (onlineGateway() === "midtrans") return "QRIS, E-Wallet, Virtual Account";
  const methods = process.env.DOKU_PAYMENT_METHODS?.split(",").map(value => value.trim()) ?? ["QRIS"];
  if (methods.length === 1 && methods[0] === "QRIS") return "QRIS";
  const labels = [methods.includes("QRIS") && "QRIS", methods.some(value => value.startsWith("EMONEY_")) && "E-Wallet", methods.some(value => value.startsWith("VIRTUAL_ACCOUNT_")) && "Virtual Account"].filter(Boolean);
  return labels.length ? labels.join(", ") : "QRIS, E-Wallet, Virtual Account";
}

export function allowedCheckoutUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    return ["app.midtrans.com", "app.sandbox.midtrans.com", "jokul.doku.com", "checkout.doku.com", "sandbox.doku.com", "jokul-sandbox.doku.com"].includes(url.hostname) ? value : null;
  } catch { return null; }
}
