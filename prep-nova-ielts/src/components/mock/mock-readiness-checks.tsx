"use client";

import { useEffect, useState } from "react";
import {
  PrepNovaIcon,
  type PrepNovaIconName,
} from "@/components/prepnova/prepnova-assets";

type MicrophoneState =
  "idle" | "checking" | "ready" | "blocked" | "unsupported";

export function MockReadinessChecks({
  durationMinutes,
  requiresAudio,
  requiresMicrophone,
}: {
  durationMinutes: number;
  requiresAudio: boolean;
  requiresMicrophone: boolean;
}) {
  const [online, setOnline] = useState<boolean | null>(null);
  const [audioSupported, setAudioSupported] = useState<boolean | null>(null);
  const [microphone, setMicrophone] = useState<MicrophoneState>("idle");

  useEffect(() => {
    const updateConnection = () => setOnline(window.navigator.onLine);
    const initializeId = window.setTimeout(() => {
      updateConnection();
      setAudioSupported(typeof window.Audio !== "undefined");
    }, 0);
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.clearTimeout(initializeId);
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  async function checkMicrophone() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicrophone("unsupported");
      return;
    }

    setMicrophone("checking");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setMicrophone("ready");
    } catch {
      setMicrophone("blocked");
    }
  }

  return (
    <section
      className="glass-panel rounded-[22px] border p-5 sm:p-6"
      aria-labelledby="mock-readiness-title"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
            Before you begin
          </p>
          <h2 id="mock-readiness-title" className="mt-2 text-lg font-bold">
            Check your setup
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Nothing is submitted or started by these checks.
          </p>
        </div>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-subtle text-primary">
          <PrepNovaIcon name="shield" className="h-5 w-5" />
        </span>
      </div>

      <ul className="mt-5 grid gap-3">
        <ReadinessRow
          icon="wifi"
          label="Internet connection"
          detail={
            online == null
              ? "Checking connection…"
              : online
                ? "Connected"
                : "Offline — reconnect before starting"
          }
          state={online == null ? "neutral" : online ? "ready" : "warning"}
        />
        {requiresAudio ? (
          <ReadinessRow
            icon="headphones"
            label="Listening audio"
            detail={
              audioSupported == null
                ? "Checking browser audio…"
                : audioSupported
                  ? "Browser audio is available; connect headphones and set volume now"
                  : "This browser cannot play the required audio"
            }
            state={
              audioSupported == null
                ? "neutral"
                : audioSupported
                  ? "ready"
                  : "warning"
            }
          />
        ) : null}
        {requiresMicrophone ? (
          <li className="flex gap-3 rounded-xl border border-border/75 bg-white/75 p-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-subtle text-primary">
              <PrepNovaIcon name="microphone" className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold">Speaking microphone</p>
                <button
                  type="button"
                  onClick={checkMicrophone}
                  disabled={microphone === "checking"}
                  className="min-h-11 rounded-lg border border-primary/25 bg-primary-subtle px-3 text-xs font-bold text-primary transition hover:bg-primary/10 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {microphone === "checking"
                    ? "Checking…"
                    : microphone === "ready"
                      ? "Check again"
                      : "Check microphone"}
                </button>
              </div>
              <p
                className="mt-1 text-xs leading-5 text-muted-foreground"
                aria-live="polite"
              >
                {microphone === "ready"
                  ? "Microphone access is ready."
                  : microphone === "blocked"
                    ? "Access was blocked. Allow microphone access in browser settings, then retry."
                    : microphone === "unsupported"
                      ? "This browser cannot request microphone access."
                      : "Your browser will ask for permission only when you run this check."}
              </p>
            </div>
          </li>
        ) : null}
        <ReadinessRow
          icon="timer"
          label="Uninterrupted study time"
          detail={`Allow about ${durationMinutes} minutes. Section order and timing come from this published mock.`}
          state="neutral"
        />
      </ul>
    </section>
  );
}

function ReadinessRow({
  icon,
  label,
  detail,
  state,
}: {
  icon: PrepNovaIconName;
  label: string;
  detail: string;
  state: "ready" | "warning" | "neutral";
}) {
  return (
    <li className="flex gap-3 rounded-xl border border-border/75 bg-white/75 p-3">
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
          state === "ready"
            ? "bg-success-subtle text-success"
            : state === "warning"
              ? "bg-warning-subtle text-warning"
              : "bg-primary-subtle text-primary"
        }`}
      >
        <PrepNovaIcon
          name={
            state === "ready" ? "check" : state === "warning" ? "warning" : icon
          }
          className="h-4 w-4"
        />
      </span>
      <div>
        <p className="text-sm font-bold">{label}</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{detail}</p>
      </div>
    </li>
  );
}
