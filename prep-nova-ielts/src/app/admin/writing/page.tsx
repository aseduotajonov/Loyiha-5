import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminWritingManager } from "@/components/writing/admin-writing-manager";
import { getAdminWritingTasks } from "@/lib/writing";

export const metadata: Metadata = { title: "Admin · Writing" };

export const dynamic = "force-dynamic";
export default async function AdminWritingPage() {
  const tasks = await getAdminWritingTasks();

  return (
    <>
      <AdminPageHeader
        title="Writing content"
        description="Create, publish, edit, and review IELTS Writing Task 1 and Task 2 prompts."
        eyebrow="Content"
        tone="orange"
      />
      <AdminWritingManager
        initialTasks={tasks.map((task) => ({
          id: task.id,
          title: task.title ?? "Untitled writing task",
          prompt: task.prompt,
          taskType: task.taskType,
          category: task.category ?? "",
          topic: task.topic ?? "",
          difficulty: task.difficulty,
          imageUrl: task.imageUrl ?? "",
          modelAnswer: task.modelAnswer ?? "",
          status: task.status,
          wordMin: task.wordMin ?? (task.taskType === "TASK_1" ? 150 : 250),
          submissionCount: task._count.submissions,
        }))}
      />
    </>
  );
}
