import { sendAccountEmail } from "../src/lib/account-email.ts";

const recipient = process.argv[2];
if (!recipient || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(recipient)) throw new Error("Alamat tujuan tidak valid");
await sendAccountEmail(recipient, "Uji email Mocca Topup", "/account");
console.log("Email uji diterima oleh API pengirim. Periksa kotak masuk tujuan.");
