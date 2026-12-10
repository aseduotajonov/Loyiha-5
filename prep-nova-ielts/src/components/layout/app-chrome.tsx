"use client";

import { usePathname } from "next/navigation";
import { SessionProvider } from "@/components/auth/session-provider";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { LearnerBackground } from "@/components/student/learner-background";
import { LearnerContextProvider } from "@/components/student/learner-context-provider";
import { LearnerWorkspaceChrome } from "@/components/student/student-shell";

type AppChromeProps = {
  children: React.ReactNode;
};

export function AppChrome({ children }: AppChromeProps) {
  const pathname = usePathname() ?? "/";
  const isAdminRoute = isRouteOrDescendant(pathname, "/admin");
  const isTeacherRoute = isRouteOrDescendant(pathname, "/teacher");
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
    [
      "/dashboard",
      "/tests",
      "/onboarding",
      "/profile",
      "/notifications",
      "/progress",
      "/study-plan",
      "/vocabulary",
      "/mistakes",
      "/reports",
      "/billing",
      "/full-mock",
      "/writing",
      "/speaking",
      "/resources",
      "/articles",
      "/messages",
      "/community",
      "/help",
      "/ask-ai",
    ].some((prefix) => isRouteOrDescendant(pathname, prefix)) ||
    isResourceDetailRoute(pathname, "/tests/listening") ||
    isResourceDetailRoute(pathname, "/tests/reading");

  if (isLearnerRoute && !isExamRoute) {
    const learnerChrome = (
      <LearnerContextProvider>
        <div className="learner-app relative min-h-svh flex-1">
          <LearnerBackground pathname={pathname} />
          <div
            id="main-content"
            tabIndex={-1}
            className="relative z-10 min-h-svh"
          >
            {children}
          </div>
        </div>
      </LearnerContextProvider>
    );
    return pathname === "/onboarding" ? (
      <SessionProvider>{learnerChrome}</SessionProvider>
    ) : (
      learnerChrome
    );
  }

  // Listening and Reading attempts run full screen like the computer-delivered
  // IELTS test: no app navigation, only the runner's own "Save & exit".
  const isFocusedExam =
    isSingleResourceRoute(pathname, "/tests/listening") ||
    isSingleResourceRoute(pathname, "/tests/reading");

  if (isFocusedExam) {
    return (
      <LearnerContextProvider>
        <div className="learner-app pn-force-light relative min-h-svh flex-1 bg-background">
          <LearnerBackground pathname={pathname} />
          <div id="main-content" tabIndex={-1} className="relative z-10 min-h-svh">
            {children}
          </div>
        </div>
      </LearnerContextProvider>
    );
  }

  if (isExamRoute) {
    // Exam screens stay light in dark mode: they mirror the exam interface.
    return (
      <LearnerContextProvider>
        <div className="learner-app pn-force-light relative min-h-svh flex-1 bg-background">
          <LearnerBackground pathname={pathname} />
          <div
            id="main-content"
            tabIndex={-1}
            className="relative z-10 min-h-svh"
          >
            <LearnerWorkspaceChrome>{children}</LearnerWorkspaceChrome>
          </div>
        </div>
      </LearnerContextProvider>
    );
  }

  if (isAdminRoute) {
    // Admin shares the learner surfaces, including dark mode.
    return (
      <div
        id="main-content"
        tabIndex={-1}
        className="learner-app relative min-h-svh flex-1 bg-background"
      >
        {children}
      </div>
    );
  }

  if (isTeacherRoute) {
    // Staff tools keep the light palette until they get their own dark styles.
    return (
      <div id="main-content" tabIndex={-1} className="pn-force-light flex-1 bg-background">
        {children}
      </div>
    );
  }

  return (
    <SessionProvider>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1">
        {children}
      </main>
      <Footer />
    </SessionProvider>
  );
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
