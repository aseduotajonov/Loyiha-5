import type { Metadata } from "next";
import { WritingWorkspace } from "@/components/writing/writing-workspace";
import { getWritingWorkspaceData } from "@/lib/writing";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Writing Task 1" };

export const dynamic = "force-dynamic";
export default async function WritingTask1Page() {
  const session = await requireAuth();
  const { tasks, drafts, usage } = await getWritingWorkspaceData(session.user.id, "TASK_1");

  return (
    <WritingWorkspace
      draftStorageScope={session.user.id}
      tasks={tasks.map((task) => ({
        id: task.id,
        title: task.title ?? "Writing Task 1",
        prompt: task.prompt,
        taskType: task.taskType,
        category: task.category ?? "Task 1",
        topic: task.topic ?? "",
        difficulty: task.difficulty,
        imageUrl: task.imageUrl ?? "",
        modelAnswer: task.modelAnswer ?? "",
        wordMin: task.wordMin ?? 150,
        durationMinutes: task.section.durationMinutes ?? task.section.test.durationMinutes ?? 20,
      }))}
      drafts={drafts.map((draft) => ({
        id: draft.id,
        writingTaskId: draft.writingTaskId,
        content: draft.content,
        timeSpentSec: draft.timeSpentSec,
        updatedAt: draft.updatedAt.toISOString(),
      }))}
      usage={usage}
    />
  );
}
