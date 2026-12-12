"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  PrepNovaIcon,
  prepnovaBrand,
  type PrepNovaIconName,
} from "@/components/prepnova/prepnova-assets";
import { useLearnerContext } from "@/components/student/learner-context-provider";
import { BrandLogo } from "@/components/prepnova/brand-logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Skeleton } from "@/components/ui/skeleton";
import type { BooleanEntitlement } from "@/constants/billing";
import { SPEAKING_ENABLED } from "@/constants/speaking";

type LearnerNavItem = {
  label: string;
  href: string;
  icon: PrepNovaIconName;
  exact?: boolean;
  badge?: string;
  /** Plan feature the page needs; shown with a lock when the learner lacks it. */
  requires?: BooleanEntitlement;
};

type LearnerNavGroup = {
  key: "learning" | "support";
  label: string;
  icon: PrepNovaIconName;
  items: LearnerNavItem[];
};

const primaryNavigation: LearnerNavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: "dashboard", exact: true },
  { label: "All Tests", href: "/tests", icon: "all-tests", exact: true },
  { label: "Listening", href: "/tests/listening", icon: "listening" },
  { label: "Reading", href: "/tests/reading", icon: "reading" },
  { label: "Writing", href: "/writing", icon: "writing" },
  {
    label: "Speaking",
    href: "/speaking",
    icon: "speaking",
    badge: SPEAKING_ENABLED ? undefined : "Soon",
  },
  { label: "Full Mock", href: "/full-mock", icon: "full-mock" },
  {
    label: "Results",
    href: "/progress",
    icon: "results",
    requires: "progressTracking",
  },
];

const groupedNavigation: LearnerNavGroup[] = [
  {
    key: "learning",
    label: "Learning",
    icon: "learning",
    items: [
      {
        label: "Vocabulary",
        href: "/vocabulary",
        icon: "vocabulary",
        requires: "vocabularyNotebook",
      },
      {
        label: "Mistake Notebook",
        href: "/mistakes",
        icon: "bookmark",
        requires: "mistakeNotebook",
      },
      { label: "Resources", href: "/resources", icon: "resources" },
      { label: "Articles", href: "/articles", icon: "articles" },
    ],
  },
  // Messages and Community stay reachable by URL but are hidden from
  // navigation until they have real content behind them.
  {
    key: "support",
    label: "Support & Settings",
    icon: "settings",
    items: [
      { label: "Help Center", href: "/help", icon: "help-center" },
      { label: "Settings", href: "/profile", icon: "settings" },
    ],
  },
];

const askAiNavigation: LearnerNavItem = {
  label: "Ask AI",
  href: "/ask-ai",
  icon: "ask-ai",
};

const SIDEBAR_STORAGE_KEY = "prepnova:sidebar-collapsed";
const SIDEBAR_CHANGE_EVENT = "prepnova:sidebar-change";

type StudentShellProps = {
  title: string;
  description?: string;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  guest?: boolean;
  /**
   * Loading placeholder (loading.tsx). With an empty title the header shows
   * shimmering bars; pass description="" when the real page has none.
   */
  pending?: boolean;
};

type LearnerWorkspaceChromeProps = {
  children: ReactNode;
};

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: string;
  readAt: string | null;
  createdAt: string;
};

export function StudentShell({
  title,
  description,
  eyebrow,
  action,
  children,
  guest = false,
  pending = false,
}: StudentShellProps) {
  const pathname = usePathname();
  const dashboardHeader = pathname === "/dashboard";
  const [mobileOpen, setMobileOpen] = useState(false);
  const desktopCollapsed = useSidebarCollapsed();
  const drawerRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  function toggleDesktopSidebar() {
    setSidebarCollapsed(!desktopCollapsed);
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() =>
      getFocusableElements(drawerRef.current)[0]?.focus(),
    );

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        requestAnimationFrame(() => menuButtonRef.current?.focus());
        return;
      }
      if (event.key !== "Tab") return;
      const items = getFocusableElements(drawerRef.current);
      if (!items.length) return;
      const first = items[0];
      const last = items.at(-1)!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-svh pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">
      <DesktopSidebar
        pathname={pathname}
        guest={guest}
        collapsed={desktopCollapsed}
        onToggle={toggleDesktopSidebar}
        onExpand={() => setSidebarCollapsed(false)}
      />

      <div
        className={`relative z-10 min-h-svh transition-[padding] duration-200 ${desktopCollapsed ? "lg:pl-20" : "lg:pl-[17rem]"}`}
      >
        <MobileTopbar
          guest={guest}
          menuButtonRef={menuButtonRef}
          mobileOpen={mobileOpen}
          onMenu={() => setMobileOpen(true)}
        />

        <main
          id="student-main-content"
          className={`mx-auto grid w-full gap-6 px-4 py-6 sm:px-6 lg:px-7 lg:py-7 xl:px-8 xl:py-8 2xl:px-10 ${dashboardHeader ? "max-w-[1536px]" : "max-w-[1314px]"}`}
        >
          <header
            className={`learner-page-header grid ${dashboardHeader ? "learner-page-header--dashboard gap-4" : "gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start"}`}
          >
            {/* No entrance animation here: a loading.tsx usually shows the
                same title first, and replaying it would make it blink. */}
            <div className="min-w-0">
              {pending && !title ? (
                // Title not known yet: placeholders sized like the real text.
                <div
                  className={
                    dashboardHeader ? "relative z-10 max-w-3xl" : undefined
                  }
                >
                  <h1 className="sr-only">Loading</h1>
                  <Skeleton className="h-9 w-full max-w-sm rounded-xl sm:h-10" />
                  {description === "" ? null : (
                    <div className="mt-2 flex h-6 items-center">
                      <Skeleton className="h-4 w-full max-w-xl" />
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className={dashboardHeader ? "relative z-10 max-w-3xl" : ""}
                >
                  {eyebrow ? (
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-primary">
                      {eyebrow}
                    </p>
                  ) : null}
                  <h1 className="text-balance text-[1.8rem] font-bold leading-tight tracking-[-0.04em] text-foreground sm:text-[2rem]">
                    {title}
                  </h1>
                  {description ? (
                    <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                      {description}
                    </p>
                  ) : null}
                  {action ? (
                    <div className="mt-4 flex flex-wrap gap-2">{action}</div>
                  ) : null}
                </div>
              )}
            </div>
            {dashboardHeader ? <LearnerUtilities guest={guest} /> : null}
          </header>

          <div
            className={`grid min-w-0 ${dashboardHeader ? "gap-[18px]" : "gap-6"} ${pending ? "pn-loading-enter" : "pn-stagger"}`}
          >
            {children}
          </div>
        </main>
      </div>

      <MobileBottomNavigation
        pathname={pathname}
        onMenu={() => setMobileOpen(true)}
      />
      {mobileOpen ? (
        <MobileDrawer
          ref={drawerRef}
          pathname={pathname}
          guest={guest}
          onClose={() => {
            setMobileOpen(false);
            requestAnimationFrame(() => menuButtonRef.current?.focus());
          }}
        />
      ) : null}
    </div>
  );
}

export function LearnerWorkspaceChrome({
  children,
}: LearnerWorkspaceChromeProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const desktopCollapsed = useSidebarCollapsed();
  const drawerRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() =>
      getFocusableElements(drawerRef.current)[0]?.focus(),
    );

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        requestAnimationFrame(() => menuButtonRef.current?.focus());
        return;
      }
      if (event.key !== "Tab") return;
      const items = getFocusableElements(drawerRef.current);
      if (!items.length) return;
      const first = items[0];
      const last = items.at(-1)!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  function toggleDesktopSidebar() {
    setSidebarCollapsed(!desktopCollapsed);
  }

  return (
    <div className="learner-workspace-chrome min-h-svh">
      <DesktopSidebar
        pathname={pathname}
        guest={false}
        collapsed={desktopCollapsed}
        onToggle={toggleDesktopSidebar}
        onExpand={() => setSidebarCollapsed(false)}
      />
      <div
        className={`relative z-10 min-h-svh transition-[padding] duration-200 ${desktopCollapsed ? "lg:pl-20" : "lg:pl-[17rem]"}`}
      >
        <MobileTopbar
          guest={false}
          menuButtonRef={menuButtonRef}
          mobileOpen={mobileOpen}
          onMenu={() => setMobileOpen(true)}
        />
        {children}
      </div>
      {mobileOpen ? (
        <MobileDrawer
          ref={drawerRef}
          pathname={pathname}
          guest={false}
          onClose={() => {
            setMobileOpen(false);
            requestAnimationFrame(() => menuButtonRef.current?.focus());
          }}
        />
      ) : null}
    </div>
  );
}

function DesktopSidebar({
  pathname,
  guest,
  collapsed,
  onToggle,
  onExpand,
}: {
  pathname: string;
  guest: boolean;
  collapsed: boolean;
  onToggle: () => void;
  onExpand: () => void;
}) {
  const navRef = useRef<HTMLElement>(null);

  // Keep the current page's link visible when the sidebar has to scroll.
  // Scroll only the nav itself: scrollIntoView would also scroll clipped
  // ancestors and shift the page content sideways.
  useEffect(() => {
    const nav = navRef.current;
    const link = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !link) return;
    const navBox = nav.getBoundingClientRect();
    const linkBox = link.getBoundingClientRect();
    if (linkBox.bottom > navBox.bottom)
      nav.scrollTop += linkBox.bottom - navBox.bottom + 8;
    else if (linkBox.top < navBox.top)
      nav.scrollTop -= navBox.top - linkBox.top + 8;
  }, [pathname]);

  return (
    <aside
      className={`glass-sidebar fixed inset-y-0 left-0 z-40 hidden flex-col border-r transition-[width] duration-200 lg:flex ${collapsed ? "w-20" : "w-[17rem]"}`}
      aria-label="Learner navigation"
    >
      <Brand collapsed={collapsed} onToggle={onToggle} />
      <nav
        ref={navRef}
        className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-4 py-3"
        aria-label="Primary learner destinations"
      >
        <LearnerNavigation
          pathname={pathname}
          collapsed={collapsed}
          onExpand={onExpand}
        />
      </nav>
      <div
        className={`mx-4 border-t border-border/70 pt-2 pb-2 ${collapsed ? "flex justify-center" : ""}`}
      >
        <ThemeToggle withLabel={!collapsed} />
      </div>
      {!guest ? <PlanCard collapsed={collapsed} /> : null}
      <SidebarAccount guest={guest} collapsed={collapsed} />
    </aside>
  );
}

function Brand({
  collapsed = false,
  onToggle,
}: {
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  return (
    <div
      className={`relative flex h-[88px] items-center ${collapsed ? "justify-center px-3" : "px-8"}`}
    >
      <Link
        href="/dashboard"
        prefetch={false}
        className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="PrepNova dashboard"
      >
        {collapsed ? (
          <Image
            src={prepnovaBrand.mark}
            alt="PrepNova"
            width={38}
            height={38}
            priority
            className="h-9 w-9 object-contain"
          />
        ) : (
          <BrandLogo
            width={160}
            height={44}
            priority
            className="w-[150px] object-contain"
          />
        )}
      </Link>
      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          className={`absolute grid h-11 w-11 place-items-center rounded-xl text-muted-foreground transition hover:bg-white/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${collapsed ? "-right-[22px] top-7 bg-surface shadow-sm" : "right-1 top-7"}`}
          aria-label={
            collapsed ? "Expand learner sidebar" : "Collapse learner sidebar"
          }
        >
          <PrepNovaIcon
            name={collapsed ? "panel-right" : "panel-left"}
            className="h-4 w-4"
          />
        </button>
      ) : null}
    </div>
  );
}

function LearnerNavigation({
  pathname,
  collapsed,
  onExpand,
  onNavigate,
}: {
  pathname: string;
  collapsed: boolean;
  onExpand: () => void;
  onNavigate?: () => void;
}) {
  const activeGroup = groupedNavigation.find((group) =>
    group.items.some((item) => isActive(pathname, item.href, item.exact)),
  )?.key;
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  function toggleGroup(key: string) {
    if (collapsed) {
      onExpand();
      setExpanded((current) => ({ ...current, [key]: true }));
      return;
    }
    setExpanded((current) => ({ ...current, [key]: !current[key] }));
  }

  return (
    <div className="grid gap-1">
      {primaryNavigation.map((item) => (
        <LearnerNavLink
          key={item.href}
          item={item}
          pathname={pathname}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      ))}

      <div className="my-1 h-px bg-border/70" />
      {groupedNavigation.slice(0, 1).map((group) => (
        <NavigationGroup
          key={group.key}
          group={group}
          pathname={pathname}
          collapsed={collapsed}
          expanded={activeGroup === group.key || Boolean(expanded[group.key])}
          onToggle={() => toggleGroup(group.key)}
          onNavigate={onNavigate}
        />
      ))}

      <LearnerNavLink
        item={askAiNavigation}
        pathname={pathname}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />

      {groupedNavigation.slice(1).map((group) => (
        <NavigationGroup
          key={group.key}
          group={group}
          pathname={pathname}
          collapsed={collapsed}
          expanded={activeGroup === group.key || Boolean(expanded[group.key])}
          onToggle={() => toggleGroup(group.key)}
          onNavigate={onNavigate}
        />
      ))}
    </div>
  );
}

function NavigationGroup({
  group,
  pathname,
  collapsed,
  expanded,
  onToggle,
  onNavigate,
}: {
  group: (typeof groupedNavigation)[number];
  pathname: string;
  collapsed: boolean;
  expanded: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
}) {
  const active = group.items.some((item) =>
    isActive(pathname, item.href, item.exact),
  );
  const panelId = `learner-nav-${group.key}`;
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded && !collapsed}
        aria-controls={panelId}
        title={collapsed ? group.label : undefined}
        className={`flex min-h-10 w-full items-center rounded-xl text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${collapsed ? "justify-center px-2" : "gap-3 px-4"} ${active ? "bg-primary-subtle/75 text-primary" : "text-foreground hover:bg-white/55 hover:text-foreground"}`}
      >
        <PrepNovaIcon
          name={group.icon}
          className="h-[18px] w-[18px] shrink-0"
        />
        {!collapsed ? (
          <>
            <span className="min-w-0 flex-1 truncate text-left">
              {group.label}
            </span>
            <PrepNovaIcon
              name={expanded ? "chevron-down" : "chevron-right"}
              className="h-4 w-4 shrink-0"
            />
          </>
        ) : null}
      </button>
      <div
        id={panelId}
        hidden={!expanded || collapsed}
        className="ml-4 mt-1 grid gap-0.5 border-l border-primary/15 pl-2"
      >
        {group.items.map((item) => (
          <LearnerNavLink
            key={item.href}
            item={item}
            pathname={pathname}
            child
            onNavigate={onNavigate}
          />
        ))}
      </div>
    </div>
  );
}

function LearnerNavLink({
  item,
  pathname,
  collapsed = false,
  child = false,
  onNavigate,
}: {
  item: LearnerNavItem;
  pathname: string;
  collapsed?: boolean;
  child?: boolean;
  onNavigate?: () => void;
}) {
  const active = isActive(pathname, item.href, item.exact);
  const { data } = useLearnerContext();
  const locked = Boolean(
    item.requires && data?.plan.locked?.includes(item.requires),
  );
  return (
    <Link
      href={item.href}
      prefetch={false}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      title={
        collapsed ? item.label : locked ? "Available on a paid plan" : undefined
      }
      className={`relative flex min-h-10 items-center overflow-hidden rounded-xl text-[13px] font-semibold transition-colors before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-primary before:opacity-0 before:transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${collapsed ? "justify-center px-2" : child ? "gap-2 px-3" : "gap-3 px-4"} ${
        active
          ? "bg-primary/10 text-primary before:opacity-100"
          : "text-foreground/75 hover:bg-white/60 hover:text-foreground dark:hover:bg-white/[0.06]"
      }`}
    >
      {!child || collapsed ? (
        <PrepNovaIcon name={item.icon} className="h-[18px] w-[18px] shrink-0" />
      ) : null}
      {!collapsed ? <span className="truncate">{item.label}</span> : null}
      {!collapsed && locked ? (
        <span className="ml-auto shrink-0 text-muted-foreground">
          <PrepNovaIcon name="lock" className="h-3.5 w-3.5" />
          <span className="sr-only">(paid plan)</span>
        </span>
      ) : null}
      {!collapsed && item.badge ? (
        <span className="ml-auto shrink-0 rounded-full bg-speaking-subtle px-2 py-0.5 text-[11px] font-bold text-speaking-strong">
          {item.badge}
        </span>
      ) : null}
    </Link>
  );
}

function PlanCard({ collapsed = false }: { collapsed?: boolean }) {
  const { data, loading } = useLearnerContext();
  if (loading) return <Skeleton className="mx-4 mb-3 h-12 rounded-xl" />;
  if (!data) return null;

  if (collapsed) {
    return (
      <Link
        href="/billing"
        prefetch={false}
        className="mx-4 mb-3 flex h-12 items-center justify-center rounded-xl border border-primary/15 bg-primary-subtle text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`${data.plan.name} plan and account billing`}
        title={`${data.plan.name} plan`}
      >
        <PrepNovaIcon name="premium" className="h-5 w-5" />
      </Link>
    );
  }

  const upgrade = data.plan.canUpgrade;
  return (
    <Link
      href={upgrade ? "/pricing" : "/billing"}
      prefetch={false}
      className={`group mx-4 mb-3 flex min-h-14 items-center gap-3 overflow-hidden rounded-2xl px-3 py-2.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        upgrade
          ? "bg-gradient-to-br from-primary via-[#5b5cf0] to-[#8b5cf6] text-white shadow-[0_12px_28px_rgba(79,70,229,0.3)] hover:brightness-110"
          : "border border-primary/15 bg-primary-subtle hover:bg-accent"
      }`}
    >
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${upgrade ? "bg-white/20 text-white" : "bg-card text-primary shadow-sm"}`}
      >
        <PrepNovaIcon name="premium" className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={`block truncate text-[13px] font-bold ${upgrade ? "text-white" : "text-primary"}`}
        >
          {upgrade ? "Upgrade to Premium" : `${data.plan.name} plan`}
        </span>
        <span
          className={`block truncate text-xs ${upgrade ? "text-white/75" : "text-muted-foreground"}`}
        >
          {upgrade ? "Unlock deeper feedback" : "Manage plan"}
        </span>
      </span>
      <PrepNovaIcon
        name="chevron-right"
        className={`h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${upgrade ? "text-white" : "text-primary"}`}
      />
    </Link>
  );
}

function SidebarAccount({
  guest,
  collapsed = false,
}: {
  guest: boolean;
  collapsed?: boolean;
}) {
  const { data, loading } = useLearnerContext();
  if (guest) {
    return (
      <div className="border-t border-border p-3">
        <Link
          href="/login"
          prefetch={false}
          className="flex min-h-11 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }
  return (
    <div
      className={`mx-4 mb-8 flex gap-2 ${collapsed ? "flex-col items-center" : "items-stretch"}`}
    >
      <Link
        href="/billing"
        prefetch={false}
        className={`flex min-h-[5.4rem] min-w-0 flex-1 items-center rounded-2xl border border-border/70 bg-surface/45 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${collapsed ? "w-full justify-center px-2" : "gap-3 px-3"}`}
        aria-label={collapsed ? "Open account and plan" : undefined}
        title={collapsed ? "Account & Plan" : undefined}
      >
        {loading || !data ? (
          <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
        ) : (
          <Avatar
            name={data.user.name}
            image={data.user.image}
            className="h-9 w-9"
          />
        )}
        {!collapsed ? (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-bold text-foreground">
              {data?.user.name ?? "Account"}
            </span>
            <span className="block truncate text-[10px] text-muted-foreground">
              {data?.plan.name ? `${data.plan.name} plan` : "Account & Plan"}
            </span>
          </span>
        ) : null}
        {!collapsed ? (
          <PrepNovaIcon
            name="chevron-right"
            className="h-4 w-4 text-muted-foreground"
          />
        ) : null}
      </Link>
      <button
        type="button"
        onClick={() => void signOut({ callbackUrl: "/login" })}
        aria-label="Sign out"
        title="Sign out"
        className={`grid shrink-0 place-items-center rounded-2xl border border-border/70 bg-surface/45 text-muted-foreground transition hover:border-destructive/30 hover:bg-destructive-subtle hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${collapsed ? "h-11 w-11" : "w-11"}`}
      >
        <PrepNovaIcon name="logout" className="h-4 w-4" />
      </button>
    </div>
  );
}

function MobileTopbar({
  guest,
  menuButtonRef,
  mobileOpen,
  onMenu,
}: {
  guest: boolean;
  menuButtonRef: React.RefObject<HTMLButtonElement | null>;
  mobileOpen: boolean;
  onMenu: () => void;
}) {
  return (
    <header className="glass-sidebar sticky top-0 z-40 flex min-h-16 items-center gap-2 border-b px-4 lg:hidden">
      <BrandCompact />
      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle className="h-11 w-11" />
        {!guest ? <NotificationMenu compact /> : null}
        {!guest ? <TopAccount compact /> : null}
        <button
          ref={menuButtonRef}
          type="button"
          className="floating-control flex h-11 w-11 items-center justify-center rounded-lg border text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Open learner navigation"
          aria-expanded={mobileOpen}
          aria-controls="learner-mobile-drawer"
          onClick={onMenu}
        >
          <PrepNovaIcon name="menu" className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}

function BrandCompact() {
  return (
    <Link
      href="/dashboard"
      prefetch={false}
      className="flex min-h-11 min-w-11 items-center justify-center rounded-md focus-visible:ring-2 focus-visible:ring-ring"
      aria-label="PrepNova dashboard"
    >
      <Image
        src={prepnovaBrand.mark}
        alt="PrepNova"
        width={38}
        height={38}
        priority
        className="h-9 w-9 object-contain"
      />
    </Link>
  );
}

function LearnerUtilities({ guest }: { guest: boolean }) {
  const { data, loading, error } = useLearnerContext();
  if (guest) return null;
  const days = data?.daysUntilExam;
  const examValue =
    days == null
      ? "Not set"
      : days < 0
        ? "Passed · update date"
        : days === 0
          ? "Today"
          : `${days} days left`;

  return (
    <div className="flex flex-wrap items-center gap-3 sm:gap-4">
      <UtilityLink
        href="/profile?section=study"
        icon="calendar"
        tone="text-primary"
      >
        <span className="block text-[10px] font-medium text-muted-foreground">
          Exam Date
        </span>
        {loading ? (
          <>
            <Skeleton className="my-1 h-3 w-20" />
            <Skeleton className="h-2.5 w-14" />
          </>
        ) : (
          <>
            <span className="block text-xs font-bold text-foreground">
              {error ? "Unavailable" : formatExamDate(data?.examDate ?? null)}
            </span>
            <span className="block text-[10px] text-muted-foreground">
              {examValue}
            </span>
          </>
        )}
      </UtilityLink>
      <UtilityLink href="/study-plan" icon="streak" tone="text-speaking-strong">
        {loading ? (
          <Skeleton className="my-1 h-3 w-24" />
        ) : (
          <span className="block text-xs font-bold text-foreground">
            {error ? "Unavailable" : `${data?.streak ?? 0} Day Streak`}
          </span>
        )}
        <span className="block text-[10px] text-muted-foreground">
          Recorded study activity
        </span>
      </UtilityLink>
    </div>
  );
}

function UtilityLink({
  href,
  icon: Icon,
  tone,
  children,
}: {
  href: string;
  icon: PrepNovaIconName;
  tone: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="flex min-h-16 min-w-40 items-center gap-3 rounded-xl border border-border/80 bg-surface/90 px-4 py-2.5 transition hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <PrepNovaIcon name={Icon} className={`h-5 w-5 shrink-0 ${tone}`} />
      <span>{children}</span>
    </Link>
  );
}

function NotificationMenu({ compact = false }: { compact?: boolean }) {
  const context = useLearnerContext();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadOverride, setUnreadOverride] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const unread = unreadOverride ?? context.data?.unreadNotifications ?? 0;

  useEffect(() => {
    if (!open) return;
    function close(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (!next || loaded || loading) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const payload = (await response.json()) as {
        notifications: NotificationItem[];
        unreadCount: number;
      };
      setItems(payload.notifications);
      setUnreadOverride(payload.unreadCount);
      setLoaded(true);
    } catch {
      setError("Notifications could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  async function markAllRead() {
    setError(null);
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "read-all" }),
      });
      if (!response.ok) throw new Error();
      setItems((current) =>
        current.map((item) => ({
          ...item,
          readAt: item.readAt ?? new Date().toISOString(),
        })),
      );
      setUnreadOverride(0);
      context.refresh();
    } catch {
      setError("Notifications could not be updated.");
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="Notifications"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => void toggle()}
        className={`floating-control relative flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${compact ? "h-11 w-11 border" : "h-11 w-11"}`}
      >
        <PrepNovaIcon name="notification" className="h-5 w-5" />
        {unread ? (
          <span className="absolute right-2 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-white ring-2 ring-white">
            {unread > 9 ? "9+" : unread}
            <span className="sr-only"> unread notifications</span>
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Notifications"
          className="surface-lifted fixed inset-x-4 top-[4.5rem] z-[80] overflow-hidden rounded-xl border sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+0.6rem)] sm:w-[22rem]"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <p className="text-sm font-bold">Notifications</p>
              <p className="text-[11px] text-muted-foreground">
                Updates for this account
              </p>
            </div>
            {unread ? (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="text-xs font-semibold text-primary"
              >
                Mark all read
              </button>
            ) : null}
          </div>
          <div className="max-h-80 overflow-y-auto p-2">
            {loading ? (
              <p className="p-4 text-sm text-muted-foreground" role="status">
                Loading notifications...
              </p>
            ) : error ? (
              <p className="p-4 text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : items.length ? (
              items.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-lg p-3 ${item.readAt ? "" : "bg-primary-subtle"}`}
                >
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {item.message}
                  </p>
                </div>
              ))
            ) : (
              <div className="p-6 text-center">
                <PrepNovaIcon
                  name="notification"
                  className="mx-auto h-6 w-6 text-muted-foreground"
                />
                <p className="mt-3 text-sm font-semibold">
                  You are all caught up
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  New account updates will appear here.
                </p>
              </div>
            )}
          </div>
          <div className="border-t border-border p-2">
            <Link
              href="/notifications"
              prefetch={false}
              onClick={() => setOpen(false)}
              className="flex min-h-10 items-center justify-center rounded-lg text-sm font-semibold text-primary hover:bg-primary-subtle"
            >
              Open notification center
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function TopAccount({ compact = false }: { compact?: boolean }) {
  const { data } = useLearnerContext();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function close(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="Open account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={`flex min-h-11 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${compact ? "" : "px-1.5"}`}
      >
        <Avatar
          name={data?.user.name ?? "Student"}
          image={data?.user.image ?? null}
          className="h-10 w-10"
        />
        {!compact ? (
          <PrepNovaIcon
            name="chevron-down"
            className="h-4 w-4 text-muted-foreground"
          />
        ) : null}
      </button>
      {open ? (
        <div
          role="menu"
          className="surface-lifted absolute right-0 top-[calc(100%+0.6rem)] z-[80] w-64 rounded-xl border p-2"
        >
          <div className="border-b border-border px-3 py-2">
            <p className="truncate text-sm font-bold">
              {data?.user.name ?? "Student"}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {data?.user.roleLabel ?? "IELTS learner"}
            </p>
          </div>
          <AccountLink href="/profile" icon="account">
            Profile & settings
          </AccountLink>
          <AccountLink href="/billing" icon="premium">
            Subscription & billing
          </AccountLink>
          <AccountLink href="/notifications" icon="notification">
            Notifications
          </AccountLink>
          <button
            type="button"
            role="menuitem"
            onClick={() => void signOut({ callbackUrl: "/login" })}
            className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold text-destructive hover:bg-destructive-subtle"
          >
            <PrepNovaIcon name="logout" className="h-4 w-4" /> Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}

function AccountLink({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon: PrepNovaIconName;
  children: ReactNode;
}) {
  return (
    <Link
      role="menuitem"
      href={href}
      prefetch={false}
      className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      <PrepNovaIcon name={Icon} className="h-4 w-4" /> {children}
    </Link>
  );
}

function Avatar({
  name,
  image,
  className,
}: {
  name: string;
  image: string | null;
  className: string;
}) {
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image}
        alt=""
        className={`${className} shrink-0 rounded-full object-cover ring-1 ring-border`}
      />
    );
  }
  return (
    <span
      className={`${className} flex shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}

const MobileDrawer = function MobileDrawer({
  ref,
  pathname,
  guest,
  onClose,
}: {
  ref: React.Ref<HTMLDivElement>;
  pathname: string;
  guest: boolean;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[90] bg-foreground/35 lg:hidden"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        ref={ref}
        id="learner-mobile-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Learner navigation"
        className="glass-sidebar safe-bottom absolute inset-y-0 left-0 flex w-[min(21rem,88vw)] flex-col shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border pr-3">
          <Brand />
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-lg focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Close learner navigation"
          >
            <PrepNovaIcon name="close" className="h-5 w-5" />
          </button>
        </div>
        <nav
          className="min-h-0 flex-1 overflow-y-auto p-3"
          aria-label="Mobile learner navigation"
        >
          <LearnerNavigation
            pathname={pathname}
            collapsed={false}
            onExpand={() => undefined}
            onNavigate={onClose}
          />
        </nav>
        {!guest ? <PlanCard /> : null}
        <SidebarAccount guest={guest} />
      </div>
    </div>
  );
};

function MobileBottomNavigation({
  pathname,
  onMenu,
}: {
  pathname: string;
  onMenu: () => void;
}) {
  const items = [
    primaryNavigation[0],
    primaryNavigation[1],
    primaryNavigation[7],
  ];
  return (
    <nav
      className="glass-sidebar safe-bottom fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t px-2 pt-1.5 lg:hidden"
      aria-label="Priority learner navigation"
    >
      {items.map((item) => {
        const active = isActive(pathname, item.href, item.exact);
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-semibold focus-visible:ring-2 focus-visible:ring-ring ${active ? "text-primary" : "text-muted-foreground"}`}
          >
            <PrepNovaIcon name={item.icon} className="h-5 w-5" />
            {item.label === "All Tests" ? "Tests" : item.label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onMenu}
        className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-semibold text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <PrepNovaIcon name="menu" className="h-5 w-5" /> More
      </button>
    </nav>
  );
}

function formatExamDate(value: string | null) {
  if (!value) return "Set exam date";
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function getInitials(value: string) {
  return (
    value
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "S"
  );
}

function isActive(pathname: string, href: string, exact = false) {
  return exact
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

function getFocusableElements(container: HTMLElement | null) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => element.getClientRects().length > 0);
}

function subscribeToSidebarPreference(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(SIDEBAR_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(SIDEBAR_CHANGE_EVENT, onStoreChange);
  };
}

function getSidebarPreferenceSnapshot() {
  return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
}

function useSidebarCollapsed() {
  return useSyncExternalStore(
    subscribeToSidebarPreference,
    getSidebarPreferenceSnapshot,
    () => false,
  );
}

function setSidebarCollapsed(collapsed: boolean) {
  window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
  window.dispatchEvent(new Event(SIDEBAR_CHANGE_EVENT));
}
