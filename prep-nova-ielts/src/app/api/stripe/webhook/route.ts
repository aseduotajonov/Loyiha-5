import { NextResponse } from "next/server";
import {
  processStripeWebhook,
  StripeWebhookInProgressError,
} from "@/lib/stripe-webhook";
import {
  assertStripeEventMode,
  BillingConfigurationError,
  getStripeClient,
  getStripeWebhookSecret,
} from "@/lib/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing Stripe signature." }, { status: 400 });
  }

  try {
    const payload = await request.text();
    const event = getStripeClient().webhooks.constructEvent(
      payload,
      signature,
      getStripeWebhookSecret(),
    );
    assertStripeEventMode(event.livemode);
    const result = await processStripeWebhook(event);
    return NextResponse.json({ received: true, duplicate: result.duplicate });
  } catch (error) {
    if (error instanceof StripeWebhookInProgressError) {
      return NextResponse.json({ error: "Stripe webhook is still processing." }, { status: 503 });
    }
    if (error instanceof BillingConfigurationError) {
      console.error("Stripe webhook configuration error", error.message);
      return NextResponse.json({ error: "Stripe webhook is unavailable." }, { status: 503 });
    }
    const message = error instanceof Error ? error.message : "Invalid webhook payload.";
    console.error("Stripe webhook processing failed", message);
    return NextResponse.json({ error: "Invalid Stripe webhook." }, { status: 400 });
  }
}
