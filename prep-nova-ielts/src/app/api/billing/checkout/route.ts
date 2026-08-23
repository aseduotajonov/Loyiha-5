import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { BillingRequestError, createCheckoutSession } from "@/lib/billing";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { BillingConfigurationError } from "@/lib/stripe";
import { checkoutSchema } from "@/lib/validations/billing";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const parsed = checkoutSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Select a valid paid plan." }, { status: 400 });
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
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof BillingConfigurationError) {
      console.error("Stripe Checkout configuration error", error.message);
      return NextResponse.json(
        { error: "Paid checkout is temporarily unavailable." },
        { status: 503 },
      );
    }
    console.error("Stripe Checkout creation failed", error);
    return NextResponse.json({ error: "Unable to start Stripe Checkout." }, { status: 502 });
  }
}
