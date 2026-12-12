const tones: Record<string, string> = {
  good: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  warn: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  bad: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  info: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  muted: "bg-muted text-muted-foreground",
};

const statusTone: Record<string, keyof typeof tones> = {
  ACTIVE: "good",
  PUBLISHED: "good",
  DRAFT: "warn",
  ARCHIVED: "muted",
  PAID: "good",
  SUCCEEDED: "good",
  TRIALING: "info",
  MANUAL: "info",
  PENDING: "warn",
  PAST_DUE: "warn",
  INCOMPLETE: "warn",
  FAILED: "bad",
  CANCELED: "bad",
  CANCELLED: "bad",
  UNPAID: "bad",
  BANNED: "bad",
  REFUNDED: "muted",
  EXPIRED: "muted",
};

/** Small coloured label for a database enum such as PAID or PAST_DUE. */
export function AdminStatusPill({ value }: { value: string }) {
  const label = value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${tones[statusTone[value] ?? "muted"]}`}
    >
      {label}
    </span>
  );
}
