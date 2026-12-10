import Link from "next/link";
import {
  PrepNovaIcon,
  type PrepNovaIconName,
} from "@/components/prepnova/prepnova-assets";

export type SettingsSection =
  "profile" | "study" | "notifications" | "security";

const items: Array<{
  label: string;
  href: string;
  icon: PrepNovaIconName;
  key: SettingsSection;
}> = [
  { label: "Profile", href: "/profile", icon: "account", key: "profile" },
  {
    label: "Study preferences",
    href: "/profile?section=study",
    icon: "learning",
    key: "study",
  },
  {
    label: "Notifications",
    href: "/profile?section=notifications",
    icon: "notification",
    key: "notifications",
  },
  {
    label: "Privacy & security",
    href: "/profile?section=security",
    icon: "shield",
    key: "security",
  },
];

export function SettingsNavigation({ active }: { active: SettingsSection }) {
  return (
    <nav
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      aria-label="Settings sections"
    >
      <div className="flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-border bg-card p-1.5 scrollbar-thin">
        {items.map((item) => {
          const selected = item.key === active;
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={selected ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                selected
                  ? "bg-gradient-to-r from-primary to-[#6366f1] text-white shadow-[0_8px_20px_rgba(49,87,225,0.28)]"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <PrepNovaIcon name={item.icon} className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>

      <Link
        href="/billing"
        className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-xl px-3 text-xs font-bold text-primary hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:self-auto"
      >
        <PrepNovaIcon name="credit-card" className="h-4 w-4 shrink-0" />
        Manage Account & Plan
        <PrepNovaIcon name="arrow-right" className="h-4 w-4 shrink-0" />
      </Link>
    </nav>
  );
}
