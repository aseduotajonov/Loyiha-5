import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type PageHeaderProps = {
  eyebrow?: string;
  title: string;
  /** Optional trailing part of the title, shown in the brand gradient. */
  highlight?: string;
  description: string;
  children?: ReactNode;
  /** "center" for marketing pages, "left" for documents such as legal pages. */
  align?: "center" | "left";
};

export function PageHeader({
  eyebrow,
  title,
  highlight,
  description,
  children,
  align = "center",
}: PageHeaderProps) {
  const centered = align === "center";

  return (
    <section className="pn-page-hero relative isolate overflow-hidden border-b border-border/70">
      <div
        className={cn(
          "relative mx-auto w-full max-w-[1200px] px-5 pb-14 pt-14 sm:px-6 sm:pb-20 sm:pt-20 lg:px-8",
          centered && "text-center",
        )}
      >
        {eyebrow ? (
          <p className="pn-hero-enter pn-hero-enter--one inline-flex items-center gap-2 rounded-full border border-primary/15 bg-surface/80 px-3.5 py-1.5 text-[13px] font-semibold text-primary shadow-[0_4px_14px_rgba(39,57,108,0.06)] backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
            {eyebrow}
          </p>
        ) : null}
        <h1
          className={cn(
            "pn-hero-enter pn-hero-enter--two text-balance mt-6 text-[clamp(2.4rem,7vw,4.25rem)] font-bold leading-[1.02] tracking-[-0.05em] text-foreground",
            centered ? "mx-auto max-w-4xl" : "max-w-3xl",
          )}
        >
          {title}
          {highlight ? (
            <>
              {" "}
              <span className="pn-hero-gradient-text">{highlight}</span>
            </>
          ) : null}
        </h1>
        <p
          className={cn(
            "pn-hero-enter pn-hero-enter--three text-balance mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8",
            centered && "mx-auto",
          )}
        >
          {description}
        </p>
        {children ? (
          <div
            className={cn(
              "pn-hero-enter pn-hero-enter--four mt-8 flex flex-col gap-3 sm:flex-row",
              centered && "items-center justify-center",
            )}
          >
            {children}
          </div>
        ) : null}
      </div>
    </section>
  );
}
