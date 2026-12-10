import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { BillingRequestError, createCheckoutSession } from "@/lib/billing";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { BillingConfigurationError } from "@/lib/stripe";
import { checkoutSchema } from "@/lib/validations/billing";
import { limitUser } from "@/lib/rate-limit";
import {
  createLocalCheckout,
  getCheckoutProviders,
  LocalCheckoutError,
} from "@/lib/local-payments";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  const limited = await limitUser(session.user.id, "checkout");
  if (limited) return limited;
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  const parsed = checkoutSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Select a valid paid plan." },
      { status: 400 },
    );
  }

  const provider = parsed.data.provider ?? getCheckoutProviders()[0];
  if (provider === "payme" || provider === "click") {
    try {
      const checkout = await createLocalCheckout({
        userId: session.user.id,
        planSlug: parsed.data.planSlug,
        provider,
      });
      return NextResponse.json(checkout);
    } catch (error) {
      if (error instanceof LocalCheckoutError) {
        return NextResponse.json(
          { error: error.message },
          { status: error.status },
        );
      }
      if (error instanceof BillingConfigurationError) {
        return NextResponse.json(
          { error: "This payment method is temporarily unavailable." },
          { status: 503 },
        );
      }
      console.error(`${provider} checkout creation failed`, error);
      return NextResponse.json(
        { error: "Unable to start the payment." },
        { status: 502 },
      );
    }
  }

  try {
    const checkout = await createCheckoutSession({
      userId: session.user.id,
      planSlug: parsed.data.planSlug,
      couponCode: parsed.data.couponCode,
    });
    return NextResponse.json(checkout);
  } catch (error) {
    if (error instanceof BillingRequestError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    if (error instanceof BillingConfigurationError) {
      console.error("Stripe Checkout configuration error", error.message);
      return NextResponse.json(
        { error: "Paid checkout is temporarily unavailable." },
        { status: 503 },
      );
    }
    console.error("Stripe Checkout creation failed", error);
    return NextResponse.json(
      { error: "Unable to start Stripe Checkout." },
      { status: 502 },
    );
  }
}
