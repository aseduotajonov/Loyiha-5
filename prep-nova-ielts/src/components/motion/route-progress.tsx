"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type ProgressState = "idle" | "loading" | "done";

/**
 * A thin bar at the top of the viewport while an in-app link navigation is
 * pending. It starts on a same-origin link click and completes when the URL
 * the router renders changes.
 */
export function RouteProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [state, setState] = useState<ProgressState>("idle");
  const timers = useRef<number[]>([]);
  const routeKey = `${pathname}?${searchParams?.toString() ?? ""}`;
  const lastRouteKey = useRef(routeKey);

  useEffect(() => {
    function clearTimers() {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    }

    function onClick(event: MouseEvent) {
      // Capture phase: Next's <Link> calls preventDefault() on every client
      // navigation, so defaultPrevented cannot tell us anything here.
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // Same page (or only the hash changed): nothing will load.
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search
      ) {
        return;
      }
      if (url.pathname.startsWith("/api/")) return;

      clearTimers();
      setState("loading");
      // Never leave the bar hanging if the navigation is abandoned.
      timers.current.push(window.setTimeout(() => setState("done"), 30000));
    }

    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      clearTimers();
    };
  }, []);

  useEffect(() => {
    if (lastRouteKey.current === routeKey) return;
    lastRouteKey.current = routeKey;
    const finish = () =>
      setState((current) => (current === "loading" ? "done" : current));
    // The URL changes as soon as a loading.tsx skeleton shows: keep the bar
    // running until the real page replaces it.
    const skeleton = "[data-route-skeleton]";
    if (!document.querySelector(skeleton)) {
      finish();
      return;
    }
    const observer = new MutationObserver(() => {
      if (document.querySelector(skeleton)) return;
      observer.disconnect();
      finish();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [routeKey]);

  useEffect(() => {
    if (state !== "done") return;
    const id = window.setTimeout(() => setState("idle"), 600);
    return () => window.clearTimeout(id);
  }, [state]);

  return (
    <div className="pn-route-progress" data-state={state} aria-hidden="true">
      <div className="pn-route-progress__bar" />
    </div>
  );
}
