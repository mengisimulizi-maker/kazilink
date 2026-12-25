/**
 * End-to-end smoke test against a running KaziLink server.
 * Usage: node scripts/smoke.mjs [baseUrl]
 * Exercises: auth, verification, RBAC, CSRF, one-time payment lifecycle,
 * webhook signature verification, applications, employer isolation,
 * admin moderation + alert fan-out, digests, exports, settings.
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

async function call(jar, path, { method = "GET", body, form, noCsrf = false, raw } = {}) {
  const headers = { Cookie: jar.header() };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const csrf = jar.get("kazi_csrf");
  if (csrf && method !== "GET" && !noCsrf) headers["x-csrf-token"] = csrf;
  if (raw?.headers) Object.assign(headers, raw.headers);
  const res = await fetch(BASE + path, {
    method, headers, redirect: "manual",
    body: form ?? (raw?.body ?? (body !== undefined ? JSON.stringify(body) : undefined)),
  });
  jar.save(res);
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, headers: res.headers };
}

const anon = newJar();

// 1. Health & public pages
{
  const r = await call(anon, "/api/health");
  check("health endpoint", r.status === 200 && r.data.ok === true);
  const home = await call(anon, "/");
  check("homepage renders", home.status === 200 && String(home.data).includes("KaziLink"));
  const jobs = await call(anon, "/api/jobs");
  check("public jobs API gated for anonymous", jobs.status === 200 && jobs.data.jobs.length > 0 && jobs.data.jobs.every((j) => j.gated));
  const detail = await call(anon, `/api/jobs/${jobs.data.jobs[0].slug}`);
  check("public job detail gated", detail.status === 200 && detail.data.job.gated === true && detail.data.job.responsibilities === "");
  const sitemap = await call(anon, "/sitemap.xml");
  check("sitemap includes jobs", sitemap.status === 200 && String(sitemap.data).includes("/jobs/"));
  const unauth = await call(anon, "/api/seeker?view=overview");
  check("dashboard API requires auth", unauth.status === 401);
}

// 2. Registration + verification + RBAC/CSRF negatives
const seeker = newJar();
const email = `smoke-${Date.now()}@test.co.tz`;
let firstJob;
{
  const bad = await call(seeker, "/api/auth/register", { method: "POST", body: { fullName: "Smoke Tester", email, phone: "+255712345678", password: "short", confirmPassword: "short", location: "Dar", role: "seeker" } });
  check("weak password rejected", bad.status === 400);
  const reg = await call(seeker, "/api/auth/register", { method: "POST", body: { fullName: "Smoke Tester", email, phone: "+255712345678", password: "Smoke@2026!", confirmPassword: "Smoke@2026!", location: "Dar es Salaam", role: "seeker" } });
  check("register seeker", reg.status === 200 && reg.data.ok && reg.data.devVerificationUrl, JSON.stringify(reg.data));
  const dup = await call(anon, "/api/auth/register", { method: "POST", body: { fullName: "Smoke Tester", email, phone: "+255712345678", password: "Smoke@2026!", confirmPassword: "Smoke@2026!", location: "Dar", role: "seeker" } });
  check("duplicate email rejected", dup.status === 409);
  const token = new URL(reg.data.devVerificationUrl, BASE).searchParams.get("token");
  const ver = await call(seeker, "/api/auth/verify", { method: "POST", body: { token } });
  check("email verification", ver.status === 200);
  const me = await call(seeker, "/api/auth/me");
  check("session + verified flag", me.status === 200 && me.data.user.emailVerified === true && me.data.user.membershipActive === false);
  const csrfNeg = await call(seeker, "/api/seeker/actions", { method: "POST", body: { action: "save", jobId: 1 }, noCsrf: true });
  check("CSRF token enforced", csrfNeg.status === 403);
  const rbac = await call(seeker, "/api/admin?view=overview");
  check("seeker blocked from admin API", rbac.status === 403);
  const jobs = await call(seeker, "/api/jobs");
  // Pick a job owned by the employer account used later in the suite,
  // regardless of catalog ordering/featured rotation.
  firstJob = jobs.data.jobs.find((j) => j.companyName === "Serengeti Logistics Ltd") ?? jobs.data.jobs[0];
  const earlyApply = await call(seeker, "/api/seeker/actions", { method: "POST", body: { action: "apply", jobId: firstJob.id, cvFileId: 1 } });
  check("apply blocked before payment", earlyApply.status === 403);
  const badLogin = await call(newJar(), "/api/auth/login", { method: "POST", body: { email, password: "WrongPass123" } });
  check("wrong password rejected", badLogin.status === 401);
}

// 3. One-time payment lifecycle
let reference;
{
  const cfg = await call(seeker, "/api/payments");
  check("payment config exposes fee + methods", cfg.status === 200 && cfg.data.config.fee >= 100 && cfg.data.config.methods.length === 4);
  const create = await call(seeker, "/api/payments", { method: "POST", body: { method: "mpesa", phone: "+255712345678" } });
  check("create sandbox payment", create.status === 200 && create.data.checkoutUrl?.startsWith("/pay/"), JSON.stringify(create.data));
  reference = create.data.reference;
  const pending = await call(seeker, `/api/payments/${reference}`);
  check("payment pending before verification", pending.data.payment.status === "pending");
  const fakeWebhook = await call(anon, "/api/payments/webhook", { method: "POST", raw: { body: JSON.stringify({ reference, status: "success", amount: 15000 }), headers: { "Content-Type": "application/json", "x-webhook-signature": "deadbeef" } } });
  check("unsigned/forged webhook rejected", fakeWebhook.status === 401);
  const done = await call(seeker, "/api/payments/sandbox", { method: "POST", body: { reference, outcome: "success" } });
  check("sandbox gateway verifies via signed pipeline", done.status === 200 && done.data.status === "success");
  const again = await call(seeker, "/api/payments/sandbox", { method: "POST", body: { reference, outcome: "success" } });
  check("duplicate callback prevented", again.status === 409);
  const me = await call(seeker, "/api/auth/me");
  check("membership auto-activated server-side", me.data.user.membershipActive === true);
  const payAgain = await call(seeker, "/api/payments", { method: "POST", body: { method: "mpesa", phone: "+255712345678" } });
  check("second purchase blocked (one-time only)", payAgain.status === 409);
  const jobs = await call(seeker, "/api/jobs");
  check("jobs unlocked for member", jobs.data.member === true && jobs.data.jobs.every((j) => !j.gated));
}

// 4. CV upload + apply + save
let applicationId;
{
  const pdf = new Blob([Buffer.from("%PDF-1.4\n% smoke test cv\n%%EOF")], { type: "application/pdf" });
  const form = new FormData();
  form.append("kind", "cv");
  form.append("file", pdf, "smoke-cv.pdf");
  const up = await call(seeker, "/api/files", { method: "POST", form });
  check("CV upload (PDF)", up.status === 200 && up.data.file.id > 0, JSON.stringify(up.data));
  const evil = new FormData();
  evil.append("kind", "cv");
  evil.append("file", new Blob([Buffer.from("MZ exe bytes")], { type: "application/pdf" }), "evil.pdf");
  const badUp = await call(seeker, "/api/files", { method: "POST", form: evil });
  check("magic-byte validation rejects fake PDF", badUp.status === 400);
  const apply = await call(seeker, "/api/seeker/actions", { method: "POST", body: { action: "apply", jobId: firstJob.id, cvFileId: up.data.file.id, note: "Smoke test application" } });
  check("apply with CV", apply.status === 200, JSON.stringify(apply.data));
  applicationId = apply.data.applicationId;
  const dup = await call(seeker, "/api/seeker/actions", { method: "POST", body: { action: "apply", jobId: firstJob.id, cvFileId: up.data.file.id } });
  check("duplicate application prevented", dup.status === 409);
  const save = await call(seeker, "/api/seeker/actions", { method: "POST", body: { action: "save", jobId: firstJob.id } });
  check("save job", save.status === 200 && save.data.saved === true);
  const overview = await call(seeker, "/api/seeker?view=overview");
  check("overview stats live", overview.data.stats.applications >= 1 && overview.data.stats.saved >= 1);
}

// 5. Employer workflow + isolation
const employer = newJar();
const employer2 = newJar();
{
  const login = await call(employer, "/api/auth/login", { method: "POST", body: { email: "hr@serengetilogistics.co.tz", password: "Employer@2026!" } });
  check("employer login", login.status === 200 && login.data.redirect === "/employer");
  const apps = await call(employer, "/api/employer/applications");
  const mine = apps.data.applications.find((a) => a.id === applicationId);
  check("employer sees new applicant", !!mine);
  const cv = await call(employer, `/api/files/${mine.cvFileId}`);
  check("employer can download applicant CV", cv.status === 200);
  const upd = await call(employer, "/api/employer/applications", { method: "PATCH", body: { id: applicationId, status: "shortlisted", statusNote: "Smoke: great CV" } });
  check("employer updates status", upd.status === 200);
  await call(employer2, "/api/auth/login", { method: "POST", body: { email: "hr@kilicoffee.co.tz", password: "Employer@2026!" } });
  const other = await call(employer2, "/api/employer/applications");
  check("employer isolation (no cross-company data)", !other.data.applications.some((a) => a.id === applicationId));
  const crossUpd = await call(employer2, "/api/employer/applications", { method: "PATCH", body: { id: applicationId, status: "rejected" } });
  check("cross-company status change blocked", crossUpd.status === 404);
  const notifs = await call(seeker, "/api/notifications");
  check("seeker notified of shortlist", notifs.data.notifications.some((n) => n.type === "application" && n.title.toLowerCase().includes("shortlisted")));
}

// 6. Admin: moderation, fan-out, payments, settings, exports, cron
const admin = newJar();
{
  const login = await call(admin, "/api/auth/login", { method: "POST", body: { email: "admin@kazilink.co.tz", password: "Admin@2026!" } });
  check("admin login", login.status === 200 && login.data.redirect === "/admin");
  const ov = await call(admin, "/api/admin?view=overview");
  check("admin stats + revenue", ov.status === 200 && ov.data.stats.revenue >= 15000 && ov.data.stats.paidUsers >= 2, JSON.stringify(ov.data.stats));
  let pendingJobs = await call(admin, "/api/admin/jobs?status=pending");
  let target = pendingJobs.data.jobs[0];
  if (!target) {
    // Queue already cleared by a previous run — submit a fresh vacancy.
    const cats = await call(employer, "/api/employer/jobs");
    const created = await call(employer, "/api/employer/jobs", { method: "POST", body: {
      title: "Smoke Fanout Vacancy", categoryId: cats.data.categories[0].id, location: "Dar es Salaam",
      employmentType: "full_time", experienceLevel: "mid", educationLevel: "degree",
      skills: "Testing", description: "Vacancy created by the smoke suite to verify approval fan-out on repeat runs.",
      deadline: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10),
    } });
    target = created.data?.job;
  }
  check("pending job queue", !!target);
  const approve = await call(admin, "/api/admin/jobs", { method: "POST", body: { id: target?.id, action: "approve" } });
  check("approve & publish with alert fan-out", approve.status === 200 && approve.data.alerted >= 1, JSON.stringify(approve.data));
  const amina = newJar();
  await call(amina, "/api/auth/login", { method: "POST", body: { email: "amina@demo.co.tz", password: "Demo@2026!" } });
  const aNotifs = await call(amina, "/api/notifications");
  check("immediate member received job alert", aNotifs.data.notifications.some((n) => n.type === "job_alert" && n.title.includes(target.title)));
  const joseph = newJar();
  await call(joseph, "/api/auth/login", { method: "POST", body: { email: "joseph@demo.co.tz", password: "Demo@2026!" } });
  // joseph is unpaid — must NOT receive premium alerts
  const jNotifs = await call(joseph, "/api/notifications");
  check("unpaid user gets no premium job alerts", !jNotifs.data.notifications.some((n) => n.type === "job_alert"));
  const pays = await call(admin, "/api/admin/payments?status=success");
  check("payment monitoring", pays.data.payments.some((p) => p.reference === reference));
  const verifyAgain = await call(admin, "/api/admin/payments", { method: "POST", body: { id: pays.data.payments.find((p) => p.reference === reference).id, action: "verify" } });
  check("idempotent admin verify", verifyAgain.status === 200 && verifyAgain.data.already === true);
  const set = await call(admin, "/api/admin/settings", { method: "PUT", body: { settings: { access_fee: "20000" } } });
  check("fee configurable", set.status === 200 && set.data.settings.access_fee === "20000");
  await call(admin, "/api/admin/settings", { method: "PUT", body: { settings: { access_fee: "30000" } } });
  const exp = await call(admin, "/api/admin?view=export&type=payments");
  check("CSV export", exp.status === 200 && String(exp.data).includes(reference));
  const cron = await call(admin, "/api/cron", { method: "POST", body: { frequency: "daily" } });
  check("digest cron runs", cron.status === 200 && cron.data.ok === true, JSON.stringify(cron.data));
  const ann = await call(admin, "/api/admin/content", { method: "POST", body: { type: "announcement", data: { title: "Smoke announcement", body: "Testing fan-out", audience: "seekers", isActive: true } } });
  check("announcement fan-out", ann.status === 200 && ann.data.reached >= 2);
  const audit = await call(admin, "/api/admin?view=audit");
  check("audit trail recorded", audit.data.audit.some((a) => a.action === "job.approved"));
  const emails = await call(admin, "/api/admin?view=emails");
  check("email outbox logged (dev mode)", emails.data.emails.length > 0);
  const sorted = await call(anon, "/api/jobs?sort=oldest");
  check("sort=oldest orders ascending", sorted.status === 200 && sorted.data.jobs.length > 1 && new Date(sorted.data.jobs[0].publishedAt) <= new Date(sorted.data.jobs[1].publishedAt));
  const salarySorted = await call(anon, "/api/jobs?sort=salary_desc");
  check("sort=salary_desc orders descending", salarySorted.status === 200 && salarySorted.data.jobs.length > 1 && (salarySorted.data.jobs[0].salaryMax ?? 0) >= (salarySorted.data.jobs[1].salaryMax ?? 0));
  const eduFiltered = await call(anon, "/api/jobs?education=degree");
  check("education filter", eduFiltered.status === 200 && eduFiltered.data.jobs.length > 0 && eduFiltered.data.jobs.every((j) => j.educationLevel === "degree"));
  const uList = await call(admin, "/api/admin/users?q=amina@demo.co.tz");
  const aminaRow = uList.data.users.find((u) => u.email === "amina@demo.co.tz");
  const uDetail = await call(admin, `/api/admin/users?id=${aminaRow?.id}`);
  check("admin user profile + payment records", uDetail.status === 200 && Array.isArray(uDetail.data.payments) && uDetail.data.payments.length >= 1);
}

// 7. Employer job submission → moderation queue
{
  const cats = await call(employer, "/api/employer/jobs");
  const create = await call(employer, "/api/employer/jobs", { method: "POST", body: {
    title: "Smoke Test Vacancy", categoryId: cats.data.categories[0].id, location: "Dar es Salaam",
    employmentType: "full_time", experienceLevel: "mid", educationLevel: "degree",
    salaryMin: 1000000, salaryMax: 1500000, skills: "Testing",
    description: "A smoke-test vacancy created by the automated end-to-end suite to verify the submission pipeline.",
    responsibilities: "• Verify pipelines", deadline: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10),
  } });
  check("employer submits job → pending", create.status === 200 && create.data.job.status === "pending");
  const reject = await call(admin, "/api/admin/jobs", { method: "POST", body: { id: create.data.job.id, action: "reject", note: "Smoke cleanup: test vacancy" } });
  check("admin rejects with note", reject.status === 200);
  const del = await call(employer, `/api/employer/jobs?id=${create.data.job.id}`, { method: "DELETE" });
  check("employer deletes own rejected job", del.status === 200);
}

// 8. Withdraw + logout
{
  const apps = await call(seeker, "/api/seeker?view=applications");
  const shortlisted = apps.data.applications.find((a) => a.id === applicationId);
  check("application status tracked", shortlisted?.status === "shortlisted");
  const wd = await call(seeker, "/api/seeker/actions", { method: "POST", body: { action: "withdraw", applicationId } });
  check("withdraw blocked after review", wd.status === 400);
  const out = await call(seeker, "/api/auth/logout", { method: "POST", body: {} });
  check("logout", out.status === 200);
  const after = await call(seeker, "/api/auth/me");
  check("session destroyed", after.data.user === null);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);