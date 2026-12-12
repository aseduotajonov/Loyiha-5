"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, LogOut, Menu, X } from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { mainNavigation } from "@/constants/navigation";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/prepnova/brand-logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/utils";

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const { data: session, status } = useSession();
  const isLandingHome = pathname === "/";
  const isAuthenticated =
    status === "authenticated" && Boolean(session?.user?.id);
  const workspaceHref =
    session?.user?.role === "ADMIN" ? "/admin" : "/dashboard";
  const workspaceLabel = session?.user?.role === "ADMIN" ? "Admin" : "Dashboard";
  // Guests register first, then land on the diagnostic they asked for.
  const startFreeHref = "/register?callbackUrl=%2Ftests%2Fdiagnostic";

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    getFocusableElements(menuRef.current)[0]?.focus();

    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    function closeAtDesktop(event: MediaQueryListEvent) {
      if (event.matches) setMenuOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        requestAnimationFrame(() => menuButtonRef.current?.focus());
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = getFocusableElements(menuRef.current);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    desktopQuery.addEventListener("change", closeAtDesktop);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      desktopQuery.removeEventListener("change", closeAtDesktop);
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

  function closeMenu() {
    setMenuOpen(false);
  }

  // On the landing page, "/#section" links scroll in place. Next's router
  // sometimes drops hash-only navigations before it settles, so do it here.
  function handleNavClick(
    event: MouseEvent<HTMLAnchorElement>,
    href: string,
  ) {
    setMenuOpen(false);
    const [path, hash] = href.split("#");
    if (!hash || (path || "/") !== pathname) return;
    const target = document.getElementById(hash);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    window.history.pushState(null, "", `#${hash}`);
  }

  function logout() {
    setMenuOpen(false);
    void signOut({ callbackUrl: "/login" });
  }

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b backdrop-blur",
        isLandingHome
          ? "border-[#e7eaf2]/80 bg-[#fbfbfd]/90 backdrop-blur-xl dark:border-border dark:bg-background/80"
          : "border-border bg-surface/95 dark:bg-background/90",
      )}
    >
      <div
        className={cn(
          "relative mx-auto flex w-full items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8",
          isLandingHome ? "min-h-[76px] max-w-[1240px]" : "min-h-16 max-w-7xl",
        )}
      >
        <Link
          href="/"
          prefetch={false}
          className="flex min-w-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          aria-label="PrepNova home"
        >
          <BrandLogo
            priority
            className={
              isLandingHome
                ? "w-[152px] sm:w-[162px]"
                : "w-[168px] sm:w-[184px]"
            }
          />
        </Link>

        <nav
          className={cn(
            "hidden items-center lg:flex",
            isLandingHome ? "gap-0.5" : "gap-1",
          )}
          aria-label="Main navigation"
        >
          {mainNavigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              onClick={(event) => handleNavClick(event, item.href)}
              aria-current={
                isNavigationItemActive(pathname, item.href) ? "page" : undefined
              }
              className={cn(
                "px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isLandingHome
                  ? "pn-landing-nav-link rounded-lg hover:bg-transparent"
                  : "rounded-md hover:bg-muted",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          {isAuthenticated ? (
            <>
              <Button
                asChild
                variant="ghost"
                className={cn(
                  "hidden",
                  isLandingHome ? "lg:inline-flex" : "md:inline-flex",
                )}
              >
                <Link href={workspaceHref} prefetch={false}>
                  {workspaceLabel}
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                className={cn(
                  "hidden",
                  isLandingHome ? "lg:inline-flex" : "md:inline-flex",
                )}
                onClick={logout}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Button
                asChild
                variant="ghost"
                className={cn(
                  "hidden",
                  isLandingHome ? "lg:inline-flex" : "md:inline-flex",
                )}
              >
                <Link href="/login" prefetch={false}>
                  Sign in
                </Link>
              </Button>
              <Button
                asChild
                className={cn(
                  "group hidden min-h-11",
                  isLandingHome
                    ? "rounded-xl px-5 shadow-[0_7px_18px_rgba(49,87,225,0.16)] transition-[background-color,box-shadow,transform] duration-200 ease-out hover:-translate-y-px hover:shadow-[0_10px_22px_rgba(49,87,225,0.2)] active:translate-y-0 active:scale-[0.99] lg:inline-flex"
                    : "md:inline-flex",
                )}
              >
                <Link href={startFreeHref} prefetch={false}>
                  Start free
                  <ArrowRight
                    data-icon="inline-end"
                    className={cn(
                      "h-4 w-4",
                      isLandingHome &&
                        "transition-transform duration-200 ease-out group-hover:translate-x-0.5",
                    )}
                    aria-hidden="true"
                  />
                </Link>
              </Button>
            </>
          )}
          <button
            ref={menuButtonRef}
            type="button"
            className={cn(
              "flex h-11 w-11 items-center justify-center border border-border bg-surface text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:hidden",
              isLandingHome ? "rounded-xl" : "rounded-md",
            )}
            aria-label={
              menuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((current) => !current)}
          >
            {menuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {menuOpen ? (
          <div
            ref={menuRef}
            id="mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-navigation-title"
            className={cn(
              "absolute top-[calc(100%+0.5rem)] z-50 max-h-[calc(100svh-5rem)] overflow-y-auto border border-border bg-surface p-2 shadow-[0_24px_70px_rgba(16,24,40,0.16)] lg:hidden",
              isLandingHome
                ? "left-0 right-0 rounded-2xl sm:left-6 sm:right-6"
                : "left-0 right-0 rounded-lg",
            )}
          >
            <p id="mobile-navigation-title" className="sr-only">
              Navigation menu
            </p>
            <nav className="grid gap-1" aria-label="Mobile navigation">
              {mainNavigation.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  aria-current={
                    isNavigationItemActive(pathname, item.href)
                      ? "page"
                      : undefined
                  }
                  className="min-h-11 rounded-md px-3 py-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={(event) => handleNavClick(event, item.href)}
                >
                  {item.label}
                </Link>
              ))}
              <div className="my-1 h-px bg-border" />
              <ThemeToggle withLabel />
              {isAuthenticated ? (
                <>
                  <Link
                    href={workspaceHref}
                    prefetch={false}
                    className="min-h-11 rounded-md px-3 py-3 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={closeMenu}
                  >
                    {workspaceLabel}
                  </Link>
                  <button
                    type="button"
                    className="min-h-11 rounded-md px-3 py-3 text-left text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={logout}
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    prefetch={false}
                    className="min-h-11 rounded-md px-3 py-3 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={closeMenu}
                  >
                    Sign in
                  </Link>
                  <Link
                    href={startFreeHref}
                    prefetch={false}
                    className="min-h-11 rounded-md bg-primary px-3 py-3 text-sm font-semibold text-white hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    onClick={closeMenu}
                  >
                    Start free
                  </Link>
                </>
              )}
            </nav>
          </div>
        ) : null}
      </div>
    </header>
  );
}

function getFocusableElements(container: HTMLElement | null) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  );
}

function isNavigationItemActive(pathname: string | null, href: string) {
  if (href.includes("#")) return false;
  const itemPath = href.split("#", 1)[0] || "/";
  return pathname === itemPath;
}
