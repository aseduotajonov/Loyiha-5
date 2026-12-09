"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { CheckoutReviewDialog } from "@/components/billing/checkout-review-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function CheckoutButton({
  planSlug,
  authenticated,
  currentPlanSlug,
  contrastOnDark = false,
  checkoutAvailable = true,
  manageExistingSubscription = false,
  priceLabel,
  intervalLabel = "month",
  recurring = true,
}: {
  planSlug: "basic" | "premium";
  authenticated: boolean;
  currentPlanSlug?: string;
  contrastOnDark?: boolean;
  checkoutAvailable?: boolean;
  manageExistingSubscription?: boolean;
  priceLabel: string;
  intervalLabel?: string;
  recurring?: boolean;
}) {
  const [couponCode, setCouponCode] = useState("");
  const [promoOpen, setPromoOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  // Only the highlighted (popular) plan gets the strong button, so the page
  // recommends one plan instead of two.
  const actionVariant = contrastOnDark ? "pricingContrast" : "outline";

  if (currentPlanSlug === planSlug || manageExistingSubscription) {
    return (
      <Button asChild className="w-full" variant={actionVariant}>
        <Link href="/billing">
          {manageExistingSubscription ? "Manage or change plan" : "Manage current plan"}
        </Link>
      </Button>
    );
  }

  if (!checkoutAvailable) {
    return (
      <div className="grid gap-2">
        <Button type="button" className="w-full" variant={actionVariant} disabled>
          Paid checkout unavailable
        </Button>
        <p className={contrastOnDark ? "text-sm text-white/75" : "text-sm text-muted-foreground"}>
          You can continue with the Free plan while paid checkout is unavailable.
        </p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <Button asChild className="w-full" variant={actionVariant}>
        <Link
          href={`/login?callbackUrl=${encodeURIComponent(
            `/pricing?plan=${planSlug}#plan-${planSlug}`,
          )}`}
        >
          Sign in to upgrade
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </Button>
    );
  }

  function startCheckout() {
    startTransition(async () => {
      setMessage(null);
      try {
        const response = await fetch("/api/billing/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ planSlug, couponCode: couponCode.trim() || undefined }),
        });
        const body = (await response.json().catch(() => null)) as {
          url?: string;
          error?: string;
        } | null;
        if (!response.ok || !body?.url) {
          setReviewOpen(false);
          setMessage(body?.error ?? "Unable to start checkout. Try again.");
          return;
        }
        window.location.assign(body.url);
      } catch {
        setReviewOpen(false);
        setMessage("Unable to reach checkout. Check your connection and try again.");
      }
    });
  }

  return (
    <div className="grid gap-3">
      {promoOpen ? (
      <div className="grid gap-2">
        <label
          htmlFor={`promotion-code-${planSlug}`}
          className={contrastOnDark ? "text-sm font-medium text-white" : "text-sm font-medium"}
        >
          Promotion code <span className="font-normal opacity-75">(optional)</span>
        </label>
        <Input
          id={`promotion-code-${planSlug}`}
          value={couponCode}
          onChange={(event) => setCouponCode(event.target.value.toUpperCase())}
          placeholder="Enter code"
          autoComplete="off"
          maxLength={50}
          className={
            contrastOnDark
              ? "border-white/40 bg-white text-[#111827] placeholder:text-[#667085] focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111827]"
              : undefined
          }
          autoFocus
        />
      </div>
      ) : null}
      <Button
        type="button"
        className="w-full"
        variant={actionVariant}
        disabled={isPending}
        onClick={() => setReviewOpen(true)}
        aria-busy={isPending}
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        )}
        {isPending ? "Opening Stripe Checkout..." : "Review purchase"}
      </Button>
      {!promoOpen ? (
        <button
          type="button"
          onClick={() => setPromoOpen(true)}
          className={`justify-self-center rounded text-xs font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            contrastOnDark ? "text-white/75" : "text-muted-foreground"
          }`}
        >
          Have a promotion code?
        </button>
      ) : null}
      {message ? (
        <p
          className={contrastOnDark ? "text-sm text-[#fecaca]" : "text-sm text-destructive"}
          role="alert"
        >
          {message}
        </p>
      ) : null}
      <CheckoutReviewDialog
        open={reviewOpen}
        planName={planSlug === "basic" ? "Basic" : "Premium"}
        priceLabel={priceLabel}
        intervalLabel={intervalLabel}
        recurring={recurring}
        promotionCode={couponCode.trim() || undefined}
        loading={isPending}
        onClose={() => setReviewOpen(false)}
        onConfirm={startCheckout}
      />
    </div>
  );
}
