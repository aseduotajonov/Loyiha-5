import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  ClipboardList,
  CreditCard,
  FileAudio,
  FileText,
  Home,
  Mic2,
  Newspaper,
  PenLine,
  Settings,
  Users,
  WalletCards,
} from "lucide-react";

export type AdminNavItem = { label: string; href: string; icon: LucideIcon };
export type AdminNavGroup = { label: string; items: AdminNavItem[] };

export const adminNavigationGroups: AdminNavGroup[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/admin", icon: Home },
      { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
    ],
  },
  {
    label: "Content",
    items: [
      { label: "Tests", href: "/admin/tests", icon: ClipboardList },
      { label: "Listening", href: "/admin/listening", icon: FileAudio },
      { label: "Reading", href: "/admin/reading", icon: FileText },
      { label: "Writing", href: "/admin/writing", icon: PenLine },
      { label: "Speaking", href: "/admin/speaking", icon: Mic2 },
      { label: "Articles", href: "/admin/articles", icon: Newspaper },
    ],
  },
  {
    label: "People & billing",
    items: [
      { label: "Users", href: "/admin/users", icon: Users },
      { label: "Payments", href: "/admin/payments", icon: CreditCard },
      {
        label: "Subscriptions",
        href: "/admin/subscriptions",
        icon: WalletCards,
      },
    ],
  },
  {
    label: "System",
    items: [{ label: "Settings", href: "/admin/settings", icon: Settings }],
  },
];

export const adminNavigation: AdminNavItem[] = adminNavigationGroups.flatMap(
  (group) => group.items,
);
