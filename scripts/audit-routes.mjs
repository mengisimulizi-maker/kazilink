/**
 * COMPLETENESS AUDIT — verifies every page and every dashboard tab exists
 * and responds correctly for the right roles. Usage: node scripts/audit-routes.mjs [baseUrl]
 */
const BASE = process.argv[2] ?? "http://localhost:3000";
let pass = 0, fail = 0;
const check = (name, cond, extra = "") => {
  if (cond) { pass++; console.log(`PASS  ${name}`); }
  else { fail++; console.log(`FAIL  ${name} ${extra}`); }
};

function newJar() {
  const cookies = {};
  return {
    header: () => Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; "),
    get: (n) => cookies[n],
    save(res) {
      for (const c of res.headers.getSetCookie?.() ?? []) {
        const pair = c.split(";")[0];
        const i = pair.indexOf("=");
        cookies[pair.slice(0, i)] = pair.slice(i + 1);
      }
    },
  };
}

async function req(jar, path, { method = "GET", body } = {}) {
  const headers = { Cookie: jar.header() };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const csrf = jar.get("kazi_csrf");
  if (csrf && method !== "GET") headers["x-csrf-token"] = csrf;
  const res = await fetch(BASE + path, {
    method, headers, redirect: "manual",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  jar.save(res);
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, location: res.headers.get("location") ?? "" };
}

const anon = newJar();

/* ------------------------- Public pages ------------------------- */
console.log("── Public pages ──");
const publicPages = [
  ["/", "Homepage"],
  ["/jobs", "Jobs listing"],
  ["/about", "About us"],
  ["/contact", "Contact us"],
  ["/faq", "FAQ"],
  ["/pricing", "Pricing / membership"],
  ["/privacy", "Privacy policy"],
  ["/terms", "Terms & conditions"],
  ["/refunds", "Refund policy"],
  ["/login", "Login"],
  ["/register", "Register (seeker)"],
  ["/register?type=employer", "Register (employer)"],
  ["/forgot-password", "Forgot password"],
  ["/reset-password", "Reset password"],
  ["/verify-email", "Email verification"],
  ["/sitemap.xml", "XML sitemap"],
  ["/robots.txt", "robots.txt"],
  ["/api/health", "Health endpoint"],
];
for (const [path, name] of publicPages) {
  const r = await req(anon, path);
  check(`${name} (${path})`, r.status === 200, `got ${r.status}`);
}
const jobs = await req(anon, "/api/jobs");
const slug = jobs.data?.jobs?.[0]?.slug;
const detail = await req(anon, `/jobs/${slug}`);
check("Job detail page (SEO)", detail.status === 200 && String(detail.data).includes("application/ld+json"));
const notFound = await req(anon, "/jobs/this-job-does-not-exist");
check("Unknown job → 404", notFound.status === 404, `got ${notFound.status}`);

/* --------------------- Auth guards (anonymous) --------------------- */
console.log("── Dashboard guards (anonymous) ──");
for (const p of ["/dashboard", "/employer", "/admin"]) {
  const r = await req(anon, p);
  check(`${p} redirects to login`, r.status === 307 && r.location.includes("/login"), `got ${r.status} ${r.location}`);
}

/* ------------------------- Seeker workspace ------------------------- */
console.log("── Seeker dashboard ──");
const seeker = newJar();
await req(seeker, "/api/auth/login", { method: "POST", body: { email: "amina@demo.co.tz", password: "Demo@2026!" } });
{
  const page = await req(seeker, "/dashboard");
  check("Seeker dashboard page", page.status === 200);
  const tabs = [
    ["overview", "/api/seeker?view=overview"],
    ["jobs", "/api/jobs"],
    ["applications", "/api/seeker?view=applications"],
    ["saved", "/api/seeker?view=saved"],
    ["profile", "/api/seeker?view=profile"],
    ["notifications", "/api/notifications"],
    ["membership", "/api/payments"],
  ];
  for (const [name, api] of tabs) {
    const r = await req(seeker, api);
    check(`Seeker tab: ${name}`, r.status === 200, `got ${r.status}`);
  }
  const pays = await req(seeker, "/api/payments");
  const ref = pays.data?.payments?.[0]?.reference ?? "KZL-000000000000";
  const pay = await req(seeker, `/payment/result?ref=${ref}`);
  check("Payment result page", pay.status === 200);
  const checkout = await req(seeker, `/pay/${ref}`);
  check("Checkout page", checkout.status === 200);
  const wrong1 = await req(seeker, "/employer");
  const wrong2 = await req(seeker, "/admin");
  check("Seeker blocked from employer/admin", wrong1.status === 307 && wrong2.status === 307);
}

/* ------------------------ Employer workspace ------------------------ */
console.log("── Employer dashboard ──");
const employer = newJar();
await req(employer, "/api/auth/login", { method: "POST", body: { email: "hr@serengetilogistics.co.tz", password: "Employer@2026!" } });
{
  const page = await req(employer, "/employer");
  check("Employer dashboard page", page.status === 200);
  const tabs = [
    ["overview", "/api/employer"],
    ["jobs", "/api/employer/jobs"],
    ["post (form data)", "/api/employer/jobs"],
    ["applications", "/api/employer/applications"],
    ["company", "/api/employer?view=profile"],
  ];
  for (const [name, api] of tabs) {
    const r = await req(employer, api);
    check(`Employer tab: ${name}`, r.status === 200, `got ${r.status}`);
  }
  const wrong = await req(employer, "/admin");
  check("Employer blocked from admin", wrong.status === 307);
}

/* ------------------------- Admin workspace ------------------------- */
console.log("── Admin dashboard ──");
const admin = newJar();
await req(admin, "/api/auth/login", { method: "POST", body: { email: "admin@kazilink.co.tz", password: "Admin@2026!" } });
{
  const page = await req(admin, "/admin");
  check("Admin dashboard page", page.status === 200);
  const tabs = [
    ["overview", "/api/admin?view=overview"],
    ["users", "/api/admin/users"],
    ["employers", "/api/admin/employers"],
    ["jobs", "/api/admin/jobs"],
    ["payments", "/api/admin/payments"],
    ["content", "/api/admin/content"],
    ["settings", "/api/admin/settings"],
    ["audit log", "/api/admin?view=audit"],
    ["email outbox", "/api/admin?view=emails"],
    ["payments export", "/api/admin?view=export&type=payments"],
    ["users export", "/api/admin?view=export&type=users"],
  ];
  for (const [name, api] of tabs) {
    const r = await req(admin, api);
    check(`Admin tab: ${name}`, r.status === 200, `got ${r.status}`);
  }
}

console.log(`\n${pass} passed, ${fail} failed — ${pass + fail} total checks`);
process.exit(fail > 0 ? 1 : 0);