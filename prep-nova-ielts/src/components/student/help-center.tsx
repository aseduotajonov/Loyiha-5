"use client";

import { SPEAKING_ENABLED } from "@/constants/speaking";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  PrepNovaIcon,
  PrepNovaStateIllustration,
  type PrepNovaIconName,
} from "@/components/prepnova/prepnova-assets";

type HelpAnswer = { question: string; answer: string };
type HelpEntry = HelpAnswer & { id: string };

const helpTopics: Array<{
  href: string;
  icon: PrepNovaIconName;
  label: string;
  description: string;
}> = [
  {
    href: "/dashboard",
    icon: "learn-improve",
    label: "Getting started",
    description: "Set your goal and choose the next useful activity.",
  },
  {
    href: "/tests",
    icon: "all-tests",
    label: "Tests & practice",
    description: "Find published tests, saved attempts, and review routes.",
  },
  {
    href: "/billing",
    icon: "credit-card",
    label: "Account & billing",
    description: "Review plan access, payments, and Stripe management.",
  },
  {
    href: "/writing/submissions",
    icon: "feedback",
    label: "AI feedback",
    description:
      SPEAKING_ENABLED
        ? "Understand the connected Writing and Speaking feedback flows."
        : "Understand how Writing feedback works.",
  },
];

export function HelpCenter({
  faqs,
  supportEmail,
}: {
  faqs: HelpAnswer[];
  supportEmail: string | null;
}) {
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const entries = useMemo<HelpEntry[]>(
    () =>
      faqs.map((faq, index) => ({ ...faq, id: `help-question-${index + 1}` })),
    [faqs],
  );
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return entries;
    return entries.filter((faq) =>
      `${faq.question} ${faq.answer}`.toLowerCase().includes(normalized),
    );
  }, [entries, query]);
  const deviceGuide = entries.find((faq) =>
    /devices supported/i.test(faq.question),
  );
  const microphoneGuide = entries.find((faq) =>
    /microphone permission/i.test(faq.question),
  );

  useEffect(() => {
    function openHashAnswer() {
      const hash = window.location.hash.slice(1);
      if (entries.some((entry) => entry.id === hash)) setOpenId(hash);
    }

    const frame = requestAnimationFrame(openHashAnswer);
    window.addEventListener("hashchange", openHashAnswer);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", openHashAnswer);
    };
  }, [entries]);

  function openAnswer(id: string) {
    setQuery("");
    setOpenId(id);
    window.history.replaceState(null, "", `#${id}`);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document
          .getElementById(id)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
  }

  return (
    <div className="grid gap-6">
      <section className="pn-learner-hero pn-tone-sky rounded-[28px] px-6 py-10 text-center sm:px-10 sm:py-14">
        <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
          <PrepNovaIcon name="help-center" className="h-3.5 w-3.5" />
          PrepNova Help Center
        </p>
        <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
          How can we{" "}
          <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
            help?
          </span>
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-white/70">
          Search verified answers about practice, feedback, account access,
          and plan management.
        </p>
        <label className="relative mx-auto mt-7 block max-w-xl text-left">
          <span className="sr-only">Search help answers</span>
          <PrepNovaIcon
            name="search"
            className="pointer-events-none absolute left-5 top-1/2 z-10 h-5 w-5 -translate-y-1/2 text-[#5d6890]"
          />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpenId(null);
            }}
            className="pn-hero-search min-h-14 w-full rounded-2xl border-0 pl-14 pr-14 text-[15px] outline-none"
            placeholder="Search for answers"
            type="search"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-xl text-[#5d6890] hover:bg-[#eef2ff] hover:text-[#17213f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Clear help search"
            >
              <PrepNovaIcon name="close" className="h-4 w-4" />
            </button>
          ) : null}
        </label>
      </section>

      <section aria-labelledby="help-topics-title">
        <h2 id="help-topics-title" className="sr-only">
          Help topics
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {helpTopics.map((topic) => (
            <Link
              key={topic.href}
              href={topic.href}
              className="glass-card glass-card-interactive group flex min-h-36 flex-col rounded-3xl border p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-primary to-[#6366f1] text-white shadow-[0_8px_18px_rgba(49,87,225,0.28)]">
                  <PrepNovaIcon name={topic.icon} className="h-5 w-5" />
                </span>
                <PrepNovaIcon
                  name="arrow-right"
                  className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary"
                />
              </div>
              <h3 className="mt-4 text-sm font-bold group-hover:text-primary">
                {topic.label}
              </h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {topic.description}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(17rem,0.55fr)]">
        <div className="glass-panel rounded-3xl border p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold">
              {query ? "Search results" : "Popular questions"}
            </h2>
            <span className="rounded-full bg-primary-subtle px-3 py-1 text-[11px] font-bold text-primary">
              {filtered.length} {filtered.length === 1 ? "answer" : "answers"}
            </span>
          </div>

          {filtered.length ? (
            <div className="mt-4 grid gap-2">
              {filtered.map((faq, index) => {
                const expanded = openId === faq.id;
                const panelId = `${faq.id}-answer`;
                return (
                  <article
                    key={faq.id}
                    id={faq.id}
                    className={`scroll-mt-28 overflow-hidden rounded-2xl border transition-colors ${expanded ? "border-primary/30 bg-primary-subtle/40" : "border-border/70"}`}
                  >
                    <h3>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={panelId}
                        onClick={() => setOpenId(expanded ? null : faq.id)}
                        className="flex min-h-14 w-full items-center gap-4 px-4 py-3 text-left text-sm font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5"
                      >
                        <span
                          aria-hidden="true"
                          className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[11px] font-bold tabular-nums ${expanded ? "bg-primary text-white" : "bg-muted text-muted-foreground"}`}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="flex-1">{faq.question}</span>
                        <PrepNovaIcon
                          name="chevron-down"
                          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${expanded ? "rotate-180 text-primary" : ""}`}
                        />
                      </button>
                    </h3>
                    <div
                      id={panelId}
                      role="region"
                      aria-label={faq.question}
                      hidden={!expanded}
                      className="px-4 pb-5 pl-[3.75rem] text-sm leading-6 text-muted-foreground sm:px-5 sm:pl-[4.25rem]"
                    >
                      {faq.answer}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="mt-4 grid justify-items-center rounded-2xl border border-dashed border-border py-8 text-center">
              <PrepNovaStateIllustration
                name="help-search"
                className="h-36 w-36"
              />
              <p className="mt-3 text-sm font-bold">No matching answer</p>
              <p className="mt-1 max-w-sm px-4 text-xs leading-5 text-muted-foreground">
                Try a shorter phrase, clear the search, or open one of the
                verified topic routes.
              </p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-4 min-h-11 rounded-lg px-4 text-xs font-bold text-primary hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Show all questions
              </button>
            </div>
          )}
        </div>

        <aside className="grid h-fit gap-4">
          <section
            className="pn-learner-hero pn-tone-sky rounded-3xl p-6"
            aria-labelledby="contact-support-title"
          >
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/12 text-white">
              <PrepNovaIcon name="help-center" className="h-5 w-5" />
            </span>
            <h2
              id="contact-support-title"
              className="mt-4 text-lg font-bold text-white"
            >
              Contact support
            </h2>
            {supportEmail ? (
              <>
                <p className="mt-2 text-xs leading-5 text-white/70">
                  Email is the configured direct support channel for this
                  deployment.
                </p>
                <a
                  href={`mailto:${supportEmail}`}
                  className="mt-5 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-[#0d1530] transition hover:bg-[#eef2ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 dark:bg-white dark:text-[#0d1530]"
                >
                  <PrepNovaIcon name="mail" className="h-4 w-4" />
                  Email support
                </a>
              </>
            ) : (
              <div
                className="mt-3 rounded-2xl bg-white/[0.08] p-4 text-xs leading-5 text-white/70"
                role="status"
              >
                Direct email and live chat are not configured. Use the verified
                answers and account tools on this page.
              </div>
            )}
          </section>

          <section
            className="glass-card rounded-3xl border p-5"
            aria-labelledby="self-service-title"
          >
            <h2 id="self-service-title" className="text-sm font-bold">
              Self-service
            </h2>
            <div className="mt-3 grid">
              <SupportLink href="/billing" icon="credit-card">
                Manage Account & Plan
              </SupportLink>
              <SupportLink href="/profile" icon="settings">
                Open Settings
              </SupportLink>
              <SupportLink href="/privacy" icon="shield">
                Review privacy information
              </SupportLink>
            </div>
          </section>
        </aside>
      </section>

      {deviceGuide || microphoneGuide ? (
        <section
          className="glass-panel grid gap-4 rounded-3xl border p-5 sm:p-6 md:grid-cols-2"
          aria-labelledby="setup-guides-title"
        >
          <h2 id="setup-guides-title" className="sr-only">
            Test-day and device guidance
          </h2>
          {deviceGuide ? (
            <Guide
              icon="devices"
              title="Using PrepNova on your device"
              description={deviceGuide.answer}
              onOpen={() => openAnswer(deviceGuide.id)}
            />
          ) : null}
          {microphoneGuide ? (
            <Guide
              icon="microphone"
              title="Speaking microphone setup"
              description={microphoneGuide.answer}
              onOpen={() => openAnswer(microphoneGuide.id)}
            />
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

function SupportLink({
  href,
  icon,
  children,
}: {
  href: string;
  icon: PrepNovaIconName;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-11 items-center gap-3 border-b border-border/60 text-xs font-bold text-primary last:border-0 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <PrepNovaIcon name={icon} className="h-4 w-4" />
      <span className="flex-1">{children}</span>
      <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
    </Link>
  );
}

function Guide({
  icon,
  title,
  description,
  onOpen,
}: {
  icon: PrepNovaIconName;
  title: string;
  description: string;
  onOpen: () => void;
}) {
  return (
    <article className="flex gap-4 rounded-2xl border border-border/70 bg-muted/50 p-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-subtle text-primary">
        <PrepNovaIcon name={icon} className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <h3 className="text-sm font-bold">{title}</h3>
        <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
          {description}
        </p>
        <button
          type="button"
          onClick={onOpen}
          className="mt-2 min-h-11 text-xs font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Open related answer
        </button>
      </div>
    </article>
  );
}
