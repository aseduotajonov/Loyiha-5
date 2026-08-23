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
      className="glass-panel h-fit rounded-[20px] border p-3"
      aria-label="Settings sections"
    >
      <div className="grid grid-cols-2 gap-1 lg:grid-cols-1">
        {items.map((item) => {
          const selected = item.key === active;
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={selected ? "page" : undefined}
              className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                selected
                  ? "bg-primary-subtle text-primary shadow-[inset_3px_0_0_var(--primary)]"
                  : "text-muted-foreground hover:bg-white/60 hover:text-foreground"
              }`}
            >
              <PrepNovaIcon
                name={item.icon}
                className="h-[18px] w-[18px] shrink-0"
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="mt-3 border-t border-border/70 pt-3">
        <Link
          href="/billing"
          className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-xs font-bold text-primary hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <PrepNovaIcon
            name="external-link"
            className="h-[18px] w-[18px] shrink-0"
          />
          <span className="flex-1">Manage Account & Plan</span>
          <PrepNovaIcon name="arrow-right" className="h-4 w-4 shrink-0" />
        </Link>
      </div>
    </nav>
  );
}
