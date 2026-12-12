export async function sendAccountEmail(to: string, subject: string, path: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ACCOUNT_EMAIL_FROM;
  const appUrl = process.env.APP_URL;
  if (!apiKey || !from || !appUrl) throw new Error("Account email is not configured");
  const url = new URL(path, appUrl);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, text: `${subject}\n\nBuka tautan ini: ${url.toString()}\n\nJika Anda tidak meminta email ini, abaikan saja.` }),
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Account email HTTP ${response.status}`);
}
