import type { ReactNode } from "react";

export type AdminTone =
  | "default"
  | "sky"
  | "emerald"
  | "orange"
  | "pink"
  | "violet"
  | "rose"
  | "teal";

type AdminPageHeaderProps = {
  title: string;
  description: string;
  action?: ReactNode;
  /** Small label above the title. */
  eyebrow?: string;
  /** Section colour, shared with the learner pages of the same skill. */
  tone?: AdminTone;
};

export function AdminPageHeader({
  title,
  description,
  action,
  eyebrow = "Admin console",
  tone = "default",
}: AdminPageHeaderProps) {
  return (
    <div
      className={`pn-learner-hero rounded-3xl p-6 sm:p-8 ${tone === "default" ? "" : `pn-tone-${tone}`}`}
    >
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#a5b4fc]"
              aria-hidden="true"
            />
            {eyebrow}
          </p>
          <h1 className="pt-1 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {title}
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-white/70 sm:text-base">
            {description}
          </p>
        </div>
        {action}
      </div>
    </div>
  );
}
