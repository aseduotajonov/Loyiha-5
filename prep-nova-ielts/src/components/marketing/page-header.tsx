import type { ReactNode } from "react";

type PageHeaderProps = {
  eyebrow?: string;
  title: string;
  description: string;
  children?: ReactNode;
};

export function PageHeader({ eyebrow, title, description, children }: PageHeaderProps) {
  return (
    <section className="relative overflow-hidden border-b border-border bg-white">
      <div className="marketing-grid absolute inset-0 opacity-70" aria-hidden="true" />
      <div
        className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary-subtle blur-3xl"
        aria-hidden="true"
      />
      <div className="relative mx-auto grid w-full max-w-7xl gap-6 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div>
          <div className="max-w-4xl">
            {eyebrow ? <p className="text-sm font-semibold text-primary">{eyebrow}</p> : null}
            <h1 className="text-balance mt-4 text-[clamp(2.25rem,5vw,4rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-foreground">
              {title}
            </h1>
            <p className="mt-5 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              {description}
            </p>
          </div>
        </div>
        {children}
      </div>
    </section>
  );
}
