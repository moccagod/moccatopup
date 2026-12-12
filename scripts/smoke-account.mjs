import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "pg";

const jar = new Map();
globalThis.__moccaTestCookies = {
  get(name) { const value = jar.get(name); return value ? { value } : undefined; },
  set(name, value) { jar.set(name, value); },
  delete(name) { jar.delete(name); },
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers") return { url: "data:text/javascript,export%20async%20function%20cookies()%7Breturn%20globalThis.__moccaTestCookies%7D", shortCircuit: true };
    if (specifier.startsWith("@/")) return { url: pathToFileURL(resolve("src", specifier.slice(2) + ".ts")).href, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

const account = await import("../src/lib/user-account.ts");
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const email = `${randomUUID()}@example.test`;
const original = "Test123!";
const replacement = "Reset123!";
const changed = "Change1!";
let userId;
try {
  if ((await account.registerUser(email, "Short7!")).ok) throw new Error("Seven-character password accepted");
  const registered = await account.registerUser(email, original);
  if (!registered.ok) throw new Error("Registration failed");
  userId = registered.userId;
  if (await account.verifyUserEmail("invalid")) throw new Error("Invalid verification accepted");
  if (!await account.verifyUserEmail(registered.verificationToken)) throw new Error("Verification failed");
  if (await account.verifyUserEmail(registered.verificationToken)) throw new Error("Verification token reused");
  if (!await account.loginUser(email, original)) throw new Error("Login failed");
  if ((await account.currentUser())?.id !== userId) throw new Error("Session missing");
  const resetToken = await account.requestPasswordReset(email);
  if (resetToken && await account.resetUserPassword(resetToken, "Short7!")) throw new Error("Seven-character reset password accepted");
  if (!resetToken || !await account.resetUserPassword(resetToken, replacement)) throw new Error("Password reset failed");
  if (await account.resetUserPassword(resetToken, replacement)) throw new Error("Reset token reused");
  if (await account.currentUser()) throw new Error("Old session survived password reset");
  if (await account.loginUser(email, original)) throw new Error("Old password accepted");
  if (!await account.loginUser(email, replacement)) throw new Error("New password rejected");
  if (await account.changeUserPassword(userId, replacement, "Short7!")) throw new Error("Seven-character new password accepted");
  if (!await account.changeUserPassword(userId, replacement, changed)) throw new Error("Eight-character password change failed");
  if (await account.currentUser()) throw new Error("Old session survived password change");
  if (!await account.loginUser(email, changed)) throw new Error("Changed password rejected");
  await account.logoutUser();
  if (await account.currentUser()) throw new Error("Logout failed");
  console.log("Account smoke test passed: eight-character registration, reset and change; seven-character rejection; session revocation");
} finally {
  if (userId) {
    await client.query("DELETE FROM wallet_accounts WHERE user_id=$1", [userId]);
    await client.query("DELETE FROM users WHERE id=$1", [userId]);
  }
  await client.query("DELETE FROM user_login_attempts WHERE email=$1", [email]);
  await client.end();
}
