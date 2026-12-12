"use client";

import { useMemo, useState, useTransition } from "react";
import { Edit3, MessageSquareText, Plus, Save, Trash2 } from "lucide-react";
import { AdminStatusPill } from "@/components/admin/admin-status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  getDefaultSpeakingTiming,
  speakingDifficultyLabels,
  speakingPartDescriptions,
  speakingPartLabels,
} from "@/constants/speaking";

type AdminSpeakingQuestion = {
  id: string;
  title: string;
  prompt: string;
  cuePoints: string[];
  topic: string;
  part: number;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  sampleAnswer: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  preparationSeconds: number;
  answerSeconds: number;
  submissionCount: number;
};

type AdminSpeakingQuestionApi = Omit<AdminSpeakingQuestion, "submissionCount"> & {
  title?: string | null;
  cuePoints?: string[];
  topic?: string | null;
  sampleAnswer?: string | null;
  preparationSeconds?: number | null;
  answerSeconds?: number | null;
  _count?: { submissions: number };
};

type SpeakingForm = Omit<AdminSpeakingQuestion, "id" | "submissionCount" | "cuePoints"> & {
  cuePointsText: string;
};

function defaultForm(part = 1): SpeakingForm {
  const timing = getDefaultSpeakingTiming(part);
  return {
    title: part === 2 ? "Speaking Part 2 Cue Card" : `Speaking Part ${part} Question`,
    prompt: "",
    cuePointsText: "",
    topic: "",
    part,
    difficulty: "MEDIUM",
    sampleAnswer: "",
    status: "DRAFT",
    preparationSeconds: timing.preparationSeconds,
    answerSeconds: timing.answerSeconds,
  };
}

export function AdminSpeakingManager({
  initialQuestions,
}: {
  initialQuestions: AdminSpeakingQuestion[];
}) {
  const [questions, setQuestions] = useState(initialQuestions);
  const [partFilter, setPartFilter] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SpeakingForm>(() => defaultForm(1));
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const filteredQuestions = useMemo(
    () => questions.filter((question) => partFilter === null || question.part === partFilter),
    [partFilter, questions],
  );

  function startNew(part: number) {
    setEditingId(null);
    setForm(defaultForm(part));
    setMessage(null);
    document.getElementById("speaking-question-form")?.scrollIntoView({ behavior: "smooth" });
  }

  function startEdit(question: AdminSpeakingQuestion) {
    setEditingId(question.id);
    setForm({
      title: question.title,
      prompt: question.prompt,
      cuePointsText: question.cuePoints.join("\n"),
      topic: question.topic,
      part: question.part,
      difficulty: question.difficulty,
      sampleAnswer: question.sampleAnswer,
      status: question.status,
      preparationSeconds: question.preparationSeconds,
      answerSeconds: question.answerSeconds,
    });
    setMessage(null);
    document.getElementById("speaking-question-form")?.scrollIntoView({ behavior: "smooth" });
  }

  function changePart(part: number) {
    const timing = getDefaultSpeakingTiming(part);
    setForm((current) => ({
      ...current,
      part,
      title: current.title.match(/^Speaking Part \d/)
        ? part === 2
          ? "Speaking Part 2 Cue Card"
          : `Speaking Part ${part} Question`
        : current.title,
      cuePointsText: part === 2 ? current.cuePointsText : "",
      preparationSeconds: timing.preparationSeconds,
      answerSeconds: timing.answerSeconds,
    }));
  }

  async function refreshQuestions() {
    const response = await fetch("/api/admin/speaking");
    const body = (await response.json()) as { questions?: AdminSpeakingQuestionApi[] };

    if (!body.questions) return;
    setQuestions(
      body.questions.map((question) => ({
        id: question.id,
        title: question.title ?? `Speaking Part ${question.part}`,
        prompt: question.prompt,
        cuePoints: question.cuePoints ?? [],
        topic: question.topic ?? "",
        part: question.part,
        difficulty: question.difficulty,
        sampleAnswer: question.sampleAnswer ?? "",
        status: question.status,
        preparationSeconds: question.preparationSeconds ?? 0,
        answerSeconds: question.answerSeconds ?? 60,
        submissionCount: question._count?.submissions ?? 0,
      })),
    );
  }

  function saveQuestion() {
    startTransition(async () => {
      setMessage(null);
      const response = await fetch(
        editingId ? `/api/admin/speaking/${editingId}` : "/api/admin/speaking",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...form,
            cuePoints: form.cuePointsText
              .split("\n")
              .map((item) => item.trim())
              .filter(Boolean),
          }),
        },
      );
      const body = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setMessage(body?.error ?? "Unable to save speaking question.");
        return;
      }

      await refreshQuestions();
      setMessage(editingId ? "Speaking question updated." : "Speaking question created.");
    });
  }

  function setStatus(question: AdminSpeakingQuestion, status: "DRAFT" | "PUBLISHED" | "ARCHIVED") {
    startTransition(async () => {
      const response = await fetch(`/api/admin/speaking/${question.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusOnly: true, status }),
      });

      if (!response.ok) {
        setMessage("Unable to update publishing status.");
        return;
      }

      await refreshQuestions();
      setMessage(status === "PUBLISHED" ? "Question published." : "Question unpublished.");
    });
  }

  function deleteQuestion(question: AdminSpeakingQuestion) {
    if (!window.confirm(`Delete ${question.title}? Related submissions will also be deleted.`)) {
      return;
    }

    startTransition(async () => {
      const response = await fetch(`/api/admin/speaking/${question.id}`, { method: "DELETE" });

      if (!response.ok) {
        setMessage("Unable to delete speaking question.");
        return;
      }

      await refreshQuestions();
      if (editingId === question.id) startNew(question.part);
      setMessage("Speaking question deleted.");
    });
  }

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle>Speaking question library</CardTitle>
            <CardDescription>
              Manage personal questions, cue cards, deeper discussion prompts, and sample answers.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3].map((part) => (
              <Button key={part} type="button" variant="outline" onClick={() => startNew(part)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                {part === 2 ? "Cue card" : `Part ${part}`}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap gap-2" aria-label="Filter speaking questions by part">
            <Button
              type="button"
              size="sm"
              variant={partFilter === null ? "default" : "outline"}
              onClick={() => setPartFilter(null)}
            >
              All parts
            </Button>
            {[1, 2, 3].map((part) => (
              <Button
                key={part}
                type="button"
                size="sm"
                variant={partFilter === part ? "default" : "outline"}
                onClick={() => setPartFilter(part)}
              >
                {speakingPartLabels[part]}
              </Button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-sm">
              <thead className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-3 font-semibold">Question</th>
                  <th className="px-3 py-3 font-semibold">Part</th>
                  <th className="px-3 py-3 font-semibold">Topic</th>
                  <th className="px-3 py-3 font-semibold">Difficulty</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Answers</th>
                  <th className="px-3 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredQuestions.map((question) => (
                  <tr key={question.id}>
                    <td className="max-w-sm px-3 py-3">
                      <p className="font-medium text-foreground">{question.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {question.prompt}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">{speakingPartLabels[question.part]}</td>
                    <td className="px-3 py-3">{question.topic || "General"}</td>
                    <td className="px-3 py-3">{speakingDifficultyLabels[question.difficulty]}</td>
                    <td className="px-3 py-3">
                      <AdminStatusPill value={question.status} />
                    </td>
                    <td className="px-3 py-3">{question.submissionCount}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-nowrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => startEdit(question)}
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
                              question,
                              question.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
                            )
                          }
                        >
                          {question.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={() => deleteQuestion(question)}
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
          </div>

          {!filteredQuestions.length ? (
            <div className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
              No questions match this part. Add one using the controls above.
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card id="speaking-question-form">
        <CardHeader>
          <CardTitle>{editingId ? "Edit speaking question" : "Create speaking question"}</CardTitle>
          <CardDescription>{speakingPartDescriptions[form.part]}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-4 lg:grid-cols-[1fr_1fr_1fr_1fr]">
            <Field label="Speaking part">
              <div className="grid grid-cols-3 gap-1 rounded-md border border-input p-1">
                {[1, 2, 3].map((part) => (
                  <Button
                    key={part}
                    type="button"
                    size="sm"
                    variant={form.part === part ? "default" : "ghost"}
                    onClick={() => changePart(part)}
                  >
                    {part}
                  </Button>
                ))}
              </div>
            </Field>
            <Field label="Topic">
              <Input
                value={form.topic}
                onChange={(event) => setForm({ ...form, topic: event.target.value })}
                placeholder="Home, education, technology..."
              />
            </Field>
            <Field label="Difficulty">
              <select
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                value={form.difficulty}
                onChange={(event) =>
                  setForm({
                    ...form,
                    difficulty: event.target.value as SpeakingForm["difficulty"],
                  })
                }
              >
                {Object.entries(speakingDifficultyLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                value={form.status}
                onChange={(event) =>
                  setForm({ ...form, status: event.target.value as SpeakingForm["status"] })
                }
              >
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </Field>
          </div>

          <Field label="Title">
            <Input
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
            />
          </Field>

          <Field label={form.part === 2 ? "Cue card topic" : "Examiner question"}>
            <textarea
              className="min-h-28 rounded-md border border-input bg-background px-3 py-2 text-sm leading-6"
              value={form.prompt}
              onChange={(event) => setForm({ ...form, prompt: event.target.value })}
              placeholder="Enter the question exactly as the student should see it."
            />
          </Field>

          {form.part === 2 ? (
            <Field label="Cue card points - one per line">
              <textarea
                className="min-h-32 rounded-md border border-input bg-background px-3 py-2 text-sm leading-6"
                value={form.cuePointsText}
                onChange={(event) => setForm({ ...form, cuePointsText: event.target.value })}
                placeholder={
                  "what it was\nwhen you learned it\nhow you learned it\nand explain why it was useful"
                }
              />
            </Field>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Preparation time (seconds)">
              <Input
                type="number"
                min={0}
                max={180}
                value={form.preparationSeconds}
                onChange={(event) =>
                  setForm({ ...form, preparationSeconds: Number(event.target.value) })
                }
              />
            </Field>
            <Field label="Speaking time (seconds)">
              <Input
                type="number"
                min={15}
                max={300}
                value={form.answerSeconds}
                onChange={(event) =>
                  setForm({ ...form, answerSeconds: Number(event.target.value) })
                }
              />
            </Field>
          </div>

          <Field label="Sample answer">
            <textarea
              className="min-h-40 rounded-md border border-input bg-background px-3 py-2 text-sm leading-6"
              value={form.sampleAnswer}
              onChange={(event) => setForm({ ...form, sampleAnswer: event.target.value })}
              placeholder="Add an original sample answer for student review and fallback feedback."
            />
          </Field>

          {message ? (
            <div
              className="rounded-md border border-border bg-muted/50 px-3 py-2 text-sm text-muted-foreground"
              role="status"
              aria-live="polite"
            >
              {message}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={isPending} onClick={saveQuestion}>
              <Save className="h-4 w-4" aria-hidden="true" />
              {editingId ? "Save changes" : "Create question"}
            </Button>
            <Button type="button" variant="outline" onClick={() => startNew(form.part)}>
              <MessageSquareText className="h-4 w-4" aria-hidden="true" />
              Reset form
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1 text-sm font-medium text-foreground">
      <span>{label}</span>
      {children}
    </label>
  );
}
