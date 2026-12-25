# KaziLink — Professional Job Portal (One-Time Payment Access)

A complete, production-grade employment platform for Tanzania connecting **job seekers**,
**verified employers** and **administrators**. Job seekers register free, pay a **single
one-time access fee** via mobile money, and unlock verified job opportunities **for life**.
There is **no recurring billing anywhere in the system**.

---

## 1. Stack & architecture note (important)

The original brief requested Django + MySQL on cPanel. This sandbox platform runs
**Next.js (App Router) + PostgreSQL + Drizzle ORM**, so the project is implemented on that
production-equivalent stack. Every requested module maps 1:1:

| Brief (Django world)            | Implemented here                                             |
| ------------------------------- | ------------------------------------------------------------ |
| Django views / DRF APIs         | Next.js App Router route handlers (`src/app/api/**`)          |
| Django ORM models + migrations  | Drizzle schema (`src/db/schema.ts`) + `drizzle-kit push`      |
| Django auth / sessions          | scrypt hashing + DB-backed HTTP-only sessions + CSRF tokens   |
| Celery background tasks         | Signed cron endpoint (`/api/cron`) for digests & housekeeping |
| MySQL / MariaDB                 | PostgreSQL (relational, indexed, FK-constrained)              |
| Bootstrap 5                     | Tailwind v4 design system (strict 2-color brand rule)         |
| SMTP email                      | Nodemailer (SMTP when configured, dev outbox otherwise)       |
| Payment gateway                 | AzamPay adapter + signed webhook pipeline + labelled sandbox  |

**Brand rule honoured everywhere:** only Deep Navy `#142B4F` and White `#FFFFFF`
(plus pure tints/shades/opacity of those two).

## 2. Feature checklist

**Public site** — homepage (hero + search, featured & latest jobs, categories, how-it-works,
one-time fee banner, employer section, testimonials, FAQ), jobs listing with keyword /
location / category / type / experience / education filters + pagination, SEO job detail
pages (Schema.org `JobPosting` JSON-LD, dynamic meta/OG), About, Contact (working form),
FAQ, Pricing, Privacy, Terms, Refunds, Login, Register (seeker & employer), Forgot/Reset
password, Email verification, `sitemap.xml`, `robots.txt`.

**Job seekers** — free registration, email verification, secure login/logout, password
reset, profile (education, experience, skills, summary, CV, photo), alert preferences
(immediate / daily / weekly / off + email toggle), gated job browsing, save/share jobs,
one-click apply with CV + optional cover letter + note, application tracking
(submitted → under review → shortlisted → interview → accepted / rejected), withdraw,
notifications centre, membership & payment history.

**One-time payments** — configurable fee, M-Pesa / Airtel Money / Mixx by Yas / HaloPesa,
unique references (`KZL-…`), pending / success / failed / cancelled / refunded states,
**server-side verification only** (HMAC-signed webhook → row-locked idempotent activation),
duplicate-callback protection, amount checks, resume pending checkout, receipts,
admin verification & refunds, CSV revenue export. **No frontend flag ever activates access.**

**Employers** — registration with company profile & logo, admin approval workflow
(pending / approved / rejected / suspended), job CRUD with drafts, admin moderation before
publication, re-review on edits to live jobs, close/delete rules, applicant review with
permission-checked CV downloads, status updates that notify applicants, hiring pipeline stats.

**Admins** — dashboard stats (users, paid/unpaid, employers, jobs, applications, revenue),
user management (search/filter, activate/deactivate, grant/revoke membership), employer
approval with notes, job moderation (approve→publish→fan-out alerts, reject, feature, close,
edit), payment monitoring + manual verify + refund, content management (categories, FAQs,
testimonials, announcements with audience fan-out), platform settings (brand, hero, SEO,
fee, provider, methods, notifications), environment/integration status, audit log, email
outbox, CSV exports, manual cron trigger.

**Notifications** — in-app inbox with unread badge for all roles, immediate job alerts on
publication, daily/weekly digest processor, per-job/per-user/per-channel dedupe
(`job_alerts` unique constraint), application status emails, payment receipts, employer
review notifications, platform announcements. Only **paid, active, verified** members
receive premium job alerts.

**Security** — scrypt password hashing, DB sessions (hashed tokens, HTTP-only, SameSite=Lax,
secure in prod), CSRF synchronizer token + Origin checks on all mutations, role-based access
control on every endpoint, login rate limiting + 15-min lockout after 8 failures, per-IP
rate limits on register/contact/payments/cron, server-side validation everywhere, parameterized
queries (no SQL injection surface), React auto-escaping (XSS), upload validation
(MIME + magic bytes + size limits), private file storage outside `public/` served through
permission-checked streaming, security headers, audit logging, secrets only via env.

## 3. Demo accounts (development seed only)

Run `npx tsx scripts/seed.ts` once after pushing the schema. The seed is **idempotent** and
skips itself if the demo admin exists — it never touches production data.

| Role                | Email                          | Password        |
| ------------------- | ------------------------------ | --------------- |
| Admin               | `admin@kazilink.co.tz`         | `Admin@2026!`   |
| Employer (approved) | `hr@serengetilogistics.co.tz`  | `Employer@2026!`|
| Employer (pending)  | `hello@dartechhub.co.tz`       | `Employer@2026!`|
| Seeker (paid)       | `amina@demo.co.tz`             | `Demo@2026!`    |
| Seeker (unpaid)     | `joseph@demo.co.tz`            | `Demo@2026!`    |
| Sample seekers ×14  | e.g. `grace.mwita@mail.co.tz`, `rehema.mushi@mail.co.tz` | `Member@2026!` |

Run `npx tsx scripts/seed-users.ts` (after the job seeds) to populate realistic seekers with
profiles, CVs, payments, applications and saved jobs. 9 are paid members, 5 unpaid
(including failed/pending payments for admin monitoring).

## 4. Install & run

```bash
npm install
cp .env.example .env            # then fill in DATABASE_URL etc.
npx drizzle-kit push            # create all tables
npx tsx scripts/seed.ts         # optional demo data (development)
npx tsx scripts/seed-more-jobs.ts  # optional catalog expansion: 9 employers + 45 jobs (dev)
npx tsx scripts/seed-more-jobs-2.ts # optional wave 2: 8 employers + 51 jobs, new regions (dev)
npx tsx scripts/production-polish.ts # remove test artifacts & placeholder copy (run after seeds/tests)
npm run dev                     # development
npm run build && npm start      # production
```

Health check: `GET /api/health`.

## 5. Payments: sandbox vs live

- **Sandbox (default):** clearly labelled test gateway at `/pay/<reference>`. It simulates
  the provider's *server* callback and routes it through the **exact same** HMAC-verified,
  row-locked, idempotent webhook pipeline as production. No real money moves. It is disabled
  automatically whenever a live provider is active.
- **AzamPay (live):** set `AZAMPAY_APP_NAME`, `AZAMPAY_CLIENT_ID`, `AZAMPAY_CLIENT_SECRET`,
  then Admin → Settings → provider = AzamPay (sandbox or production environment). Checkout
  sends a real USSD push (`/azampay/mno/checkout`) to the member's phone; access activates
  only after gateway confirmation (webhook or admin "Verify" which re-checks
  `/azampay/gettransactionstatus`).
- **Webhook contract:** `POST /api/payments/webhook` with raw JSON
  `{"reference","status":"success|failed|cancelled","amount","providerRef","reason"}` and
  header `x-webhook-signature = HMAC_SHA256(rawBody, PAYMENT_WEBHOOK_SECRET)` (hex).
  Configure your gateway/relay to sign callbacks accordingly.

## 6. Scheduled notifications (background processing)

```bash
# daily digest + housekeeping (close expired jobs)
curl -X POST "$APP_URL/api/cron" -H "x-cron-secret: $CRON_SECRET" \
     -H "Content-Type: application/json" -d '{"frequency":"daily"}'
# weekly digest
curl -X POST "$APP_URL/api/cron" -H "x-cron-secret: $CRON_SECRET" \
     -H "Content-Type: application/json" -d '{"frequency":"weekly"}'
```

cPanel cron example: `0 7 * * * curl -s -X POST https://yourdomain/api/cron?secret=XXX&frequency=daily`
Admins can also trigger it manually from **Admin → Audit & system**.

## 7. Deployment

### Option A — cPanel with "Setup Node.js App" ( Passenger )
1. Create a Node.js application (Node 20+), app root e.g. `~/kazilink`, startup file `server.js`
   (Passenger shim: `require("next/dist/server/next-start-server")` style or use
   `node_modules/.bin/next start -p $PORT` via the app's startup command).
2. Upload the repo, run `npm install --omit=dev`, set env vars in the cPanel UI
   (DATABASE_URL pointing at your PostgreSQL server, APP_URL, secrets, SMTP, AzamPay).
3. `npx drizzle-kit push` once; run the seed only on demo environments.
4. `npm run build`, restart the Passenger app, add the cron jobs above.
5. Note: classic shared cPanel plans ship MySQL/PHP only — you need a plan with Node.js +
   access to an external PostgreSQL instance (or migrate DATABASE_URL to your provider).

### Option B — VPS / container (recommended for production)
Node 20+, PostgreSQL 14+, reverse proxy (Nginx/Caddy) with TLS, `pm2 start "npm start"`,
certbot, cron entries as above. Files persist in `storage/uploads` — back it up with the DB.

## 8. Testing the full workflow

1. Register a seeker → dashboard (dev mode shows the email verification link; with SMTP it arrives by email).
2. Verify email → Membership tab → choose method + phone → pay → sandbox checkout → simulate success → access activates, receipt + notification + email logged.
3. Browse jobs → full details unlocked → save/share → apply with CV → track status.
4. Register an employer → admin approves → post a job → admin approves → paid members get alerts (immediate) — digest members via cron.
5. Employer reviews applicant → downloads CV → sets "Shortlisted" → seeker notified in-app + email.
6. Admin: stats, exports, refunds (revokes access), announcements, settings (change fee — checkout reflects it).

## 9. Known limitations

- Real mobile-money charges require AzamPay KYC credentials (external).
- Digest delivery relies on an external cron trigger (no in-process worker on shared hosting).
- Rate limiting is per-instance (single-node); use Redis-backed limits if you scale horizontally.
- Embedded previews (Arena panel) iframe the app cross-site: set `COOKIE_SAMESITE=none` there
  (already configured in this sandbox). Standalone deployments should keep `lax`. Framing is
  allow-listed via CSP `frame-ancestors` — never add `X-Frame-Options: DENY`, it breaks the preview.
- AzamPay webhook signing must be configured on your gateway relay per §5 (their native
  callbacks are unauthenticated; the admin "Verify" flow re-checks status server-side as a fallback).