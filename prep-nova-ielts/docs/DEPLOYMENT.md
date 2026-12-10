# PrepNova IELTS Deployment Guide

This guide covers local development and a production deployment using Vercel, PostgreSQL, Supabase Storage, Resend, OpenAI, and Stripe.

## 1. Run locally

Prerequisites: Node.js 20 or newer and npm.

```bash
npm install
cp .env.example .env
```

Set a random `NEXTAUTH_SECRET` in `.env`. On Windows PowerShell, use `npm.cmd` if the `npm.ps1` execution policy blocks npm.

On Windows, open a normal PowerShell window; do not use Run as administrator because PostgreSQL refuses to run under an administrator token. Start the embedded database, apply pending migrations, and run the web app together:

```bash
npm run dev
```

For a fresh checkout, wait until the app is running and seed the demo data from a
second terminal:

```bash
npm run seed
```

Open `http://127.0.0.1:3000`. The local seed creates:

- `admin@prepnova.test` / `AdminPass123!`
- `student@prepnova.test` / `StudentPass123!`

The embedded database is for local development only. `npm run dev` waits for it and
the schema setup before starting Next.js, and both services stop when that terminal
closes.

## 2. Create the environment file

Copy `.env.example` to `.env` locally. In Vercel, add the same values under Project Settings > Environment Variables. Use separate Stripe keys and databases for Preview and Production.

Required in production:

```bash
DATABASE_URL="postgresql://..."
NEXTAUTH_URL="https://your-domain.example"
NEXTAUTH_SECRET="a-long-random-secret"
NEXT_PUBLIC_APP_URL="https://your-domain.example"
SUPPORT_EMAIL="support@your-domain.example"
LEGAL_OPERATOR_NAME="Your registered operator name"
LEGAL_POLICY_EFFECTIVE_DATE="2026-08-05"
STORAGE_PROVIDER="supabase"
SUPABASE_URL="https://your-project.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="server-only-service-role-key"
SUPABASE_STORAGE_BUCKET="prepnova-uploads"
```

`SUPPORT_EMAIL` must be a deliverable, non-placeholder address, and
`LEGAL_POLICY_EFFECTIVE_DATE` must use `YYYY-MM-DD`. The production build check fails when these
values are absent. The checkout API also blocks new paid purchases at runtime if the required
support or legal configuration is missing; existing subscribers can still reach billing
self-service.

Generate a secret with `openssl rand -base64 32` or another cryptographically secure password generator. Never expose `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, or `OPENAI_API_KEY` through a `NEXT_PUBLIC_` variable.

## 3. Set up PostgreSQL

Create a PostgreSQL database in Neon, Supabase, Railway, Render, or another managed provider. Copy its TLS connection string to `DATABASE_URL`.

For serverless production traffic, use the provider's pooled connection URL. For migrations, providers may recommend a direct connection URL; temporarily supply that URL when running `prisma migrate deploy`. Require SSL when the provider supports it, commonly with `?sslmode=require`.

## 4. Run Prisma migrations

Run this once against each new environment and on every release containing a migration:

```bash
npm run prisma:generate
npx prisma migrate deploy
```

Use `prisma migrate deploy` in production. Do not use `prisma migrate dev` against production data. Take a database backup before destructive schema changes.

## 5. Seed the database

The seed adds plans and original demo Listening, Reading, Writing, Speaking, full mock, and diagnostic content. For a remote database, a strong admin password is mandatory:

```bash
SEED_ADMIN_EMAIL="owner@example.com"
SEED_ADMIN_PASSWORD="a-unique-password-with-12-or-more-characters"
SEED_ADMIN_NAME="PrepNova Owner"
npm run seed
```

The known local demo student is skipped for remote databases unless `SEED_DEMO_STUDENT=true`. Do not enable that flag in production. The seed is idempotent and can update seeded plans and content.

## 6. Create an admin user

To create or promote one administrator without reseeding content:

```bash
ADMIN_EMAIL="owner@example.com"
ADMIN_PASSWORD="a-unique-password-with-12-or-more-characters"
ADMIN_NAME="PrepNova Owner"
npm run admin:create
```

The command hashes the password and creates the Profile relation. Admin API routes and `/admin` pages enforce the `ADMIN` role. An administrator cannot ban or remove their own admin role from the user editor.

## 7. Connect OpenAI

Add server-side values and redeploy:

```bash
OPENAI_API_KEY="..."
OPENAI_MODEL="gpt-4.1-mini"
OPENAI_SPEAKING_MODEL="gpt-4.1-mini"
OPENAI_TRANSCRIPTION_MODEL="gpt-4o-mini-transcribe"
```

Writing and Speaking evaluations are stored as structured data in `AIEvaluation`. When no key is configured, the application uses clearly identified practice fallback feedback. Configure account usage limits and billing alerts with the API provider before launch.

## 8. Connect Stripe

Create Basic and Premium recurring monthly Prices in the Stripe Dashboard, then set:

```bash
STRIPE_SECRET_KEY="sk_live_or_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
STRIPE_BASIC_PRICE_ID="price_..."
STRIPE_PREMIUM_PRICE_ID="price_..."
STRIPE_BASIC_PRODUCT_ID="prod_..."
STRIPE_PREMIUM_PRODUCT_ID="prod_..."
STRIPE_WELCOME_PROMOTION_CODE_ID="promo_..."
```

Product IDs and the promotion code are optional. Run `npm run seed` after adding Price IDs so the Plan rows are updated.

Create a webhook endpoint at `https://your-domain.example/api/stripe/webhook` for:

- `checkout.session.completed`
- `checkout.session.expired`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`

The webhook verifies Stripe's signature and stores processed event IDs for idempotency. Test checkout, renewal, cancellation, payment failure, and Customer Portal in Stripe test mode before replacing test keys with live keys.

## 9. Set up audio and image storage

Local development writes to `public/uploads`. Vercel's filesystem is temporary, so production uploads deliberately fail until durable storage is configured.

In Supabase Storage:

1. Create a public bucket named `prepnova-uploads` or match `SUPABASE_STORAGE_BUCKET`.
2. Keep the service role key server-side only.
3. Set `STORAGE_PROVIDER=supabase`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`.
4. Upload a Writing image, Listening audio file, and Speaking recording after deployment and verify each public URL.

For private learner audio, the next security upgrade is a private bucket with signed read URLs and retention rules. The current adapter uses public object URLs so browser audio playback works without a proxy.

## 10. Deploy to Vercel

1. Push the project to a private GitHub repository.
2. Import it in Vercel as a Next.js project.
3. Keep the default install command and use `npm run build` as the build command.
4. Add all production environment variables before the first deployment.
5. Run `npx prisma migrate deploy` and `npm run seed` from a trusted workstation or CI release job using the production `DATABASE_URL`.
6. Deploy, then set the final custom domain in `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` and redeploy.
7. Register the final Stripe webhook URL after the domain is stable.

Do not run migrations concurrently from multiple Vercel build workers. A single release job is safer.

## 11. Deploy the database to Supabase or Neon

For Neon, create a project and use its pooled URL for Vercel runtime traffic. Use the direct URL for migrations if Neon recommends it.

For Supabase, create a project, copy a PostgreSQL connection string, and use the transaction/session pooler appropriate for Prisma serverless traffic. Use the direct database endpoint for migrations when network access permits. Supabase database credentials and Storage service role credentials are different secrets.

After migration and seed, verify that all 10 migrations are applied:

```bash
npx prisma migrate status
```

Enable automated backups or point-in-time recovery before accepting payments or real learner submissions.

## 12. Test production

Run local release checks first:

```bash
npm run check
```

Before a production deployment, load the production variables and run the stricter preflight:

```bash
ENV_CHECK_MODE="production" npm run env:check
```

For the destructive, self-cleaning runtime QA harness, first run a production build, keep the local database running, and start the production server with `ALLOW_LOCAL_STORAGE=true` only for this local test. Then run:

```bash
QA_BASE_URL="http://127.0.0.1:3000" npm run qa:runtime
```

On PowerShell, set variables with `$env:QA_BASE_URL="http://127.0.0.1:3000"`. The harness creates a temporary user and `[QA]` content, exercises authenticated workflows, and removes its database and upload records when it finishes. Never set `ALLOW_LOCAL_STORAGE=true` on Vercel.

Then test the deployed site in an incognito window:

1. Open every public page and verify footer/legal links.
2. Register, complete onboarding, log out, log in, and reset a password through email.
3. Confirm anonymous users are redirected from student routes and students are redirected from `/admin`.
4. Create and publish one Listening and Reading test as admin; take, submit, review, and retake each as a student.
5. Submit Writing and Speaking practice and verify evaluation history and usage counters.
6. Generate a study plan, add/review vocabulary, and verify mistakes from wrong answers.
7. Complete the diagnostic and a Premium full mock; verify dashboard and downloadable report data.
8. Complete a Stripe test checkout and verify Billing, admin payment records, entitlements, and webhook event status.
9. Test at 360px mobile width and desktop; inspect browser console and Vercel function logs.
10. Verify security headers, HTTPS, database backups, Stripe live/test mode, and that no demo account exists in production.
11. Request `/api/health` and confirm it returns `status: "ok"` with `database: "connected"`.

## 13. Moving local content to production

Local listening audio (public/uploads) and imported tests live only on the development machine. After migrating and seeding the production database:

```bash
# 1. Upload public/uploads/** to Supabase Storage (same object paths). Re-runnable.
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run migrate:production -- upload-files

# 2. Copy tests, sections, passages, audio links, questions, options and articles.
#    /uploads/... links are rewritten to Supabase public URLs. Learner data is never copied.
SOURCE_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/prepnova_ielts \
 TARGET_DATABASE_URL=<production direct URL> \
 SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 npm run migrate:production -- copy-content
```

Both commands accept --dry-run. copy-content also accepts --published-only and skips tests whose slug already exists in the target with a different id.

Admin uploads use signed Supabase upload URLs, so audio up to 100 MB and PDFs up to 20 MB bypass the ~4.5 MB serverless request limit. The IELTS PDF source viewer reads PDFs in 1 MB ranges for the same reason.

## 14. Known limitations

- Authentication supports email/password with mandatory email verification (when Resend is configured), optional Google sign-in, and self-service account deletion. MFA and session management UI are not implemented.
- Production password reset delivery supports Resend; another provider requires a new email adapter.
- Full mock Writing and Speaking bands use local practice heuristics. Dedicated AI evaluation for those sections should be added before presenting them as advanced assessment.
- Speaking pronunciation cannot be scored reliably from a transcript alone. The app discloses that scores are estimates.
- Supabase uploads use public URLs. Private audio, signed URLs, malware scanning, quotas, and automatic retention are not yet implemented.
- PostgreSQL-backed rate limiting covers login, registration, password reset, verification, AI, upload, checkout, and account deletion. Vercel Firewall is still recommended against volumetric attacks.
- The project has release checks and HTTP workflow verification but no committed Playwright browser suite yet.
- Legal pages and IELTS trademark language require review by qualified legal counsel before a commercial launch.
- Server errors and failed payment callbacks can be sent to Telegram (TELEGRAM_ALERT_*). Audit export, data retention, privacy export, and disaster-recovery drills still need operational setup.

## 15. Next improvements

Prioritize production operations: Playwright end-to-end coverage, distributed rate limiting, email verification and MFA, private signed media, error monitoring, analytics consent, automated backups, and CI-controlled migrations. Then improve assessment fidelity with rubric-calibrated full mock Writing/Speaking evaluation, human review workflows, accessible exam-mode QA, and downloadable PDF reports.
