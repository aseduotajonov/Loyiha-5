import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { CheckoutButton } from "../src/components/billing/checkout-button";

const highlightedBasic = renderToStaticMarkup(
  <CheckoutButton planSlug="basic" authenticated={false} contrastOnDark priceLabel="$19" />,
);

for (const requiredClass of [
  "border-white",
  "bg-white",
  "text-[#111827]",
  "hover:bg-[#e2e8f0]",
  "active:bg-[#cbd5e1]",
  "focus-visible:ring-white",
  "disabled:bg-[#cbd5e1]",
]) {
  assert.match(
    highlightedBasic,
    new RegExp(escapeRegExp(requiredClass)),
    `Highlighted Basic CTA is missing ${requiredClass}`,
  );
}

assert.match(highlightedBasic, />Sign in to upgrade</);
assert.match(highlightedBasic, /callbackUrl=%2Fpricing%3Fplan%3Dbasic/);

const authenticatedBasic = renderToStaticMarkup(
  <CheckoutButton planSlug="basic" authenticated contrastOnDark priceLabel="$19" />,
);

assert.match(authenticatedBasic, /id="promotion-code-basic"/);
assert.match(authenticatedBasic, />Review purchase</);

const unavailableBasic = renderToStaticMarkup(
  <CheckoutButton
    planSlug="basic"
    authenticated
    contrastOnDark
    checkoutAvailable={false}
    priceLabel="$19"
  />,
);

assert.match(unavailableBasic, /disabled=""/);
assert.match(unavailableBasic, />Paid checkout unavailable</);
assert.match(unavailableBasic, /Free plan/);

console.log("Pricing CTA rendering regression checks passed.");

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
