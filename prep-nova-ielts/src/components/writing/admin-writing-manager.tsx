"use client";

import { useState, useTransition } from "react";
import { Edit3, FileImage, Plus, Save, Trash2, Upload } from "lucide-react";
import { AdminStatusPill } from "@/components/admin/admin-status-pill";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { uploadAdminFile } from "@/lib/admin-upload-client";
import {
  writingDifficultyLabels,
  writingTask1Categories,
  writingTask2Categories,
  writingTaskTypeLabels,
} from "@/constants/writing";

type AdminWritingTask = {
  id: string;
  title: string;
  prompt: string;
  taskType: "TASK_1" | "TASK_2";
  category: string;
  topic: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  imageUrl: string;
  modelAnswer: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  wordMin: number;
  submissionCount: number;
};

type AdminWritingTaskApi = Omit<AdminWritingTask, "submissionCount"> & {
  category?: string | null;
  topic?: string | null;
  imageUrl?: string | null;
  modelAnswer?: string | null;
  wordMin?: number | null;
  _count?: { submissions: number };
  submissionCount?: number;
};

type WritingForm = Omit<AdminWritingTask, "id" | "submissionCount">;

const defaultForm = (): WritingForm => ({
  title: "Writing Task 2 Practice",
  prompt: "",
  taskType: "TASK_2",
  category: "Opinion essay",
  topic: "",
  difficulty: "MEDIUM",
  imageUrl: "",
  modelAnswer: "",
  status: "DRAFT",
  wordMin: 250,
});

export function AdminWritingManager({
  initialTasks,
}: {
  initialTasks: AdminWritingTask[];
}) {
  const [tasks, setTasks] = useState(initialTasks);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<WritingForm>(defaultForm);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const categories =
    form.taskType === "TASK_1"
      ? writingTask1Categories
      : writingTask2Categories;

  function startNew(taskType: "TASK_1" | "TASK_2" = "TASK_2") {
    const next = defaultForm();
    next.taskType = taskType;
    next.category = taskType === "TASK_1" ? "Line graph" : "Opinion essay";
    next.wordMin = taskType === "TASK_1" ? 150 : 250;
    next.title =
      taskType === "TASK_1"
        ? "Writing Task 1 Practice"
        : "Writing Task 2 Practice";
    setForm(next);
    setEditingId(null);
    setMessage(null);
  }

  function startEdit(task: AdminWritingTask) {
    setEditingId(task.id);
    setForm({
      title: task.title,
      prompt: task.prompt,
      taskType: task.taskType,
      category: task.category,
      topic: task.topic,
      difficulty: task.difficulty,
      imageUrl: task.imageUrl,
      modelAnswer: task.modelAnswer,
      status: task.status,
      wordMin: task.wordMin,
    });
    setMessage(null);
  }

  async function refreshTasks() {
    const response = await fetch("/api/admin/writing");
    const body = (await response.json()) as { tasks?: AdminWritingTaskApi[] };

    if (body.tasks) {
      setTasks(
        body.tasks.map((task) => ({
          id: task.id,
          title: task.title,
          prompt: task.prompt,
          taskType: task.taskType,
          category: task.category ?? "",
          topic: task.topic ?? "",
          difficulty: task.difficulty,
          imageUrl: task.imageUrl ?? "",
          modelAnswer: task.modelAnswer ?? "",
          status: task.status,
          wordMin: task.wordMin ?? (task.taskType === "TASK_1" ? 150 : 250),
          submissionCount:
            task._count?.submissions ?? task.submissionCount ?? 0,
        })) as AdminWritingTask[],
      );
    }
  }

  function save() {
    startTransition(async () => {
      setMessage(null);
      const response = await fetch(
        editingId ? `/api/admin/writing/${editingId}` : "/api/admin/writing",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        },
      );
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setMessage(body?.error ?? "Unable to save writing task.");
        return;
      }

      await refreshTasks();
      setMessage(editingId ? "Writing task updated." : "Writing task created.");
    });
  }

  function setStatus(
    task: AdminWritingTask,
    status: "DRAFT" | "PUBLISHED" | "ARCHIVED",
  ) {
    startTransition(async () => {
      await fetch(`/api/admin/writing/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusOnly: true, status }),
      });
      await refreshTasks();
    });
  }

  function deleteTask(task: AdminWritingTask) {
    if (
      !window.confirm(
        `Delete ${task.title}? Related submissions will be removed.`,
      )
    )
      return;

    startTransition(async () => {
      await fetch(`/api/admin/writing/${task.id}`, { method: "DELETE" });
      await refreshTasks();
      if (editingId === task.id) startNew();
    });
  }

  function uploadImage(file: File | null) {
    if (!file) return;

    startTransition(async () => {
      try {
        const url = await uploadAdminFile(file, "image");
        setForm((current) => ({ ...current, imageUrl: url }));
        setMessage("Image uploaded.");
      } catch (error) {
        setMessage(
          error instanceof Error ? error.message : "Unable to upload image.",
        );
      }
    });
  }

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle>Writing task manager</CardTitle>
            <CardDescription>
              Create IELTS Writing Task 1 and Task 2 prompts, upload visuals,
              add model answers, and control publishing.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => startNew("TASK_1")}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Task 1
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => startNew("TASK_2")}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Task 2
            </Button>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-3 font-semibold">Task</th>
                <th className="px-3 py-3 font-semibold">Type</th>
                <th className="px-3 py-3 font-semibold">Topic</th>
                <th className="px-3 py-3 font-semibold">Difficulty</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-3 py-3 font-semibold">Submissions</th>
                <th className="px-3 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tasks.map((task) => (
                <tr key={task.id}>
                  <td className="px-3 py-3">
                    <p className="font-medium text-foreground">{task.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {task.category}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    {writingTaskTypeLabels[task.taskType]}
                  </td>
                  <td className="px-3 py-3">{task.topic || "General"}</td>
                  <td className="px-3 py-3">
                    {writingDifficultyLabels[task.difficulty]}
                  </td>
                  <td className="px-3 py-3">
                    <AdminStatusPill value={task.status} />
                  </td>
                  <td className="px-3 py-3">{task.submissionCount}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-nowrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => startEdit(task)}
                      >
                        <Edit3 className="h-4 w-4" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setStatus(
                            task,
                            task.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
                          )
                        }
                      >
                        {task.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => deleteTask(task)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!tasks.length ? (
            <div className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
              No writing tasks yet. Create Task 1 or Task 2 content below.
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            {editingId ? "Edit writing task" : "Create writing task"}
          </CardTitle>
          <CardDescription>
            Task 1 supports charts, tables, maps, and processes. Task 2 supports
            essay prompts.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Field label="Task type">
              <select
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                value={form.taskType}
                onChange={(event) => {
                  const taskType = event.target.value as "TASK_1" | "TASK_2";
                  setForm({
                    ...form,
                    taskType,
                    category:
                      taskType === "TASK_1" ? "Line graph" : "Opinion essay",
                    wordMin: taskType === "TASK_1" ? 150 : 250,
                  });
                }}
              >
                <option value="TASK_1">Writing Task 1</option>
                <option value="TASK_2">Writing Task 2</option>
              </select>
            </Field>
            <Field label="Category">
              <select
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                value={form.category}
                onChange={(event) =>
                  setForm({ ...form, category: event.target.value })
                }
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Difficulty">
              <select
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                value={form.difficulty}
                onChange={(event) =>
                  setForm({
                    ...form,
                    difficulty: event.target.value as WritingForm["difficulty"],
                  })
                }
              >
                {Object.entries(writingDifficultyLabels).map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ),
                )}
              </select>
            </Field>
            <Field label="Status">
              <select
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                value={form.status}
                onChange={(event) =>
                  setForm({
                    ...form,
                    status: event.target.value as WritingForm["status"],
                  })
                }
              >
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </Field>
          </div>

          <div className="grid gap-4 md:grid-cols-[1fr_220px]">
            <Field label="Title">
              <Input
                value={form.title}
                onChange={(event) =>
                  setForm({ ...form, title: event.target.value })
                }
              />
            </Field>
            <Field label="Minimum words">
              <Input
                type="number"
                value={form.wordMin}
                onChange={(event) =>
                  setForm({ ...form, wordMin: Number(event.target.value) })
                }
              />
            </Field>
          </div>

          <Field label="Topic">
            <Input
              value={form.topic}
              onChange={(event) =>
                setForm({ ...form, topic: event.target.value })
              }
              placeholder="Education, environment, technology..."
            />
          </Field>

          <Field label="Prompt">
            <textarea
              className="min-h-32 rounded-md border border-input bg-background px-3 py-2 text-sm leading-6"
              value={form.prompt}
              onChange={(event) =>
                setForm({ ...form, prompt: event.target.value })
              }
            />
          </Field>

          <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
            <Field label="Image/chart/map/process URL">
              <Input
                value={form.imageUrl}
                onChange={(event) =>
                  setForm({ ...form, imageUrl: event.target.value })
                }
                placeholder="/uploads/writing/chart.png"
              />
            </Field>
            <Field label="Upload visual">
              <label className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-md border border-border bg-background px-3 text-sm font-medium hover:bg-muted">
                <Upload className="h-4 w-4" aria-hidden="true" />
                Select image
                <input
                  className="sr-only"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(event) =>
                    uploadImage(event.target.files?.[0] ?? null)
                  }
                />
              </label>
            </Field>
          </div>

          {form.imageUrl ? (
            <div className="grid gap-2 rounded-md border border-border p-3">
              <p className="inline-flex items-center gap-2 text-sm font-medium">
                <FileImage
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                Visual preview
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={form.imageUrl}
                alt="Writing task visual preview"
                className="max-h-64 rounded-md object-contain"
              />
            </div>
          ) : null}

          <Field label="Model answer">
            <textarea
              className="min-h-40 rounded-md border border-input bg-background px-3 py-2 text-sm leading-6"
              value={form.modelAnswer}
              onChange={(event) =>
                setForm({ ...form, modelAnswer: event.target.value })
              }
            />
          </Field>

          {message ? (
            <div className="rounded-md border border-border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
              {message}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={isPending} onClick={save}>
              <Save className="h-4 w-4" aria-hidden="true" />
              {editingId ? "Save changes" : "Create task"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => startNew(form.taskType)}
            >
              Reset form
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1 text-sm font-medium text-foreground">
      <span>{label}</span>
      {children}
    </label>
  );
}
