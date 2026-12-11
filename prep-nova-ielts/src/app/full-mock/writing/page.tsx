import type { Metadata } from "next";
import { SubmissionStatus } from "@prisma/client";
import { redirect } from "next/navigation";
import { FullMockWritingRunner } from "@/components/writing/full-mock-writing-runner";
import { readFullMockPlan } from "@/lib/full-mock-session";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";
import { getWritingAiUsage } from "@/lib/writing";

export const metadata: Metadata = { title: "Full mock · Writing" };

export const dynamic = "force-dynamic";

/** Both Writing tasks share one clock, as in the real test. */
const WRITING_MINUTES = 60;

/** The full mock's Writing section: Task 1 and Task 2 as one 60-minute test. */
export default async function FullMockWritingPage() {
  const session = await requireAuth("/full-mock");
  const userId = session.user.id;
  const plan = await readFullMockPlan(userId);
  if (!plan) redirect("/full-mock");

  const steps = plan.steps.filter((step) => step.key.startsWith("W"));
  if (!steps.length) redirect("/full-mock");
  const since = new Date(plan.createdAt);

  const [tasks, submissions, usage] = await Promise.all([
    prisma.writingTask.findMany({
      where: { id: { in: steps.map((step) => step.id) } },
      select: {
        id: true,
        title: true,
        prompt: true,
        taskType: true,
        imageUrl: true,
        wordMin: true,
      },
    }),
    prisma.writingSubmission.findMany({
      where: {
        userId,
        writingTaskId: { in: steps.map((step) => step.id) },
        updatedAt: { gte: since },
      },
      select: {
        id: true,
        writingTaskId: true,
        status: true,
        content: true,
        timeSpentSec: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    getWritingAiUsage(userId),
  ]);

  const runnerTasks = steps.flatMap((step) => {
    const task = tasks.find((item) => item.id === step.id);
    if (!task) return [];
    const finished = submissions.find(
      (item) =>
        item.writingTaskId === task.id &&
        item.status !== SubmissionStatus.DRAFT,
    );
    const draft = submissions.find(
      (item) =>
        item.writingTaskId === task.id &&
        item.status === SubmissionStatus.DRAFT,
    );
    const saved = finished ?? draft;
    return [
      {
        id: task.id,
        title: task.title ?? (task.taskType === "TASK_1" ? "Task 1" : "Task 2"),
        prompt: task.prompt,
        taskType: task.taskType,
        imageUrl: task.imageUrl ?? "",
        wordMin: task.wordMin ?? (task.taskType === "TASK_1" ? 150 : 250),
        content: saved?.content ?? "",
        submissionId: saved?.id ?? null,
        submitted: Boolean(finished),
        timeSpentSec: saved?.timeSpentSec ?? 0,
      },
    ];
  });
  if (!runnerTasks.length) redirect("/full-mock");
  // Everything already handed in: the feedback links live on the mock page.
  if (runnerTasks.every((task) => task.submitted)) redirect("/full-mock");

  return (
    <FullMockWritingRunner
      durationMinutes={WRITING_MINUTES}
      initialElapsedSec={Math.max(
        0,
        ...runnerTasks.map((task) => task.timeSpentSec),
      )}
      tasks={runnerTasks}
      usage={{ remaining: usage.remaining }}
    />
  );
}
