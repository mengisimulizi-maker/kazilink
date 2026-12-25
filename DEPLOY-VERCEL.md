# Deploying KaziLink on Vercel

This project is a **Next.js 16 (App Router)** app with PostgreSQL (Drizzle) and server API routes. It deploys on Vercel as a standard Next.js project.

## 1. Before you deploy

- Push this project to **GitHub/GitLab/Bitbucket** (Vercel deploys from Git).
- Do **not** commit secrets or local artifacts. `.gitignore` already excludes `.env`, `.next/`, `node_modules/`, logs, and local upload contents.
- Make sure you have a hosted **PostgreSQL** database (Neon, Supabase Postgres, Vercel Postgres, Railway, etc.).

## 2. Create the Vercel project

1. Vercel → **Add New → Project** → import your repo.
2. Framework preset: **Next.js** (auto-detected).
3. Build settings (defaults are fine):
   - Install Command: `npm install`
   - Build Command: `npm run build`
   - Output Directory: leave default

## 3. Environment variables

Add these in Vercel → Project → **Settings → Environment Variables**:

```env
# Required
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE_NAME
APP_URL=https://your-domain.vercel.app
COOKIE_SAMESITE=lax
NODE_ENV=production

# Required for cron/webhooks
CRON_SECRET=replace-with-a-long-random-secret
PAYMENT_WEBHOOK_SECRET=replace-with-a-long-random-secret

# Optional: SMTP (without SMTP, emails go to admin outbox)
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=

# Optional: AzamPay (Tanzania mobile money)
AZAMPAY_APP_NAME=
AZAMPAY_CLIENT_ID=
AZAMPAY_CLIENT_SECRET=
```

Generate secrets:

```bash
openssl rand -hex 32
```

## 4. Create database tables

Run once against the production database (from your local machine):

```bash
npm install
npm run db:push
```

Make sure `DATABASE_URL` points to the production database when running this.

## 5. Deploy

Click **Deploy**. After deployment, verify:

- `/` home page loads
- `/jobs` and job details load
- `/register` and `/login` work
- dashboard routes work after sign-in
- payment flow works (sandbox/manual as configured)

## 6. Cron (digests / housekeeping)

The cron endpoint is `POST /api/cron` and expects the `x-cron-secret` header.

Example Vercel Cron config (`vercel.json`):

```json
{
  "crons": [
    {
      "path": "/api/cron",
      "schedule": "0 4 * * *"
    }
  ]
}
```

If you use Vercel Cron, also ensure your cron handler accepts Vercel's cron authorization method you prefer, or trigger it with an external scheduler that sends:

```bash
curl -X POST "https://your-domain.vercel.app/api/cron" \
  -H "x-cron-secret: YOUR_CRON_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"frequency":"daily"}'
```

## 7. Important: file uploads on Vercel

This app currently stores uploaded files in local disk (`storage/uploads`) and serves them via an API route. **Vercel serverless storage is ephemeral**, so local uploads are not reliable for production.

For real production on Vercel, move uploads to persistent object storage (recommended: Vercel Blob, AWS S3, or Cloudinary) and save the file URL/key in the database.

## 8. Production checklist

- [ ] Hosted PostgreSQL connected (`DATABASE_URL`)
- [ ] `APP_URL` set to real HTTPS domain
- [ ] `CRON_SECRET` and `PAYMENT_WEBHOOK_SECRET` set
- [ ] `npm run db:push` run against production DB
- [ ] SMTP configured (if real emails needed)
- [ ] AzamPay configured (if real payments needed)
- [ ] Cron scheduled
- [ ] Upload storage moved to persistent storage (for production)
- [ ] Do not run demo/seed scripts on production
