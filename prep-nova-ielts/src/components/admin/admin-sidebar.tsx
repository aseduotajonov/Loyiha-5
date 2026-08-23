"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { adminNavigation } from "@/components/admin/admin-navigation";

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="border-b border-white/10 bg-[#0c1426] text-white lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
      <div className="flex h-full flex-col gap-6 p-4">
        <Link href="/admin" className="flex items-center gap-2 font-semibold text-white">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white shadow-[0_8px_20px_rgba(49,87,225,0.25)]">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="grid leading-tight">
            <span>PrepNova</span>
            <span className="text-xs font-medium text-white/50">Admin console</span>
          </span>
        </Link>
        <nav
          className="flex gap-2 overflow-x-auto lg:grid lg:overflow-visible"
          aria-label="Admin navigation"
        >
          {adminNavigation.map((item) => {
            const active =
              item.href === "/admin"
                ? pathname === item.href
                : pathname === item.href || pathname?.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-white text-foreground"
                    : "text-white/65 hover:bg-white/10 hover:text-white"
                }`}
              >
                <item.icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
