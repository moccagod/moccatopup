"use server";
import { redirect } from "next/navigation";
import { sendAccountEmail } from "@/lib/account-email";
import { changeUserPassword, currentUser, issueVerificationToken, loginUser, logoutUser, registerUser, requestPasswordReset, resetUserPassword, updateUserProfile, verifyUserEmail } from "@/lib/user-account";
import { logEvent } from "@/lib/log";

export async function register(form: FormData) {
  if (!process.env.RESEND_API_KEY || !process.env.ACCOUNT_EMAIL_FROM) redirect("/account?mode=register&error=unavailable");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (password !== String(form.get("confirm_password") ?? "")) redirect("/account?mode=register&error=match");
  const result = await registerUser(email, password, String(form.get("name") ?? ""), String(form.get("phone") ?? ""));
  if (!result.ok) redirect(`/account?mode=register&error=${result.reason}`);
  try { await sendAccountEmail(email, "Verifikasi email Mocca Topup", `/account?mode=verify&token=${result.verificationToken}`); }
  catch { logEvent("error", "account_email_failed", { route: "/account" }); redirect("/account?mode=register&error=email"); }
  redirect("/account?mode=login&registered=1");
}

export async function login(form: FormData) {
  const ok = await loginUser(String(form.get("email") ?? ""), String(form.get("password") ?? ""));
  if (!ok) redirect("/account?mode=login&error=1");
  redirect("/account");
}

export async function logout() { await logoutUser(); redirect("/account?mode=login"); }

export async function requestReset(form: FormData) {
  if (!process.env.RESEND_API_KEY || !process.env.ACCOUNT_EMAIL_FROM) redirect("/account?mode=forgot&error=unavailable");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const token = await requestPasswordReset(email);
  if (token) {
    try { await sendAccountEmail(email, "Atur ulang kata sandi Mocca Topup", `/account?mode=reset&token=${token}`); }
    catch { logEvent("error", "account_email_failed", { route: "/account" }); }
  }
  redirect("/account?mode=forgot&sent=1");
}

export async function resetPassword(form: FormData) {
  const ok = await resetUserPassword(String(form.get("token") ?? ""), String(form.get("password") ?? ""));
  if (!ok) redirect("/account?mode=forgot&error=expired");
  redirect("/account?mode=login&reset=1");
}

export async function verifyEmail(token: string) { return verifyUserEmail(token); }

export async function saveProfile(form: FormData) {
  const user = await currentUser();
  if (!user) redirect("/account?mode=login");
  const ok = await updateUserProfile(user.id, String(form.get("display_name") ?? ""));
  redirect(ok ? "/account?profile=1" : "/account?error=profile");
}

export async function changePassword(form: FormData) {
  const user = await currentUser();
  if (!user) redirect("/account?mode=login");
  const ok = await changeUserPassword(user.id, String(form.get("current_password") ?? ""), String(form.get("new_password") ?? ""));
  if (!ok) redirect("/account?error=password");
  await logoutUser();
  redirect("/account?mode=login&reset=1");
}

export async function resendVerification() {
  if (!process.env.RESEND_API_KEY || !process.env.ACCOUNT_EMAIL_FROM) redirect("/account?verification=unavailable");
  const user = await currentUser();
  if (!user || user.email_verified_at) redirect("/account");
  const token = await issueVerificationToken(user.id);
  if (token) {
    try { await sendAccountEmail(user.email, "Verifikasi email Mocca Topup", `/account?mode=verify&token=${token}`); }
    catch { logEvent("error", "account_email_failed", { route: "/account" }); }
  }
  redirect("/account?verification=sent");
}
