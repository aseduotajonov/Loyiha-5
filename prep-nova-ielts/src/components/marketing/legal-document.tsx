import type { ReactNode } from "react";

type LegalDocumentProps = {
  /** Section titles, in order, for the "On this page" list. */
  sections: string[];
  operatorName?: string | null;
  effectiveDate?: string | null;
  children: ReactNode;
};

export function legalSectionId(title: string) {
  return title
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/(^-|-$)/g, "");
}

/** Two-column reading layout for policy pages: contents list + article. */
export function LegalDocument({
  sections,
  operatorName,
  effectiveDate,
  children,
}: LegalDocumentProps) {
  return (
    <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-14 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-16 lg:px-8 lg:py-20">
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
          On this page
        </p>
        <ol className="mt-4 grid gap-1 border-l border-border">
          {sections.map((title, index) => (
            <li key={title}>
              <a
                href={`#${legalSectionId(title)}`}
                className="-ml-px flex gap-2 border-l-2 border-transparent py-1.5 pl-4 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
              >
                <span className="w-5 shrink-0 tabular-nums text-muted-foreground/60">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {title}
              </a>
            </li>
          ))}
        </ol>
        {operatorName || effectiveDate ? (
          <dl className="mt-8 grid gap-3 rounded-2xl border border-border bg-surface p-4 text-sm">
            {operatorName ? (
              <div>
                <dt className="text-xs text-muted-foreground">Service operator</dt>
                <dd className="font-semibold text-foreground">{operatorName}</dd>
              </div>
            ) : null}
            {effectiveDate ? (
              <div>
                <dt className="text-xs text-muted-foreground">Effective date</dt>
                <dd className="font-semibold text-foreground">{effectiveDate}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}
      </aside>
      <article className="pn-legal grid max-w-3xl gap-12">{children}</article>
    </div>
  );
}

type LegalSectionProps = {
  title: string;
  number?: number;
  children: ReactNode;
};

export function LegalSection({ title, number, children }: LegalSectionProps) {
  const id = legalSectionId(title);
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28">
      <h2
        id={`${id}-title`}
        className="flex items-baseline gap-3 text-2xl font-bold tracking-[-0.03em] text-foreground"
      >
        {number ? (
          <span className="text-sm font-bold tabular-nums text-primary">
            {String(number).padStart(2, "0")}
          </span>
        ) : null}
        {title}
      </h2>
      <div className="mt-4 grid gap-4 text-[15px] leading-8 text-muted-foreground">
        {children}
      </div>
    </section>
  );
}
