"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { THEME_CHANGE_EVENT, applyThemePreference } from "./theme";

function subscribe(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  media.addEventListener("change", onChange);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
    media.removeEventListener("change", onChange);
  };
}

const isDarkNow = () => document.documentElement.classList.contains("dark");

type ThemeToggleProps = {
  className?: string;
  /** Show a text label next to the icon (for menus). */
  withLabel?: boolean;
};

/** Switches between light and dark; the choice is remembered on this device. */
export function ThemeToggle({ className, withLabel = false }: ThemeToggleProps) {
  // Server render assumes light; the inline head script has already set the
  // real class, and this hook re-reads it right after hydration.
  const dark = useSyncExternalStore(subscribe, isDarkNow, () => false);
  const label = dark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={() => applyThemePreference(dark ? "light" : "dark")}
      aria-label={withLabel ? undefined : label}
      title={label}
      className={cn(
        "inline-flex items-center justify-center gap-2 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        withLabel
          ? "min-h-11 w-full justify-start rounded-md px-3 py-3 text-sm font-semibold hover:bg-muted"
          : "h-10 w-10 rounded-xl border border-border bg-card hover:bg-muted",
        className,
      )}
    >
      <span className="relative grid h-[18px] w-[18px] place-items-center">
        <Sun
          className={cn(
            "absolute h-[18px] w-[18px] transition-all duration-300",
            dark ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0",
          )}
          aria-hidden="true"
        />
        <Moon
          className={cn(
            "absolute h-[18px] w-[18px] transition-all duration-300",
            dark ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100",
          )}
          aria-hidden="true"
        />
      </span>
      {withLabel ? <span>{dark ? "Light mode" : "Dark mode"}</span> : null}
    </button>
  );
}
