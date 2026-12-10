import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

type AdminSectionPlaceholderProps = {
  title: string;
  description: string;
  /** What this section will hold once it is built. */
  planned?: string[];
  /** Where the related data can be found today. */
  link?: { href: string; label: string };
};

export function AdminSectionPlaceholder({
  title,
  description,
  planned = [],
  link,
}: AdminSectionPlaceholderProps) {
  return (
    <section className="surface-card rounded-3xl border border-dashed p-6 sm:p-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-[#8b5cf6] text-white">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold text-foreground">{title}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            {description}
          </p>
          {planned.length ? (
            <ul className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {planned.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2.5 rounded-2xl bg-muted/50 px-4 py-3 text-sm font-medium text-foreground"
                >
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                  {item}
                </li>
              ))}
            </ul>
          ) : null}
          {link ? (
            <Link
              href={link.href}
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
            >
              {link.label}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
