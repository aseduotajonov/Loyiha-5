import type { ReactNode } from "react";
import { BookOpenCheck, type LucideIcon } from "lucide-react";
import { StateArtwork, type StateArtworkVariant } from "@/components/student/learner-artwork";

type EmptyStateProps = {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: LucideIcon;
  artwork?: StateArtworkVariant;
};

export function EmptyState({
  title,
  description,
  action,
  icon: Icon = BookOpenCheck,
  artwork,
}: EmptyStateProps) {
  return (
    <div
      className={`state-panel glass-panel grid items-center gap-6 rounded-[22px] border p-6 sm:p-8 ${artwork ? "text-left sm:grid-cols-[minmax(0,1fr)_14rem]" : "text-center"}`}
    >
      <div className={artwork ? "" : "mx-auto"}>
        <div
          className={`skill-icon-tile flex h-12 w-12 items-center justify-center rounded-xl bg-white/80 text-primary ${artwork ? "" : "mx-auto"}`}
        >
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="mt-4 space-y-2">
          <h2 className="text-xl font-semibold text-foreground">{title}</h2>
          <p className="max-w-md text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
        {action ? <div className="mt-5">{action}</div> : null}
      </div>
      {artwork ? <StateArtwork variant={artwork} className="mx-auto" /> : null}
    </div>
  );
}
