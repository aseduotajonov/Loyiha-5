import type { Metadata } from "next";
import Link from "next/link";
import {
  PrepNovaIcon,
  type PrepNovaIconName,
} from "@/components/prepnova/prepnova-assets";
import { StudentShell } from "@/components/student/student-shell";
import {
  officialResources,
  skillResourceGroups,
  type ExternalResource,
} from "@/constants/resources";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Resources" };

const prepNovaTools: Array<{
  href: string;
  icon: PrepNovaIconName;
  title: string;
  description: string;
}> = [
  {
    href: "/tests",
    icon: "all-tests",
    title: "Practice tests",
    description:
      "Listening, Reading and Writing tests, plus full mocks with band scores.",
  },
  {
    href: "/vocabulary",
    icon: "vocabulary",
    title: "Vocabulary notebook",
    description:
      "Save the words you meet in these resources and review them later.",
  },
  {
    href: "/mistakes",
    icon: "bookmark",
    title: "Mistake notebook",
    description: "Revisit the questions you got wrong until they stick.",
  },
];

export default async function ResourcesPage() {
  await requireAuth("/resources");

  const groups = skillResourceGroups.filter(
    (group) => SPEAKING_ENABLED || group.skill !== "speaking",
  );
  const sourceCount =
    officialResources.length +
    groups.reduce((total, group) => total + group.resources.length, 0);

  return (
    <StudentShell
      title="Resources"
      description="Free, trusted IELTS material from official and well-known publishers, sorted by skill."
    >
      <div className="grid gap-8">
        <section className="pn-learner-hero pn-tone-emerald grid gap-8 rounded-[28px] p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:p-10">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
              <PrepNovaIcon name="resources" className="h-3.5 w-3.5" />
              Resource library
            </p>
            <h2 className="mt-5 max-w-xl text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
              Study beyond the test, with{" "}
              <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
                sources you can trust
              </span>
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-white/70 sm:text-base sm:leading-7">
              Official IELTS material first, then the best free podcasts,
              articles, charts and dictionaries for each skill.
            </p>
            <nav
              aria-label="Jump to a skill"
              className="mt-7 flex flex-wrap gap-2"
            >
              {groups.map((group) => (
                <a
                  key={group.skill}
                  href={`#resources-${group.skill}`}
                  className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 text-[13px] font-semibold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <PrepNovaIcon name={group.icon} className="h-4 w-4" />
                  {group.label}
                </a>
              ))}
            </nav>
          </div>
          <dl className="grid grid-cols-3 gap-3 lg:w-80 lg:grid-cols-1">
            <HeroStat value={sourceCount} label="Free sources" />
            <HeroStat value={officialResources.length} label="Official" />
            <HeroStat value={groups.length} label="Skills covered" />
          </dl>
        </section>

        <section aria-labelledby="resources-official">
          <SectionHeading
            id="resources-official"
            eyebrow="Start here"
            title="Official IELTS sources"
            description="Published by the organisations that run the test, so the format and marking are exactly right."
          />
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {officialResources.map((resource) => (
              <a
                key={resource.href}
                href={resource.href}
                target="_blank"
                rel="noopener noreferrer"
                className="glass-card glass-card-interactive group flex flex-col rounded-3xl border p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-success-subtle px-2.5 py-1 text-[11px] font-bold text-success">
                    <PrepNovaIcon name="shield" className="h-3.5 w-3.5" />
                    Official
                  </span>
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    {resource.kind}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-foreground">
                  {resource.title}
                </h3>
                <p className="text-xs font-medium text-muted-foreground">
                  {resource.publisher}
                </p>
                <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">
                  {resource.description}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                  Visit site
                  <PrepNovaIcon name="external-link" className="h-3.5 w-3.5" />
                  <span className="sr-only">(opens in a new tab)</span>
                </span>
              </a>
            ))}
          </div>
        </section>

        <section aria-labelledby="resources-by-skill">
          <SectionHeading
            id="resources-by-skill"
            eyebrow="By skill"
            title="Free practice material"
            description="Use these between tests to build the habits each skill needs."
          />
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {groups.map((group) => (
              <article
                key={group.skill}
                id={`resources-${group.skill}`}
                className="glass-panel scroll-mt-24 rounded-3xl border p-5 sm:p-6"
              >
                <header className="flex items-start gap-3">
                  <span
                    className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${group.tone}`}
                  >
                    <PrepNovaIcon name={group.icon} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-bold text-foreground">
                      {group.label}
                    </h3>
                    <p className="text-sm leading-6 text-muted-foreground">
                      {group.summary}
                    </p>
                  </div>
                </header>
                <ul className="mt-4 grid gap-2">
                  {group.resources.map((resource) => (
                    <li
                      key={`${group.skill}-${resource.href}-${resource.title}`}
                    >
                      <ResourceLink resource={resource} accent={group.accent} />
                    </li>
                  ))}
                </ul>
                <Link
                  href={group.practice.href}
                  className={`mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-bold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${group.accent}`}
                >
                  {group.practice.label} in PrepNova
                  <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="resources-tools">
          <SectionHeading
            id="resources-tools"
            eyebrow="Inside PrepNova"
            title="Turn what you read into practice"
          />
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {prepNovaTools.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="glass-card glass-card-interactive group flex items-start gap-4 rounded-3xl border p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-[#6366f1] text-white shadow-[0_8px_18px_rgba(49,87,225,0.28)]">
                  <PrepNovaIcon name={tool.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-bold text-foreground">
                    {tool.title}
                  </span>
                  <span className="mt-1 block text-sm leading-6 text-muted-foreground">
                    {tool.description}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        <p className="text-xs leading-5 text-muted-foreground">
          External links open the publisher&apos;s own website in a new tab.
          PrepNova is not affiliated with these publishers.
        </p>
      </div>
    </StudentShell>
  );
}

function HeroStat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col-reverse rounded-2xl border border-white/12 bg-white/[0.07] px-4 py-3">
      <dt className="text-xs font-medium text-white/60">{label}</dt>
      <dd className="text-2xl font-bold tracking-tight text-white">{value}</dd>
    </div>
  );
}

function SectionHeading({
  id,
  eyebrow,
  title,
  description,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
        {eyebrow}
      </p>
      <h2 id={id} className="mt-1 text-xl font-bold tracking-tight text-foreground">
        {title}
      </h2>
      {description ? (
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
          {description}
        </p>
      ) : null}
    </div>
  );
}

function ResourceLink({
  resource,
  accent,
}: {
  resource: ExternalResource;
  accent: string;
}) {
  return (
    <a
      href={resource.href}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-start gap-3 rounded-2xl border border-border/70 p-4 transition hover:border-primary/30 hover:bg-primary-subtle/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-foreground">
            {resource.title}
          </span>
          <span
            className={`rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] ${accent}`}
          >
            {resource.kind}
          </span>
        </span>
        <span className="mt-0.5 block text-xs text-muted-foreground">
          {resource.publisher}
        </span>
        <span className="mt-1.5 block text-sm leading-6 text-muted-foreground">
          {resource.description}
        </span>
      </span>
      <PrepNovaIcon
        name="external-link"
        className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition group-hover:text-primary"
      />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
