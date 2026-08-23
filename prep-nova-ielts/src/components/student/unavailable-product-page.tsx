import Link from "next/link";
import {
  PrepNovaIcon,
  PrepNovaStateIllustration,
  type PrepNovaIconName,
  type PrepNovaStateName,
} from "@/components/prepnova/prepnova-assets";
import { StudentShell } from "@/components/student/student-shell";

export function UnavailableProductPage({
  title,
  description,
  icon,
  feature,
  detail,
  alternativeHref,
  alternativeLabel,
  state,
}: {
  title: string;
  description: string;
  icon: PrepNovaIconName;
  feature: string;
  detail: string;
  alternativeHref: string;
  alternativeLabel: string;
  state: PrepNovaStateName;
}) {
  return (
    <StudentShell title={title} description={description}>
      <section className="state-panel glass-panel grid min-h-[24rem] items-center gap-7 overflow-hidden rounded-[24px] border p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:px-12">
        <div className="max-w-2xl">
          <span className="skill-icon-tile flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-subtle text-primary">
            <PrepNovaIcon name={icon} className="h-5 w-5" />
          </span>
          <p className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
            <PrepNovaIcon name="info" className="h-3.5 w-3.5" />
            Not available in this build
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight">{feature} is not connected yet</h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">{detail}</p>
          <p className="mt-3 max-w-xl text-xs leading-5 text-muted-foreground">
            No sample content or learner activity has been inserted to make this screen look full.
          </p>
          <Link
            href={alternativeHref}
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-primary px-5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(36,91,255,0.2)] hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {alternativeLabel}
            <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
          </Link>
        </div>
        <PrepNovaStateIllustration name={state} className="mx-auto h-56 w-56" />
      </section>
    </StudentShell>
  );
}
