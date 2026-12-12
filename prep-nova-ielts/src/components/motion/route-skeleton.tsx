"use client";

import { usePathname } from "next/navigation";
import {
  AccountSkeleton,
  DashboardSkeleton,
  HelpSkeleton,
  HeroPageSkeleton,
  ListPageSkeleton,
  MistakesSkeleton,
  PracticeLibrarySkeleton,
  ResultsSkeleton,
  SettingsSkeleton,
  StudyPlanSkeleton,
  VocabularySkeleton,
} from "@/components/motion/learner-skeletons";
import {
  AdminPageSkeleton,
  ExamLoadingScreen,
  LearnerPageSkeleton,
  PublicPageSkeleton,
} from "@/components/motion/page-skeletons";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import { getRouteKind } from "@/lib/route-kind";

/**
 * The loading state for whatever route is being opened. Every loading.tsx
 * renders this, so a boundary picks the right skeleton for the incoming URL
 * even when it also covers deeper segments (a test list and its attempts).
 */
export function RouteSkeleton() {
  const pathname = usePathname() ?? "/";
  const kind = getRouteKind(pathname);

  if (kind === "exam" || kind === "focused-exam") return <ExamLoadingScreen />;
  if (kind === "admin") return <AdminPageSkeleton />;
  if (kind !== "learner") return <PublicPageSkeleton />;

  switch (pathname) {
    case "/dashboard":
      return <DashboardSkeleton />;
    case "/tests":
      return (
        <PracticeLibrarySkeleton
          title="All Tests"
          description="Find the right published practice for today."
          summary="focus"
          chips={5}
        />
      );
    case "/tests/listening":
      return (
        <PracticeLibrarySkeleton
          title="Listening"
          description="Build accuracy across published IELTS Listening practice with autosave and result review."
          summary="hero"
          chips={6}
        />
      );
    case "/tests/reading":
      return (
        <PracticeLibrarySkeleton
          title="Reading"
          description="Build speed, accuracy, and comprehension across published IELTS Reading practice."
          summary="hero"
          chips={5}
        />
      );
    case "/writing":
      return (
        <PracticeLibrarySkeleton
          title="Writing"
          description="Build structure, clarity, and task response across the published IELTS Writing library."
          summary="hero"
          chips={3}
          action
        />
      );
    case "/progress":
      return <ResultsSkeleton />;
    case "/study-plan":
      return <StudyPlanSkeleton />;
    case "/vocabulary":
      return <VocabularySkeleton />;
    case "/mistakes":
      return <MistakesSkeleton />;
    case "/billing":
      return <AccountSkeleton />;
    case "/profile":
      return <SettingsSkeleton />;
    case "/help":
      return <HelpSkeleton />;
    case "/notifications":
      return (
        <ListPageSkeleton
          eyebrow="Account"
          title="Notifications"
          description="Evaluation, study-plan, attempt, and subscription updates connected to this account."
          rows={3}
        />
      );
    case "/writing/submissions":
      return (
        <ListPageSkeleton
          eyebrow="Writing history"
          title="Writing submissions"
          description="Drafts, submitted essays, and AI feedback."
          rows={5}
        />
      );
    case "/full-mock":
      return (
        <HeroPageSkeleton
          title="Full Mock"
          description="A complete Listening, Reading and Writing mock, put together from tests you haven't done yet."
        />
      );
    case "/articles":
      return (
        <HeroPageSkeleton
          title="Articles"
          description="Guides, strategies and reading practice from the PrepNova team."
        />
      );
    case "/resources":
      return (
        <LearnerPageSkeleton
          title="Resources"
          description="Free, trusted IELTS material from official and well-known publishers, sorted by skill."
        />
      );
    case "/ask-ai":
      return (
        <LearnerPageSkeleton
          title="Ask AI"
          description="Chat with an IELTS tutor about any part of the exam."
        />
      );
    case "/tests/diagnostic":
      return (
        <LearnerPageSkeleton
          title="Focused Diagnostic"
          description="Take a short IELTS diagnostic and save a current-band estimate to your dashboard."
        />
      );
    case "/speaking":
      return (
        <LearnerPageSkeleton
          title="Speaking"
          description={
            SPEAKING_ENABLED
              ? "Build fluency, confidence, and response quality across published IELTS Speaking prompts."
              : "Speaking practice is part of an upcoming PrepNova update."
          }
        />
      );
    default:
      // Results, reviews, articles and other detail pages.
      return <LearnerPageSkeleton />;
  }
}
