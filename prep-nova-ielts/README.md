# PrepNova IELTS

PrepNova IELTS is a full-stack IELTS preparation platform with practice tests, AI feedback, learning notebooks, subscriptions, diagnostics, and full mock tests.

## Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui-compatible primitives
- Prisma 7
- PostgreSQL
- NextAuth
- ESLint
- Prettier

## Local Setup

Install dependencies:

```bash
npm install
```

Create your local environment file:

```bash
cp .env.example .env
```

Update `DATABASE_URL` and `NEXTAUTH_SECRET` in `.env`.

The local database uses `embedded-postgres` and stores data in `.postgres/`.
On Windows, run development commands from a non-admin terminal because PostgreSQL
refuses to start under an administrator token.

The first `npm run dev` also generates the Prisma client and applies pending
migrations after PostgreSQL is ready. Once it reports that the web app is running,
seed the demo data from a second terminal if this is a fresh checkout:

```bash
npm run seed
```

Seed accounts:

- Admin: `admin@prepnova.test` / `AdminPass123!`
- Demo student: `student@prepnova.test` / `StudentPass123!`

Start the database and app together:

```bash
npm run dev
```

`npm run dev` waits for PostgreSQL and the schema setup before starting the web
server. If you use your own PostgreSQL server, update `DATABASE_URL`; the same
command will use the server already listening on port 5432.

Open `http://127.0.0.1:3000`.

## AI Writing and Speaking Feedback

Writing and Speaking feedback work in mock mode when `OPENAI_API_KEY` is not set.
Speaking recordings are still stored and the transcript can be entered manually.
To enable real feedback and automatic speech-to-text, add these values to `.env`
and restart the dev server:

```bash
OPENAI_API_KEY="your-api-key"
OPENAI_MODEL="gpt-4.1-mini"
OPENAI_SPEAKING_MODEL="gpt-4.1-mini"
OPENAI_TRANSCRIPTION_MODEL="gpt-4o-mini-transcribe"
```

Writing feedback and the Ask AI chat (`/ask-ai`) use Groq when `GROQ_API_KEY` is set (model `GROQ_MODEL`, default `openai/gpt-oss-120b`), otherwise OpenAI with `OPENAI_MODEL`. Set `AI_PROVIDER` to force one. `OPENAI_SPEAKING_MODEL` is used for
Speaking feedback, and `OPENAI_TRANSCRIPTION_MODEL` is used to convert uploaded
audio to text. If the provider call fails, the answer is retained and the app
falls back to local practice feedback.

AI feedback is stored in `AIEvaluation` as structured JSON. Speaking audio is
stored under `public/uploads/speaking` for local development. Production
deployments should replace this filesystem adapter with durable object storage.
All generated scores are for practice only and are not official IELTS scores. Local uploads use `public/uploads`; production deployments must configure the Supabase Storage adapter described in the deployment guide.

## Learning System

The authenticated `/study-plan`, `/vocabulary`, and `/mistakes` routes use live
student data. Study plans are generated from profile targets, exam date, study
time, scored attempts, open mistakes, and Writing/Speaking evaluations.

Vocabulary suggestions come from a local word list chosen by the learner's weak
skill and unresolved mistakes. Flashcard reviews
update mastery and the next review date in PostgreSQL.

## Stripe Billing

`/pricing` reads the Free, Basic, and Premium plans from PostgreSQL. Authenticated
users can start hosted Stripe Checkout from `/pricing` or `/billing`. Subscription
access changes only after a signed webhook updates the local `Subscription` record.
When Stripe keys are missing, Checkout returns a configuration message and does
not grant paid access.

Create monthly recurring Prices in the Stripe test-mode Dashboard, then add these
values to `.env`:

```bash
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
STRIPE_BASIC_PRICE_ID="price_..."
STRIPE_PREMIUM_PRICE_ID="price_..."
STRIPE_BASIC_PRODUCT_ID="prod_..."
STRIPE_PREMIUM_PRODUCT_ID="prod_..."
STRIPE_WELCOME_PROMOTION_CODE_ID="promo_..."
```

The Product IDs and welcome Promotion Code are optional. Run `npm run seed` after
adding Price or Product IDs so they are copied to the `Plan` records. `WELCOME10`
remains inactive until `STRIPE_WELCOME_PROMOTION_CODE_ID` is configured.

Register `http://localhost:3000/api/stripe/webhook` in Stripe and subscribe it to:

- `checkout.session.completed`
- `checkout.session.expired`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`

For local Stripe CLI testing:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

Use the `whsec_...` value printed by that command as `STRIPE_WEBHOOK_SECRET`.
The `/admin/users` editor can grant audited manual plan access when a user does
not have an active Stripe subscription. Payments and subscriptions are shown at
`/admin/payments` and `/admin/subscriptions`.

## Verification

```bash
npm run typecheck
npm run lint
npm run format
npm run build
```

Run the complete release check with `npm run check`.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for production environment variables, PostgreSQL, admin creation, OpenAI, Stripe, Supabase Storage, Vercel deployment, production testing, and known limitations.
