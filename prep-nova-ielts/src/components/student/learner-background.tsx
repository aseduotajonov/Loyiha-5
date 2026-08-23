import Image from "next/image";
import {
  prepnovaRouteAssets,
  type PrepNovaRouteAsset,
} from "@/components/prepnova/prepnova-assets";

const routeMatchers: Array<{
  route: PrepNovaRouteAsset;
  matches: (pathname: string) => boolean;
}> = [
  {
    route: "results",
    matches: (path) =>
      path.startsWith("/progress") ||
      path.startsWith("/reports") ||
      /\/(result|review)(\/|$)/.test(path),
  },
  { route: "dashboard", matches: (path) => path === "/dashboard" },
  { route: "all-tests", matches: (path) => path === "/tests" },
  {
    route: "listening",
    matches: (path) => path.startsWith("/tests/listening"),
  },
  { route: "reading", matches: (path) => path.startsWith("/tests/reading") },
  { route: "writing", matches: (path) => path.startsWith("/writing") },
  { route: "speaking", matches: (path) => path.startsWith("/speaking") },
  {
    route: "full-mock",
    matches: (path) =>
      path.startsWith("/full-mock") || path.startsWith("/tests/full-mock"),
  },
  {
    route: "learn-improve",
    matches: (path) =>
      path.startsWith("/study-plan") ||
      path.startsWith("/mistakes") ||
      path.startsWith("/onboarding"),
  },
  { route: "vocabulary", matches: (path) => path.startsWith("/vocabulary") },
  { route: "resources", matches: (path) => path.startsWith("/resources") },
  { route: "articles", matches: (path) => path.startsWith("/articles") },
  { route: "messages", matches: (path) => path.startsWith("/messages") },
  { route: "community", matches: (path) => path.startsWith("/community") },
  { route: "ask-ai", matches: (path) => path.startsWith("/ask-ai") },
  { route: "help-center", matches: (path) => path.startsWith("/help") },
  { route: "account-plan", matches: (path) => path.startsWith("/billing") },
  {
    route: "settings",
    matches: (path) =>
      path.startsWith("/profile") || path.startsWith("/settings"),
  },
];

export function LearnerBackground({ pathname }: { pathname: string }) {
  const normalizedPath = pathname.split("?")[0] || "/dashboard";
  const route =
    routeMatchers.find((item) => item.matches(normalizedPath))?.route ??
    "dashboard";
  const { motif } = prepnovaRouteAssets[route];

  return (
    <div
      className={`pn-atmosphere pn-atmosphere--${route}`}
      data-composition={route}
      aria-hidden="true"
    >
      <span className="pn-atmosphere__field pn-atmosphere__field--primary" />
      <span className="pn-atmosphere__field pn-atmosphere__field--secondary" />
      <span className="pn-atmosphere__field pn-atmosphere__field--lower" />
      {route === "dashboard" ? (
        <>
          <span className="pn-dashboard-word">IELTS</span>
          <span className="pn-dashboard-grid" />
        </>
      ) : null}
      <div className={`pn-route-motif-host pn-route-motif-host--${route}`}>
        <Image
          src={motif}
          alt=""
          width={640}
          height={420}
          priority
          className="pn-route-motif"
        />
      </div>
    </div>
  );
}
