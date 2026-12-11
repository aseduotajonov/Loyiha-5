"use client";

import { useEffect, useRef } from "react";
import { AlertCircle, CheckCircle2, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";

type SubmissionReviewDialogProps = {
  open: boolean;
  title?: string;
  answered: number;
  total: number;
  marked: number;
  submitting?: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

export function SubmissionReviewDialog({
  open,
  title = "Review before submitting",
  answered,
  total,
  marked,
  submitting = false,
  onClose,
  onConfirm,
}: SubmissionReviewDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const submittingRef = useRef(submitting);
  const unanswered = Math.max(total - answered, 0);

  useEffect(() => {
    onCloseRef.current = onClose;
    submittingRef.current = submitting;
  }, [onClose, submitting]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    (closeRef.current ?? dialogRef.current)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submittingRef.current) {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = getFocusableElements(dialogRef.current);
      if (!focusable.length) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }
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

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      restoreFocusRef.current?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (open && submitting) dialogRef.current?.focus();
  }, [open, submitting]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] grid place-items-end bg-foreground/45 p-0 sm:place-items-center sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="submission-review-title"
        aria-describedby="submission-review-description"
        aria-busy={submitting}
        tabIndex={-1}
        className="safe-bottom w-full max-w-lg rounded-t-2xl border border-border bg-surface p-5 shadow-[0_24px_64px_rgba(16,24,40,0.24)] sm:rounded-2xl sm:p-6"
      >
        <h2 id="submission-review-title" className="text-xl font-semibold text-foreground">
          {title}
        </h2>
        <p
          id="submission-review-description"
          className="mt-2 text-sm leading-6 text-muted-foreground"
        >
          Submission ends this attempt. Review unresolved questions before confirming.
        </p>

        <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-md bg-success-subtle p-3">
            <CheckCircle2 className="mx-auto h-5 w-5 text-success" aria-hidden="true" />
            <dt className="mt-1 text-xs font-semibold text-success">Answered</dt>
            <dd className="text-xl font-semibold text-foreground">{answered}</dd>
          </div>
          <div className="rounded-md bg-warning-subtle p-3">
            <AlertCircle className="mx-auto h-5 w-5 text-warning" aria-hidden="true" />
            <dt className="mt-1 text-xs font-semibold text-warning">Unanswered</dt>
            <dd className="text-xl font-semibold text-foreground">{unanswered}</dd>
          </div>
          <div className="rounded-md bg-primary-subtle p-3">
            <Flag className="mx-auto h-5 w-5 text-primary" aria-hidden="true" />
            <dt className="mt-1 text-xs font-semibold text-primary">Marked</dt>
            <dd className="text-xl font-semibold text-foreground">{marked}</dd>
          </div>
        </dl>

        {unanswered || marked ? (
          <p className="mt-4 rounded-md border border-warning/30 bg-warning-subtle p-3 text-sm leading-6 text-warning">
            {unanswered ? `${unanswered} unanswered. ` : ""}
            {marked ? `${marked} marked for review.` : ""} Close this dialog to revisit them.
          </p>
        ) : (
          <p className="mt-4 rounded-md bg-success-subtle p-3 text-sm text-success">
            Every question has an answer and none are marked for review.
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            ref={closeRef}
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={onClose}
          >
            Return to questions
          </Button>
          <Button type="button" disabled={submitting} onClick={onConfirm}>
            {submitting ? "Submitting..." : "Submit attempt"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function getFocusableElements(container: HTMLElement | null) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  );
}
