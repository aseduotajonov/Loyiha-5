"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import {
  adminNavigation,
  adminNavigationGroups,
} from "@/components/admin/admin-navigation";
import { BrandLogo } from "@/components/prepnova/brand-logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";

function isActive(pathname: string | null, href: string) {
  if (href === "/admin") return pathname === href;
  return pathname === href || Boolean(pathname?.startsWith(`${href}/`));
}

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="glass-sidebar border-b lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between gap-3 px-5 py-4 lg:px-7 lg:py-6">
        <Link
          href="/admin"
          className="grid gap-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="PrepNova admin dashboard"
        >
          <BrandLogo width={150} priority />
          <span className="w-fit rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
            Admin console
          </span>
        </Link>
        <ThemeToggle className="h-10 w-10 lg:hidden" />
      </div>

      {/* Mobile: one horizontal row of every destination. */}
      <nav
        className="flex gap-2 overflow-x-auto px-4 pb-3 lg:hidden"
        aria-label="Admin navigation"
      >
        {adminNavigation.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition ${
                active
                  ? "border-primary/20 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              <item.icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Desktop: grouped list. */}
      <nav
        className="scrollbar-thin hidden min-h-0 flex-1 overflow-y-auto px-4 pb-4 lg:block"
        aria-label="Admin navigation"
      >
        {adminNavigationGroups.map((group) => (
          <div key={group.label} className="mb-4">
            <p className="px-4 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground/80">
              {group.label}
            </p>
            <div className="grid gap-0.5">
              {group.items.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex min-h-10 items-center gap-3 rounded-xl px-4 text-[13px] font-semibold transition-colors before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-primary before:transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? "bg-primary/10 text-primary before:opacity-100"
                        : "text-muted-foreground before:opacity-0 hover:bg-muted/60 hover:text-foreground"
                    }`}
                  >
                    <item.icon
                      className="h-[18px] w-[18px]"
                      aria-hidden="true"
                    />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="mx-4 hidden gap-1 border-t border-border/70 py-3 lg:grid">
        <ThemeToggle withLabel />
        <Link
          href="/dashboard"
          className="flex min-h-10 items-center gap-3 rounded-xl px-4 text-[13px] font-semibold text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
        >
          <ArrowUpRight className="h-[18px] w-[18px]" aria-hidden="true" />
          Open learner app
        </Link>
      </div>
    </aside>
  );
}
