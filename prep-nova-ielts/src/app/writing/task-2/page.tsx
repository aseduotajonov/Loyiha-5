import type { Metadata } from "next";
import { WritingWorkspace } from "@/components/writing/writing-workspace";
import { getWritingWorkspaceData } from "@/lib/writing";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Writing Task 2" };

export const dynamic = "force-dynamic";
export default async function WritingTask2Page() {
  const session = await requireAuth();
  const { tasks, drafts, usage } = await getWritingWorkspaceData(session.user.id, "TASK_2");

  return (
    <WritingWorkspace
      draftStorageScope={session.user.id}
      tasks={tasks.map((task) => ({
        id: task.id,
        title: task.title ?? "Writing Task 2",
        prompt: task.prompt,
        taskType: task.taskType,
        category: task.category ?? "Task 2",
        topic: task.topic ?? "",
        difficulty: task.difficulty,
        imageUrl: task.imageUrl ?? "",
        modelAnswer: task.modelAnswer ?? "",
        wordMin: task.wordMin ?? 250,
        durationMinutes: task.section.durationMinutes ?? task.section.test.durationMinutes ?? 40,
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
