import Stripe from "stripe";

let stripeClient: Stripe | null = null;

export class BillingConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BillingConfigurationError";
  }
}

export function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new BillingConfigurationError(
      "Stripe is not configured. Add STRIPE_SECRET_KEY and the plan price IDs, then restart the app.",
    );
  }

  stripeClient ??= new Stripe(secretKey, {
    appInfo: { name: "PrepNova IELTS" },
    telemetry: false,
  });
  return stripeClient;
}

export function getStripeWebhookSecret() {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    throw new BillingConfigurationError(
      "Stripe webhooks are not configured. Add STRIPE_WEBHOOK_SECRET and restart the app.",
    );
  }
  return secret;
}

export function assertStripeEventMode(livemode: boolean) {
  const secretKey = process.env.STRIPE_SECRET_KEY ?? "";
  const configuredMode = secretKey.includes("_live_")
    ? "live"
    : secretKey.includes("_test_")
      ? "test"
      : null;
  if (configuredMode && livemode !== (configuredMode === "live")) {
    throw new BillingConfigurationError("Stripe event mode does not match the configured key.");
  }
}

export function getAppUrl() {
  const value =
    process.env.NEXTAUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    "http://127.0.0.1:3000";

  try {
    const url = new URL(value);
    // Loopback hosts may use plain HTTP so a local production build
    // (`next build` + `next start`) can run; public hosts still need HTTPS.
    const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username ||
      url.password ||
      (process.env.NODE_ENV === "production" && url.protocol !== "https:" && !isLoopback)
    ) {
      throw new Error("invalid_app_url");
    }
    return `${url.origin}${url.pathname.replace(/\/$/, "")}`;
  } catch {
    throw new BillingConfigurationError("The application URL is not configured safely.");
  }
}

export function requireStripeHostedUrl(value: string | null | undefined) {
  const safeUrl = getSafeStripeHostedUrl(value);
  if (!safeUrl) throw new BillingConfigurationError("Stripe returned an invalid hosted URL.");
  return safeUrl;
}

export function getSafeStripeHostedUrl(value: string | null | undefined) {
  if (!value) return null;

  try {
    const url = new URL(value);
    const stripeHost = url.hostname === "stripe.com" || url.hostname.endsWith(".stripe.com");
    if (url.protocol !== "https:" || !stripeHost || url.username || url.password) {
      throw new Error("invalid_stripe_url");
    }
    return url.href;
  } catch {
    return null;
  }
}

export function isStripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);
}
