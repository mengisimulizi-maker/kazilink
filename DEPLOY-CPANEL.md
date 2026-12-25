# Deploying KaziLink on cPanel (Node.js App)

This project is a **Next.js (Node.js) server app** with PostgreSQL, API routes, auth, and uploads. It must run as a Node.js application (not as static HTML).

## 1. Requirements

- cPanel with **Setup Node.js App** (Passenger/CloudLinux Node.js Selector)
- **Node.js 20+** (recommended: 20 LTS or newer)
- A **PostgreSQL** database (local to the server or external)
- A domain/subdomain pointing to the app

> Note: Many shared cPanel plans only provide MySQL. This app uses PostgreSQL (`pg` + Drizzle). Use a plan/server that provides PostgreSQL, or provision a PostgreSQL database (e.g. managed Postgres) and set `DATABASE_URL`.

## 2. Prepare the app

1. Upload the project files to your app directory (e.g. `/home/USERNAME/kazilink`), **excluding** local junk:
   - do **not** upload `.env`, `node_modules/`, `.next/`, `node_modules_old_1/`, or local logs
2. In cPanel, open **Setup Node.js App** → **Create Application**:
   - **Node.js version:** 20+
   - **Application mode:** Production
   - **Application root:** `kazilink` (your folder)
   - **Application URL:** your domain/subdomain
   - **Application startup file:** `server.js` (or use `npm start`)
3. Add environment variables in the Node.js App screen (or a production `.env` on the server):

   ```env
   NODE_ENV=production
   DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE_NAME
   APP_URL=https://yourdomain.com
   COOKIE_SAMESITE=lax
   CRON_SECRET=generate-a-long-random-secret
   PAYMENT_WEBHOOK_SECRET=generate-a-long-random-secret
   SMTP_HOST=
   SMTP_PORT=587
   SMTP_USER=
   SMTP_PASS=
   AZAMPAY_APP_NAME=
   AZAMPAY_CLIENT_ID=
   AZAMPAY_CLIENT_SECRET=
   ```

   Generate secrets with:

   ```bash
   openssl rand -hex 32
   ```

## 3. Install, migrate, build

From the cPanel Terminal (or SSH), inside the app root:

```bash
source /home/USERNAME/nodevenv/kazilink/20/bin/activate   # use the command shown by cPanel
npm install
npm run db:push      # creates/updates database tables (requires DATABASE_URL)
npm run build
```

Then click **Restart** in Setup Node.js App.

## 4. Startup

Either option works:

- **Startup file:** `server.js` (recommended for cPanel)
- **Or start command:** `npm start`

The app listens on the `PORT` provided by cPanel.

## 5. File uploads

User uploads are stored in `storage/uploads/` and served through a permission-checked API route.

- Make sure `storage/uploads/` exists and is writable by the app user.
- Back up `storage/uploads/` together with the database.

## 6. Cron jobs (digests / housekeeping)

In cPanel **Cron Jobs**, schedule calls to the cron endpoint:

```bash
# Daily digest + housekeeping
0 7 * * * curl -s -X POST "https://yourdomain.com/api/cron" -H "x-cron-secret: YOUR_CRON_SECRET" -H "Content-Type: application/json" -d '{"frequency":"daily"}'

# Weekly digest
0 7 * * 1 curl -s -X POST "https://yourdomain.com/api/cron" -H "x-cron-secret: YOUR_CRON_SECRET" -H "Content-Type: application/json" -d '{"frequency":"weekly"}'
```

## 7. Production checklist

- [ ] `NODE_ENV=production`
- [ ] Strong `CRON_SECRET` and `PAYMENT_WEBHOOK_SECRET` set
- [ ] `APP_URL` set to the real HTTPS domain
- [ ] `COOKIE_SAMESITE=lax` (standalone site)
- [ ] Database reachable from the cPanel server
- [ ] `npm run build` completed successfully
- [ ] `storage/uploads/` writable
- [ ] SMTP configured (or admin outbox used only for testing)
- [ ] SSL certificate enabled for the domain
- [ ] Do **not** run demo seed scripts on production

## 8. Useful commands

```bash
npm run build        # production build
npm run start        # start Next.js (uses PORT)
npm run start:cpanel # start via server.js
npm run db:push      # apply schema to database
npm run typecheck    # type check
```

## 9. Troubleshooting

- **App starts but DB errors:** confirm `DATABASE_URL`, PostgreSQL access, and that `npm run db:push` was run.
- **502/503 from Passenger:** check the Node.js App log in cPanel; confirm Node 20+ and that `npm run build` succeeded.
- **Uploads fail:** ensure `storage/uploads/` exists and is writable.
- **Wrong links in emails:** set `APP_URL` to the real `https://` domain.
- **Payment webhooks fail:** set `PAYMENT_WEBHOOK_SECRET` and configure the gateway/relay to send the matching HMAC signature.
