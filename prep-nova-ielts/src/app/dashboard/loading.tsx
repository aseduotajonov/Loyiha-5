import { StudentShell } from "@/components/student/student-shell";

export default function DashboardLoading() {
  return (
    <StudentShell
      eyebrow="Loading study context"
      title="Dashboard"
      description="Preparing your latest verified IELTS evidence."
    >
      <div className="grid gap-6" role="status" aria-label="Loading dashboard">
        <span className="sr-only">Loading dashboard sections</span>
        <Skeleton className="h-28 w-full" />
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(20rem,0.82fr)]">
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-40 w-full" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    </StudentShell>
  );
}

function Skeleton({ className }: { className: string }) {
  return (
    <div
      className={`glass-panel animate-pulse rounded-[22px] border bg-white/45 ${className}`}
      aria-hidden="true"
    />
  );
}
