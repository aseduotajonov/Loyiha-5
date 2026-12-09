import { AttemptStatus } from "@prisma/client";
import { calculateStudyStreak } from "@/lib/dashboard-analytics";
import { prisma } from "@/lib/prisma";
import type { BooleanEntitlement } from "@/constants/billing";
import { getSubscriptionAccess } from "@/lib/subscription";

export type LearnerContextData = {
  user: {
    name: string;
    image: string | null;
    roleLabel: string;
  };
  examDate: string | null;
  daysUntilExam: number | null;
  targetBand: number | null;
  streak: number;
  unreadNotifications: number;
  plan: {
    name: string;
    slug: string;
    isPremium: boolean;
    canUpgrade: boolean;
    /** Plan features this learner does not have yet; the sidebar marks them locked. */
    locked: BooleanEntitlement[];
  };
  timezone: null;
};

export async function getLearnerContext(userId: string): Promise<LearnerContextData> {
  const [user, attempts, writing, speaking, completedTasks, unreadNotifications, access] =
    await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: {
          name: true,
          image: true,
          profile: { select: { examDate: true, targetBand: true } },
        },
      }),
      prisma.attempt.findMany({
        where: {
          userId,
          status: {
            in: [AttemptStatus.IN_PROGRESS, AttemptStatus.SUBMITTED, AttemptStatus.SCORED],
          },
        },
        orderBy: { updatedAt: "desc" },
        take: 90,
        select: { completedAt: true, updatedAt: true },
      }),
      prisma.writingSubmission.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        take: 60,
        select: { updatedAt: true },
      }),
      prisma.speakingSubmission.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        take: 60,
        select: { updatedAt: true },
      }),
      prisma.dailyTask.findMany({
        where: { studyPlan: { userId }, completedAt: { not: null } },
        orderBy: { completedAt: "desc" },
        take: 90,
        select: { completedAt: true },
      }),
      prisma.notification.count({ where: { userId, readAt: null } }),
      getSubscriptionAccess(userId),
    ]);

  const examDate = user.profile?.examDate ?? null;
  const activityDates = [
    ...attempts.map((attempt) => attempt.completedAt ?? attempt.updatedAt),
    ...writing.map((submission) => submission.updatedAt),
    ...speaking.map((submission) => submission.updatedAt),
    ...completedTasks.flatMap((task) => (task.completedAt ? [task.completedAt] : [])),
  ];

  return {
    user: {
      name: user.name?.trim() || "Student",
      image: user.image,
      roleLabel: access.isPremium ? `${access.plan.name} learner` : "IELTS learner",
    },
    examDate: examDate?.toISOString() ?? null,
    daysUntilExam: examDate ? differenceInUtcDays(examDate, new Date()) : null,
    targetBand: user.profile?.targetBand ?? null,
    streak: calculateStudyStreak(activityDates),
    unreadNotifications,
    plan: {
      name: access.plan.name,
      slug: access.plan.slug,
      isPremium: access.isPremium,
      canUpgrade: !access.isPremium,
      locked: lockableFeatures.filter((feature) => !access.entitlements[feature]),
    },
    timezone: null,
  };
}

const lockableFeatures: BooleanEntitlement[] = [
  "progressTracking",
  "vocabularyNotebook",
  "mistakeNotebook",
];

function differenceInUtcDays(future: Date, now: Date) {
  const futureDay = Date.UTC(future.getUTCFullYear(), future.getUTCMonth(), future.getUTCDate());
  const currentDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.ceil((futureDay - currentDay) / 86_400_000);
}
