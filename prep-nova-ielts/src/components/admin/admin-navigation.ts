import {
  BarChart3,
  ClipboardList,
  CreditCard,
  FileAudio,
  FileText,
  Home,
  Mic2,
  Newspaper,
  Settings,
  Users,
  WalletCards,
} from "lucide-react";

export const adminNavigation = [
  { label: "Dashboard", href: "/admin", icon: Home },
  { label: "Users", href: "/admin/users", icon: Users },
  { label: "Tests", href: "/admin/tests", icon: ClipboardList },
  { label: "Listening", href: "/admin/listening", icon: FileAudio },
  { label: "Reading", href: "/admin/reading", icon: FileText },
  { label: "Writing", href: "/admin/writing", icon: FileText },
  { label: "Speaking", href: "/admin/speaking", icon: Mic2 },
  { label: "Articles", href: "/admin/articles", icon: Newspaper },
  { label: "Payments", href: "/admin/payments", icon: CreditCard },
  { label: "Subscriptions", href: "/admin/subscriptions", icon: WalletCards },
  { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
  { label: "Settings", href: "/admin/settings", icon: Settings },
] as const;
