import Link from "next/link";
import {
  PrepNovaIcon,
  type PrepNovaIconName,
} from "@/components/prepnova/prepnova-assets";
import { ProfileForm } from "@/components/student/profile-form";
import {
  SettingsNavigation,
  type SettingsSection,
} from "@/components/student/settings-navigation";
import { StudentShell } from "@/components/student/student-shell";
import { requireAuth } from "@/lib/rbac";
import { getStudentProfile } from "@/lib/student-dashboard";

export const dynamic = "force-dynamic";

type ProfilePageProps = {
  searchParams: Promise<{ section?: string }>;
};

export default async function ProfilePage({ searchParams }: ProfilePageProps) {
  const [session, query] = await Promise.all([
    requireAuth("/profile"),
    searchParams,
  ]);
  const user = await getStudentProfile(session.user.id);
  const active = normalizeSection(query.section);
  const displayName = user.name?.trim() || "Student";

  return (
    <StudentShell
      title="Settings"
      description="Manage the profile and study preferences PrepNova currently supports."
    >
      <div className="grid gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <SettingsNavigation active={active} />

        <div className="min-w-0">
          {active === "profile" ? (
            <section
              className="glass-panel rounded-[22px] border"
              aria-labelledby="personal-information-title"
            >
              <div className="border-b border-border/70 px-5 py-5 sm:px-7">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-subtle text-primary">
                    <PrepNovaIcon name="account" className="h-5 w-5" />
                  </span>
                  <div>
                    <h2
                      id="personal-information-title"
                      className="text-base font-bold"
                    >
                      Personal information
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Your current learner identity and sign-in email.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-7 p-5 sm:p-7">
                <div className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-white/55 p-4 sm:flex-row sm:items-center">
                  {user.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.image}
                      alt=""
                      className="h-20 w-20 shrink-0 rounded-full object-cover ring-1 ring-border"
                    />
                  ) : (
                    <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary text-2xl font-bold text-white">
                      {initials(displayName)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold">Profile photo</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {user.image
                        ? "This image comes from your existing account record."
                        : "Profile photo upload is not connected, so your initials are shown instead."}
                    </p>
                  </div>
                </div>
                <ProfileForm user={user} mode="profile" />
              </div>
            </section>
          ) : null}

          {active === "study" ? (
            <section
              className="glass-panel rounded-[22px] border"
              aria-labelledby="study-preferences-title"
            >
              <div className="border-b border-border/70 px-5 py-5 sm:px-7">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-reading-subtle text-reading-strong">
                    <PrepNovaIcon name="learning" className="h-5 w-5" />
                  </span>
                  <div>
                    <h2
                      id="study-preferences-title"
                      className="text-base font-bold"
                    >
                      Study preferences
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Saved goals used by planning and recommendation features.
                    </p>
                  </div>
                </div>
              </div>
              <div className="p-5 sm:p-7">
                <ProfileForm user={user} mode="study" />
              </div>
            </section>
          ) : null}

          {active === "notifications" ? (
            <section
              className="glass-panel rounded-[22px] border"
              aria-labelledby="notification-settings-title"
            >
              <div className="border-b border-border/70 px-5 py-5 sm:px-7">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-subtle text-primary">
                    <PrepNovaIcon name="notification" className="h-5 w-5" />
                  </span>
                  <div>
                    <h2
                      id="notification-settings-title"
                      className="text-base font-bold"
                    >
                      Notifications
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Account updates currently stored by PrepNova.
                    </p>
                  </div>
                </div>
              </div>
              <div className="grid gap-5 p-5 sm:p-7">
                <div className="rounded-2xl border border-border/70 bg-white/60 p-5">
                  <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    <PrepNovaIcon name="info" className="h-4 w-4" />
                    Delivery preferences unavailable
                  </p>
                  <h3 className="mt-3 text-lg font-bold">
                    View real account notifications
                  </h3>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                    PrepNova stores and displays account notifications, but it
                    has no saved model for email, push, reminder, or per-channel
                    preferences. No inactive toggles are shown.
                  </p>
                  <Link
                    href="/notifications"
                    className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-primary px-5 text-sm font-bold text-white hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    Open notification center
                    <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </section>
          ) : null}

          {active === "security" ? (
            <section
              className="glass-panel rounded-[22px] border"
              aria-labelledby="privacy-security-title"
            >
              <div className="border-b border-border/70 px-5 py-5 sm:px-7">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-writing-subtle text-writing-strong">
                    <PrepNovaIcon name="shield" className="h-5 w-5" />
                  </span>
                  <div>
                    <h2
                      id="privacy-security-title"
                      className="text-base font-bold"
                    >
                      Privacy & security
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Only controls supported by the current account system.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid p-5 sm:p-7">
                <SecurityRow
                  icon="lock"
                  title="Password"
                  description="Password changes use PrepNova's verified email reset flow."
                  status="Available"
                  actionHref="/forgot-password"
                  actionLabel="Reset password"
                />
                <SecurityRow
                  icon="shield"
                  title="Two-step verification"
                  description="Two-step verification is not implemented in the current authentication system."
                  status="Not available"
                />
                <SecurityRow
                  icon="devices"
                  title="Active devices and sessions"
                  description="Signed JWT sessions do not include reliable device names, locations, or a revocation list, so device details are not invented."
                  status="Management unavailable"
                />
                <SecurityRow
                  icon="eye"
                  title="Privacy information"
                  description="Review how account, practice, draft, recording, and evaluation data are handled."
                  actionHref="/privacy"
                  actionLabel="Read privacy policy"
                  last
                />
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </StudentShell>
  );
}

function SecurityRow({
  icon,
  title,
  description,
  status,
  actionHref,
  actionLabel,
  last = false,
}: {
  icon: PrepNovaIconName;
  title: string;
  description: string;
  status?: string;
  actionHref?: string;
  actionLabel?: string;
  last?: boolean;
}) {
  return (
    <article
      className={`grid gap-4 py-5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center ${last ? "" : "border-b border-border/70"}`}
    >
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-subtle text-primary">
        <PrepNovaIcon name={icon} className="h-5 w-5" />
      </span>
      <div>
        <h3 className="text-sm font-bold">{title}</h3>
        <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">
          {description}
        </p>
        {status ? (
          <span className="mt-2 inline-flex rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
            {status}
          </span>
        ) : null}
      </div>
      {actionHref && actionLabel ? (
        <Link
          href={actionHref}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-xs font-bold text-primary hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {actionLabel}
          <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
        </Link>
      ) : null}
    </article>
  );
}

function normalizeSection(value: string | undefined): SettingsSection {
  if (value === "study" || value === "notifications" || value === "security")
    return value;
  return "profile";
}

function initials(value: string) {
  return (
    value
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "S"
  );
}
