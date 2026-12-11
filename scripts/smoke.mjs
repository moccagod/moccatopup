const base = process.env.APP_URL ?? "http://localhost:3000";
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
if (!email || !password) throw new Error("ADMIN_EMAIL dan ADMIN_PASSWORD diperlukan");

function actionName(html) {
  const match = html.match(/name="(\$ACTION_ID_[^"]+)"/);
  if (!match) throw new Error("Form server action tidak ditemukan");
  return match[1];
}

const home = await fetch(base);
if (home.status !== 200 || !(await home.text()).includes("Mobile Legends")) throw new Error("Beranda gagal");

const health = await fetch(`${base}/api/health`);
if (health.status !== 200 || (await health.json()).status !== "ok") throw new Error("Health database gagal");

const gated = await fetch(`${base}/admin`, { redirect: "manual" });
if (gated.status !== 307 || gated.headers.get("location") !== "/admin/login") throw new Error("Admin tidak terlindungi");

const loginPage = await fetch(`${base}/admin/login`);
const loginForm = new FormData();
loginForm.set(actionName(await loginPage.text()), "");
loginForm.set("email", email);
loginForm.set("password", password);
const login = await fetch(`${base}/admin/login`, { method: "POST", body: loginForm, headers: { origin: base }, redirect: "manual" });
const cookie = login.headers.get("set-cookie")?.split(";")[0];
if (login.status !== 303 || !cookie?.startsWith("mocca_admin_session=")) throw new Error(`Login gagal: HTTP ${login.status}`);

const dashboard = await fetch(`${base}/admin`, { headers: { cookie } });
const dashboardHtml = await dashboard.text();
if (dashboard.status !== 200 || !dashboardHtml.includes(email)) throw new Error("Dashboard admin gagal");

const logoutForm = new FormData();
logoutForm.set(actionName(dashboardHtml), "");
const logout = await fetch(`${base}/admin`, { method: "POST", body: logoutForm, headers: { cookie, origin: base }, redirect: "manual" });
if (logout.status !== 303 || logout.headers.get("location") !== "/admin/login") throw new Error("Logout gagal");
const revoked = await fetch(`${base}/admin`, { headers: { cookie }, redirect: "manual" });
if (revoked.status !== 307) throw new Error("Sesi lama masih berlaku setelah logout");

console.info("Smoke test lulus: beranda, health, proteksi admin, login, dashboard, logout");
