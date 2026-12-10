import Image from "next/image";
import { cn } from "@/lib/utils";

export const prepnovaBrand = {
  horizontal: "/assets/prepnova/brand/prepnova-logo-horizontal.svg",
  /** Light-ink wordmark for dark backgrounds. */
  horizontalDark: "/assets/prepnova/brand/prepnova-logo-horizontal-dark.svg",
  mark: "/assets/prepnova/brand/prepnova-mark.svg",
  monochrome: "/assets/prepnova/brand/prepnova-logo-monochrome.svg",
  markCurrentColor: "/assets/prepnova/brand/prepnova-mark-currentcolor.svg",
  favicon: "/assets/prepnova/brand/prepnova-favicon.svg",
  appIcon: "/assets/prepnova/brand/prepnova-app-icon.svg",
} as const;

export const prepnovaRouteAssets = {
  dashboard: asset("dashboard", "dashboard-progress"),
  "all-tests": asset("all-tests", "all-tests-library"),
  listening: asset("listening", "listening-focus"),
  reading: asset("reading", "reading-comprehension"),
  writing: asset("writing", "writing-revision"),
  speaking: asset("speaking", "speaking-session"),
  "full-mock": asset("full-mock", "full-mock-readiness"),
  results: asset("results", "results-insights"),
  "learn-improve": asset("learn-improve", "learn-improve-path"),
  vocabulary: asset("vocabulary", "vocabulary-review"),
  resources: asset("resources", "resources-library"),
  articles: asset("articles", "articles-editorial"),
  messages: asset("messages", "messages-study-chat"),
  community: asset("community", "community-study-circle"),
  "ask-ai": asset("ask-ai", "ask-ai-guidance"),
  "help-center": asset("help-center", "help-center-guidance"),
  settings: asset("settings", null),
  "account-plan": asset("account-plan", null),
} as const;

export type PrepNovaRouteAsset = keyof typeof prepnovaRouteAssets;

export type PrepNovaIconName =
  | "accessibility"
  | "account"
  | "all-tests"
  | "arrow-right"
  | "arrow-up-right"
  | "articles"
  | "ask-ai"
  | "attachment"
  | "bookmark"
  | "calendar"
  | "camera"
  | "check"
  | "chevron-down"
  | "chevron-right"
  | "close"
  | "community"
  | "copy"
  | "credit-card"
  | "dashboard"
  | "devices"
  | "download"
  | "edit"
  | "emoji"
  | "error"
  | "external-link"
  | "eye"
  | "eye-off"
  | "feedback"
  | "file"
  | "filter"
  | "flag"
  | "folder"
  | "fullscreen"
  | "fullscreen-exit"
  | "full-mock"
  | "grip-vertical"
  | "headphones"
  | "help-center"
  | "helpful"
  | "history"
  | "info"
  | "invoice"
  | "language"
  | "learn-improve"
  | "learning"
  | "link"
  | "listening"
  | "lock"
  | "logout"
  | "mail"
  | "menu"
  | "messages"
  | "microphone"
  | "minus"
  | "moon"
  | "more-horizontal"
  | "notification"
  | "panel-left"
  | "panel-right"
  | "pause"
  | "play"
  | "plus"
  | "premium"
  | "reading"
  | "redo"
  | "refresh"
  | "reply"
  | "report"
  | "resize"
  | "resources"
  | "results"
  | "retry"
  | "save"
  | "search"
  | "send"
  | "settings"
  | "share"
  | "shield"
  | "sort"
  | "speaking"
  | "streak"
  | "sun"
  | "target"
  | "text-size"
  | "timer"
  | "trash"
  | "undo"
  | "upload"
  | "user-plus"
  | "video"
  | "vocabulary"
  | "volume"
  | "volume-muted"
  | "warning"
  | "wifi"
  | "wifi-off"
  | "writing";

export type PrepNovaSkillIconName =
  | "listening"
  | "reading"
  | "writing"
  | "speaking"
  | "full-mock"
  | "results"
  | "learning"
  | "ask-ai";

export type PrepNovaStateName =
  | "empty-articles"
  | "empty-chat-history"
  | "empty-community"
  | "empty-messages"
  | "empty-notifications"
  | "empty-resources"
  | "empty-results"
  | "empty-tests"
  | "empty-vocabulary"
  | "generic-error"
  | "help-search"
  | "learning-path"
  | "microphone-permission"
  | "no-search-results"
  | "offline"
  | "premium-upgrade"
  | "restricted-content";

export function PrepNovaIcon({
  name,
  className,
}: {
  name: PrepNovaIconName;
  className?: string;
}) {
  return (
    <span
      className={cn("pn-icon-mask", className)}
      style={{
        WebkitMaskImage: `url(/assets/prepnova/icons/ui/${name}.svg)`,
        maskImage: `url(/assets/prepnova/icons/ui/${name}.svg)`,
      }}
      aria-hidden="true"
    />
  );
}

export function PrepNovaSkillIcon({
  name,
  className,
  priority = false,
}: {
  name: PrepNovaSkillIconName;
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={`/assets/prepnova/icons/skill/${name}.svg`}
      alt=""
      width={96}
      height={96}
      priority={priority}
      className={cn("pn-skill-icon", className)}
      aria-hidden="true"
    />
  );
}

export function PrepNovaIllustration({
  route,
  className,
  priority = false,
}: {
  route: PrepNovaRouteAsset;
  className?: string;
  priority?: boolean;
}) {
  const illustration = prepnovaRouteAssets[route].illustration;
  if (!illustration) return null;
  return (
    <Image
      src={illustration}
      alt=""
      width={1024}
      height={1024}
      unoptimized
      priority={priority}
      loading={priority ? undefined : "lazy"}
      sizes="(max-width: 768px) 0px, (max-width: 1280px) 280px, 420px"
      className={cn("pn-route-illustration", className)}
      aria-hidden="true"
    />
  );
}

export function PrepNovaStateIllustration({
  name,
  className,
}: {
  name: PrepNovaStateName;
  className?: string;
}) {
  return (
    <Image
      src={`/assets/prepnova/illustrations/states/${name}.svg`}
      alt=""
      width={420}
      height={320}
      loading="lazy"
      className={cn("pn-state-illustration", className)}
      aria-hidden="true"
    />
  );
}

function asset(motifName: string, illustrationName: string | null) {
  return {
    motif: `/assets/prepnova/motifs/routes/${motifName}.svg`,
    illustration: illustrationName
      ? `/assets/prepnova/illustrations/webp/${illustrationName}.webp`
      : null,
  } as const;
}
