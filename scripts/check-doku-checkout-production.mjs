import { randomBytes } from "node:crypto";

if (!process.env.DOKU_CLIENT_ID || !process.env.DOKU_SECRET_KEY) throw new Error("Kredensial DOKU belum diatur");
process.env.DOKU_IS_PRODUCTION = "true";
const { createDokuCheckoutSession } = await import("../src/lib/doku.ts");
const invoice = `MC-${randomBytes(8).toString("hex").toUpperCase()}`;
const amount = Number(process.argv.find(arg => arg.startsWith("--amount="))?.slice(9) ?? "10000");
const session = await createDokuCheckoutSession(invoice, amount, "https://moccatopup.com/order");
console.log(`DOKU Production checkout created: host ${new URL(session.url).hostname}; invoice is synthetic and unpaid`);
console.log(`Invoice amount: Rp${amount}`);
console.log(`DOKU channels: ${session.methods.join(", ") || "not listed"}`);
