"use client";

import { useEffect, useRef } from "react";
import { AlertCircle, Save } from "lucide-react";
import { Button } from "@/components/ui/button";

type ExitAttemptDialogProps = {
  open: boolean;
  saving: boolean;
  saveFailed: boolean;
  saveMessage?: string | null;
  onClose: () => void;
  onSaveAndExit: () => void;
  onExitWithoutSaving: () => void;
};

export function ExitAttemptDialog({
  open,
  saving,
  saveFailed,
  saveMessage,
  onClose,
  onSaveAndExit,
  onExitWithoutSaving,
}: ExitAttemptDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const savingRef = useRef(saving);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    savingRef.current = saving;
  }, [saving]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    (closeRef.current ?? dialogRef.current)?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !savingRef.current) {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) {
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

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      restoreFocusRef.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] grid place-items-end bg-foreground/45 p-0 sm:place-items-center sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="exit-attempt-title"
        aria-describedby="exit-attempt-description"
        aria-busy={saving}
        tabIndex={-1}
        className="safe-bottom w-full max-w-lg rounded-t-2xl border border-border bg-surface p-5 shadow-[0_24px_64px_rgba(16,24,40,0.24)] sm:rounded-2xl sm:p-6"
      >
        <h2 id="exit-attempt-title" className="text-xl font-semibold text-foreground">
          Save before leaving?
        </h2>
        <p id="exit-attempt-description" className="mt-2 text-sm leading-6 text-muted-foreground">
          PrepNova will save your current answers, review marks, position, and remaining time before
          leaving this test.
        </p>

        {saveFailed ? (
          <div
            role="alert"
            className="mt-4 flex gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm leading-6 text-destructive"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <p>
              {saveMessage ?? "Your latest changes could not be saved."} Stay and retry when your
              connection is available, or leave knowing those changes may be lost.
            </p>
          </div>
        ) : (
          <div className="mt-4 flex gap-3 rounded-md bg-primary-subtle p-3 text-sm leading-6 text-foreground">
            <Save className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <p>You will return to the same saved attempt the next time you open it.</p>
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            ref={closeRef}
            type="button"
            variant="outline"
            disabled={saving}
            onClick={onClose}
          >
            Stay in test
          </Button>
          {saveFailed ? (
            <Button
              type="button"
              variant="destructive"
              disabled={saving}
              onClick={onExitWithoutSaving}
            >
              Exit without latest changes
            </Button>
          ) : null}
          <Button type="button" disabled={saving} onClick={onSaveAndExit}>
            {saving ? "Saving..." : saveFailed ? "Retry save and exit" : "Save and exit"}
          </Button>
        </div>
      </div>
    </div>
  );
}
