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
      className={`surface-card relative grid items-center gap-6 overflow-hidden rounded-3xl border border-dashed p-6 sm:p-10 ${artwork ? "text-left sm:grid-cols-[minmax(0,1fr)_14rem]" : "text-center"}`}
    >
      <div className={artwork ? "" : "mx-auto"}>
        <div
          className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-[#7c3aed] text-white shadow-[0_12px_28px_rgba(79,70,229,0.3)] ${artwork ? "" : "mx-auto"}`}
        >
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="mt-4 space-y-2">
          <h2 className="text-xl font-bold text-foreground">{title}</h2>
          <p className={`max-w-md text-sm leading-6 text-muted-foreground ${artwork ? "" : "mx-auto"}`}>{description}</p>
        </div>
        {action ? <div className="mt-5">{action}</div> : null}
      </div>
      {artwork ? <StateArtwork variant={artwork} className="mx-auto" /> : null}
    </div>
  );
}
