"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ExternalLink, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";

type CheckoutReviewDialogProps = {
  open: boolean;
  planName: string;
  priceLabel: string;
  intervalLabel: string;
  recurring: boolean;
  promotionCode?: string;
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

export function CheckoutReviewDialog({
  open,
  planName,
  priceLabel,
  intervalLabel,
  recurring,
  promotionCode,
  loading,
  onClose,
  onConfirm,
}: CheckoutReviewDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !loading) {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      restoreFocusRef.current?.focus();
    };
  }, [loading, onClose, open]);

  if (!open || typeof document === "undefined") return null;

  // Portal to <body>: pricing cards use transforms/backdrop filters, which turn
  // `position: fixed` into card-relative positioning and clip the dialog.
  return createPortal(
    <div
      className="fixed inset-0 z-[100] grid place-items-end bg-black/60 backdrop-blur-sm sm:place-items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-review-title"
        aria-describedby="checkout-review-description"
        className="safe-bottom max-h-[92svh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-border bg-surface p-5 shadow-2xl sm:rounded-2xl sm:p-6"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-md bg-primary-subtle text-primary">
          <LockKeyhole className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 id="checkout-review-title" className="mt-4 text-2xl font-semibold text-foreground">
          Review your purchase
        </h2>
        <p
          id="checkout-review-description"
          className="mt-2 text-sm leading-6 text-muted-foreground"
        >
          PrepNova will open Stripe&apos;s secure checkout only after you confirm this summary.
        </p>

        <dl className="mt-5 divide-y divide-border rounded-lg border border-border">
          <SummaryRow label="Plan" value={planName} />
          <SummaryRow
            label="Price"
            value={recurring ? `${priceLabel} / ${intervalLabel}` : `${priceLabel} one-time`}
          />
          <SummaryRow
            label="Billing"
            value={
              recurring ? `Renews every ${intervalLabel} until canceled` : "No recurring renewal"
            }
          />
          <SummaryRow
            label="Total"
            value={
              promotionCode
                ? "Stripe confirms the discounted total"
                : "Stripe confirms the final total"
            }
          />
          {promotionCode ? <SummaryRow label="Promotion code" value={promotionCode} /> : null}
        </dl>

        <div className="mt-5 grid gap-3 text-sm leading-6 text-muted-foreground">
          {recurring ? (
            <p>
              Billing links to Stripe&apos;s customer portal for available payment, plan, and
              cancellation actions. PrepNova applies access changes only from signed Stripe events.
            </p>
          ) : null}
          <p>
            No automatic refund promise is made. Review the{" "}
            <Link className="font-medium text-primary hover:underline" href="/terms">
              Terms
            </Link>{" "}
            and{" "}
            <Link className="font-medium text-primary hover:underline" href="/contact">
              contact support
            </Link>{" "}
            before purchasing if refund eligibility matters to you.
          </p>
          <p className="inline-flex items-center gap-2 font-medium text-foreground">
            <ExternalLink className="h-4 w-4 text-primary" aria-hidden="true" />
            Card details are entered on Stripe, not stored by PrepNova.
          </p>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            ref={closeRef}
            type="button"
            variant="outline"
            disabled={loading}
            onClick={onClose}
          >
            Back to pricing
          </Button>
          <Button type="button" disabled={loading} aria-busy={loading} onClick={onConfirm}>
            {loading ? "Opening Stripe..." : "Continue to Stripe"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[0.7fr_1.3fr] gap-3 px-4 py-3 text-sm">
      <dt className="font-medium text-muted-foreground">{label}</dt>
      <dd className="break-words text-right font-semibold text-foreground">{value}</dd>
    </div>
  );
}
