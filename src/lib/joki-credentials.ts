import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

type Credentials = { loginIdentifier: string; password: string };

function key() {
  const value = process.env.JOKI_CREDENTIALS_KEY;
  if (!value || !/^[a-f0-9]{64}$/i.test(value)) throw new Error("JOKI_CREDENTIALS_KEY belum diatur");
  return Buffer.from(value, "hex");
}

export function encryptJokiCredentials(requestId: string, credentials: Credentials) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), nonce);
  cipher.setAAD(Buffer.from(requestId));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(credentials), "utf8"), cipher.final()]);
  return { nonce, ciphertext, authTag: cipher.getAuthTag() };
}

export function decryptJokiCredentials(requestId: string, record: { nonce: Buffer; ciphertext: Buffer; auth_tag: Buffer }): Credentials {
  const decipher = createDecipheriv("aes-256-gcm", key(), record.nonce);
  decipher.setAAD(Buffer.from(requestId));
  decipher.setAuthTag(record.auth_tag);
  return JSON.parse(Buffer.concat([decipher.update(record.ciphertext), decipher.final()]).toString("utf8")) as Credentials;
}
