/**
 * Which chrome a pathname renders in. Shared by AppChrome and the root
 * loading screen so a loading skeleton matches the page that will replace it.
 */
export type RouteKind =
  "learner" | "focused-exam" | "exam" | "admin" | "teacher" | "public";

const LEARNER_PREFIXES = [
  "/dashboard",
  "/tests",
  "/onboarding",
  "/profile",
  "/notifications",
  "/progress",
  "/study-plan",
  "/vocabulary",
  "/mistakes",
  "/billing",
  "/full-mock",
  "/writing",
  "/speaking",
  "/resources",
  "/articles",
  "/help",
  "/ask-ai",
];

export function getRouteKind(pathname: string): RouteKind {
  const isExamRoute =
    isSingleResourceRoute(pathname, "/tests/diagnostic") ||
    isSingleResourceRoute(pathname, "/tests/listening") ||
    isSingleResourceRoute(pathname, "/tests/reading") ||
    isSingleResourceRoute(pathname, "/full-mock") ||
    pathname === "/writing/task-1" ||
    pathname === "/writing/task-2" ||
    pathname === "/speaking/practice" ||
    isRouteOrDescendant(pathname, "/speaking/simulation");
  const isLearnerRoute =
    LEARNER_PREFIXES.some((prefix) => isRouteOrDescendant(pathname, prefix)) ||
    isResourceDetailRoute(pathname, "/tests/listening") ||
    isResourceDetailRoute(pathname, "/tests/reading");

  if (isLearnerRoute && !isExamRoute) return "learner";

  // Listening and Reading attempts run full screen like the computer-delivered
  // IELTS test: no app navigation, only the runner's own "Save & exit".
  if (
    isSingleResourceRoute(pathname, "/tests/listening") ||
    isSingleResourceRoute(pathname, "/tests/reading") ||
    pathname === "/full-mock/listening" ||
    pathname === "/full-mock/reading"
  ) {
    return "focused-exam";
  }
  if (isExamRoute) return "exam";
  if (isRouteOrDescendant(pathname, "/admin")) return "admin";
  if (isRouteOrDescendant(pathname, "/teacher")) return "teacher";
  return "public";
}

function isRouteOrDescendant(pathname: string, route: string) {
  return pathname === route || pathname.startsWith(`${route}/`);
}

function isSingleResourceRoute(pathname: string, route: string) {
  const remainder = pathname.startsWith(`${route}/`)
    ? pathname.slice(route.length + 1)
    : "";
  return Boolean(remainder && !remainder.includes("/"));
}

function isResourceDetailRoute(pathname: string, route: string) {
  return pathname.startsWith(`${route}/`);
}
