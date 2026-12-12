import "dotenv/config";

const mode =
  process.argv[2] ||
  process.env.ENV_CHECK_MODE ||
  process.env.NODE_ENV ||
  "development";
const production = mode === "production";
const errors: string[] = [];
const warnings: string[] = [];

requireValue("DATABASE_URL");
requireValue("NEXTAUTH_URL");
requireValue("NEXTAUTH_SECRET");
requireValue("NEXT_PUBLIC_APP_URL");

validateUrl("DATABASE_URL", ["postgresql:", "postgres:"]);
validateUrl("NEXTAUTH_URL", ["http:", "https:"]);
validateUrl("NEXT_PUBLIC_APP_URL", ["http:", "https:"]);

const authSecret = process.env.NEXTAUTH_SECRET || "";
if (authSecret && authSecret.length < 32) {
  report("NEXTAUTH_SECRET should contain at least 32 characters.", production);
}

if (production) {
  requireHttps("NEXTAUTH_URL");
  requireHttps("NEXT_PUBLIC_APP_URL");

  const storageProvider = process.env.STORAGE_PROVIDER?.trim().toLowerCase();
  if (storageProvider === "r2") {
    requireValue("R2_ACCOUNT_ID");
    requireValue("R2_ACCESS_KEY_ID");
    requireValue("R2_SECRET_ACCESS_KEY");
    requireValue("R2_PUBLIC_URL");
    validateUrl("R2_PUBLIC_URL", ["https:"]);
  } else if (storageProvider === "supabase") {
    requireValue("SUPABASE_URL");
    requireValue("SUPABASE_SERVICE_ROLE_KEY");
    requireValue("SUPABASE_STORAGE_BUCKET");
  } else {
    errors.push("Production requires STORAGE_PROVIDER=r2 or supabase.");
  }

  if (process.env.ALLOW_LOCAL_STORAGE === "true") {
    errors.push("ALLOW_LOCAL_STORAGE must not be true in production.");
  }
}

const paymentGroups: [string, string[]][] = [
  [
    "Stripe",
    [
      "STRIPE_SECRET_KEY",
      "STRIPE_WEBHOOK_SECRET",
      "STRIPE_BASIC_PRICE_ID",
      "STRIPE_PREMIUM_PRICE_ID",
    ],
  ],
  ["Payme", ["PAYME_MERCHANT_ID", "PAYME_SECRET_KEY"]],
  ["Click", ["CLICK_SERVICE_ID", "CLICK_MERCHANT_ID", "CLICK_SECRET_KEY"]],
];
const configuredPayments = paymentGroups.filter(([, names]) =>
  names.some((name) => process.env[name]?.trim()),
);
if (!configuredPayments.length) {
  report(
    "No payment provider is configured (Stripe, Payme or Click).",
    production,
  );
}
for (const [label, names] of configuredPayments)
  validateGroup(label, names, true);

if (configuredPayments.some(([label]) => label !== "Stripe")) {
  for (const slug of ["BASIC", "PREMIUM"]) {
    const value = process.env[`PLAN_${slug}_PRICE_UZS`];
    if (!value) {
      warnings.push(
        `PLAN_${slug}_PRICE_UZS is not set; Payme/Click need a so'm price on the Plan row.`,
      );
    } else if (!/^\d+$/.test(value) || Number(value) < 1000) {
      errors.push(
        `PLAN_${slug}_PRICE_UZS must be a whole number of so'm (for example 99000).`,
      );
    }
  }
}
if (process.env.PAYME_TEST_MODE === "true" && production) {
  warnings.push("PAYME_TEST_MODE=true sends buyers to the Payme sandbox.");
}

validateGroup(
  "password reset email",
  ["RESEND_API_KEY", "EMAIL_FROM"],
  production,
);
validateOptionalGroup("Google sign-in", [
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
]);
validateOptionalGroup("Captcha", [
  "TURNSTILE_SECRET_KEY",
  "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
]);
validateOptionalGroup("Telegram alerts", [
  "TELEGRAM_ALERT_BOT_TOKEN",
  "TELEGRAM_ALERT_CHAT_ID",
]);
if (production && !process.env.TURNSTILE_SECRET_KEY) {
  warnings.push(
    "Captcha (Cloudflare Turnstile) is off; registration relies on rate limits only.",
  );
}
if (production && !process.env.TELEGRAM_ALERT_BOT_TOKEN) {
  warnings.push(
    "Telegram alerts are off; server errors only appear in the hosting logs.",
  );
}
if (production && process.env.RATE_LIMIT_DISABLED === "true") {
  errors.push("RATE_LIMIT_DISABLED must not be true in production.");
}

if (production) {
  requireValue("SUPPORT_EMAIL");
  requireValue("LEGAL_OPERATOR_NAME");
  requireValue("LEGAL_POLICY_EFFECTIVE_DATE");
}

validatePublicEmail("SUPPORT_EMAIL", production);
validateOperatorName("LEGAL_OPERATOR_NAME", production);
validateIsoDate("LEGAL_POLICY_EFFECTIVE_DATE", production);

if (!process.env.GROQ_API_KEY && !process.env.OPENAI_API_KEY) {
  warnings.push(
    "No AI key (GROQ_API_KEY or OPENAI_API_KEY); Writing uses practice fallback mode and Ask AI is unavailable.",
  );
}

for (const warning of warnings) console.warn(`WARN: ${warning}`);
for (const error of errors) console.error(`ERROR: ${error}`);

if (errors.length) {
  console.error(
    `Environment check failed for ${mode} with ${errors.length} error(s).`,
  );
  process.exit(1);
}

console.log(`Environment check passed for ${mode}.`);

function requireValue(name: string) {
  if (!process.env[name]?.trim()) errors.push(`${name} is required.`);
}

function validateUrl(name: string, protocols: string[]) {
  const value = process.env[name];
  if (!value) return;

  try {
    const url = new URL(value);
    if (!protocols.includes(url.protocol)) {
      errors.push(`${name} must use ${protocols.join(" or ")}.`);
    }
  } catch {
    errors.push(`${name} must be a valid URL.`);
  }
}

function requireHttps(name: string) {
  const value = process.env[name];
  if (!value) return;

  try {
    if (new URL(value).protocol !== "https:")
      errors.push(`${name} must use HTTPS in production.`);
  } catch {
    // validateUrl reports the malformed value.
  }
}

function validateGroup(label: string, names: string[], required: boolean) {
  const configured = names.filter((name) => Boolean(process.env[name]?.trim()));
  if (!configured.length) {
    report(`${label} is not configured.`, required);
    return;
  }

  for (const name of names) {
    if (!process.env[name]?.trim()) {
      report(`${name} is required when ${label} is enabled.`, required);
    }
  }
}

function validateOptionalGroup(label: string, names: string[]) {
  const configured = names.filter((name) => Boolean(process.env[name]?.trim()));
  if (configured.length && configured.length !== names.length) {
    errors.push(
      `${label} is partly configured; set all of ${names.join(", ")}.`,
    );
  }
}

function validatePublicEmail(name: string, required: boolean) {
  const value = process.env[name]?.trim().toLowerCase();
  if (!value) return;

  const domain = value.split("@")[1];
  const valid = /^\S+@\S+\.\S+$/.test(value);
  const placeholder =
    !domain ||
    [".test", ".example", ".invalid", ".localhost"].some((suffix) =>
      domain.endsWith(suffix),
    ) ||
    ["example.com", "example.org", "example.net"].includes(domain);
  if (!valid || placeholder)
    report(`${name} must be a deliverable, non-placeholder email.`, required);
}

function validateIsoDate(name: string, required: boolean) {
  const value = process.env[name]?.trim();
  if (!value) return;

  const validFormat = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const parsed = validFormat ? new Date(`${value}T00:00:00Z`) : null;
  if (
    !parsed ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    report(`${name} must use a valid YYYY-MM-DD date.`, required);
  }
}

function validateOperatorName(name: string, required: boolean) {
  const value = process.env[name]?.trim();
  if (!value) return;

  if (
    /\b(example|placeholder|replace me|tbd|todo|your (registered )?(operator|company)|company name)\b/i.test(
      value,
    )
  ) {
    report(
      `${name} must identify the real service operator, not a placeholder.`,
      required,
    );
  }
}

function report(message: string, error: boolean) {
  (error ? errors : warnings).push(message);
}
