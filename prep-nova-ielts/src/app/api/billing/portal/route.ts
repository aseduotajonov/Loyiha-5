import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { BillingRequestError, createCustomerPortalSession } from "@/lib/billing";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { BillingConfigurationError } from "@/lib/stripe";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    return NextResponse.json(await createCustomerPortalSession(session.user.id));
  } catch (error) {
    if (error instanceof BillingRequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof BillingConfigurationError) {
      console.error("Stripe portal configuration error", error.message);
      return NextResponse.json(
        { error: "Billing management is temporarily unavailable." },
        { status: 503 },
      );
    }
    console.error("Stripe portal creation failed", error);
    return NextResponse.json(
      { error: "Unable to open the Stripe billing portal." },
      { status: 502 },
    );
  }
}
