export default function Loading() {
  return (
    <div
      className="mx-auto grid min-h-[60vh] w-full max-w-6xl gap-6 px-4 py-8 sm:px-6 lg:px-8"
      aria-busy="true"
      aria-label="Loading page"
    >
      <div className="grid gap-3" role="status" aria-live="polite">
        <div className="h-4 w-28 animate-pulse rounded bg-muted" />
        <div className="h-10 w-full max-w-xl animate-pulse rounded bg-muted" />
        <div className="h-5 w-full max-w-2xl animate-pulse rounded bg-muted" />
        <span className="sr-only">Loading your PrepNova workspace.</span>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="min-h-44 animate-pulse rounded-xl border border-border bg-white p-5"
          >
            <div className="h-5 w-2/3 rounded bg-muted" />
            <div className="mt-4 h-4 w-full rounded bg-muted" />
            <div className="mt-2 h-4 w-4/5 rounded bg-muted" />
            <div className="mt-8 h-10 w-32 rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
