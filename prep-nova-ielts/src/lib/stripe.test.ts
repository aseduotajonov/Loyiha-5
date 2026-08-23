import assert from "node:assert/strict";
import test from "node:test";
import { assertStripeEventMode, requireStripeHostedUrl } from "./stripe";

test("accepts only HTTPS Stripe-hosted redirect URLs", () => {
  assert.equal(
    requireStripeHostedUrl("https://checkout.stripe.com/c/pay/example"),
    "https://checkout.stripe.com/c/pay/example",
  );
  assert.throws(() => requireStripeHostedUrl("https://stripe.com.evil.example/checkout"));
  assert.throws(() => requireStripeHostedUrl("http://checkout.stripe.com/checkout"));
});

test("rejects webhook events from a different Stripe mode", () => {
  const previous = process.env.STRIPE_SECRET_KEY;
  process.env.STRIPE_SECRET_KEY = "sk_test_example";
  try {
    assert.doesNotThrow(() => assertStripeEventMode(false));
    assert.throws(() => assertStripeEventMode(true));
  } finally {
    if (previous === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previous;
  }
});
