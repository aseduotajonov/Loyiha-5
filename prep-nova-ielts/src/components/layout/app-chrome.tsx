"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { SessionProvider } from "@/components/auth/session-provider";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { LearnerBackground } from "@/components/student/learner-background";
import { LearnerContextProvider } from "@/components/student/learner-context-provider";
import { LearnerWorkspaceChrome } from "@/components/student/student-shell";
import { getRouteKind } from "@/lib/route-kind";

type AppChromeProps = {
  children: React.ReactNode;
};

export function AppChrome({ children }: AppChromeProps) {
  const pathname = usePathname() ?? "/";
  const kind = getRouteKind(pathname);
  // Public pages fade in after a client navigation, never on first paint.
  const [firstPathname] = useState(pathname);
  const navigated = pathname !== firstPathname;

  if (kind === "learner") {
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

  if (kind === "focused-exam") {
    return (
      <LearnerContextProvider>
        <div className="learner-app relative min-h-svh flex-1 bg-background">
          <LearnerBackground pathname={pathname} />
          <div id="main-content" tabIndex={-1} className="relative z-10 min-h-svh">
            {children}
          </div>
        </div>
      </LearnerContextProvider>
    );
  }

  if (kind === "exam") {
    // Exam screens follow the learner's light or dark choice.
    return (
      <LearnerContextProvider>
        <div className="learner-app relative min-h-svh flex-1 bg-background">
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

  if (kind === "admin") {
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

  if (kind === "teacher") {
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
      <main
        key={navigated ? pathname : undefined}
        id="main-content"
        tabIndex={-1}
        className={navigated ? "pn-fade-enter flex-1" : "flex-1"}
      >
        {children}
      </main>
      <Footer />
    </SessionProvider>
  );
}
