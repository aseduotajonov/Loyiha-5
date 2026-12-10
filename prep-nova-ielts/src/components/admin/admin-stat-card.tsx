import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

const toneClasses = {
  indigo: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300",
  sky: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  emerald: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  orange: "bg-orange-500/10 text-orange-700 dark:text-orange-300",
  violet: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  pink: "bg-pink-500/10 text-pink-700 dark:text-pink-300",
  teal: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
} as const;

type AdminStatCardProps = {
  title: string;
  value: ReactNode;
  description?: string;
  icon?: LucideIcon;
  tone?: keyof typeof toneClasses;
};

export function AdminStatCard({
  title,
  value,
  description,
  icon: Icon,
  tone = "indigo",
}: AdminStatCardProps) {
  return (
    <article className="surface-card flex h-full flex-col gap-4 rounded-3xl border p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted-foreground">{title}</p>
        {Icon ? (
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${toneClasses[tone]}`}
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <p className="text-3xl font-bold tracking-tight text-foreground tabular-nums">
        {value}
      </p>
      {description ? (
        <p className="mt-auto text-xs leading-5 text-muted-foreground">
          {description}
        </p>
      ) : null}
    </article>
  );
}
