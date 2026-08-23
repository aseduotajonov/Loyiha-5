"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";
import { Check, Edit3, Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { difficultyLabels, listeningQuestionTypeLabels } from "@/constants/listening";
import { isUnsupportedRichMediaQuestionType } from "@/lib/question-capabilities";
import { difficultyLevels, listeningQuestionTypes } from "@/lib/validations/listening";

type StatusValue = "DRAFT" | "PUBLISHED" | "ARCHIVED";
type DifficultyValue = (typeof difficultyLevels)[number];
type QuestionTypeValue = (typeof listeningQuestionTypes)[number];

export type AdminListeningTestRow = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  status: StatusValue;
  durationMinutes: number | null;
  attemptsCount: number;
  parts: ListeningPartDraft[];
};

type ListeningOptionDraft = {
  text: string;
  isCorrect: boolean;
  order: number;
};

type ListeningQuestionDraft = {
  prompt: string;
  questionType: QuestionTypeValue;
  difficulty: DifficultyValue;
  correctAnswer: string;
  explanation: string;
  order: number;
  options: ListeningOptionDraft[];
};

type ListeningPartDraft = {
  title: string;
  instructions: string;
  order: number;
  durationMinutes: number | null;
  audioTitle: string;
  audioUrl: string;
  durationSec: number | null;
  transcript: string;
  questions: ListeningQuestionDraft[];
};

type ListeningTestDraft = {
  id?: string;
  title: string;
  slug: string;
  description: string;
  status: StatusValue;
  durationMinutes: number;
  parts: ListeningPartDraft[];
};

type AdminListeningManagerProps = {
  tests: AdminListeningTestRow[];
};

const statusOptions: StatusValue[] = ["DRAFT", "PUBLISHED", "ARCHIVED"];

export function AdminListeningManager({ tests }: AdminListeningManagerProps) {
  const router = useRouter();
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<ListeningTestDraft>(() => createBlankDraft());
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const totalQuestions = useMemo(
    () => draft.parts.reduce((sum, part) => sum + part.questions.length, 0),
    [draft.parts],
  );

  function openCreate() {
    setDraft(createBlankDraft());
    setError(null);
    setEditorOpen(true);
  }

  function openEdit(test: AdminListeningTestRow) {
    setDraft({
      id: test.id,
      title: test.title,
      slug: test.slug,
      description: test.description ?? "",
      status: test.status,
      durationMinutes: test.durationMinutes ?? 30,
      parts: test.parts,
    });
    setError(null);
    setEditorOpen(true);
  }

  function setPart(partIndex: number, patch: Partial<ListeningPartDraft>) {
    setDraft((current) => ({
      ...current,
      parts: current.parts.map((part, index) =>
        index === partIndex ? { ...part, ...patch } : part,
      ),
    }));
  }

  function setQuestion(
    partIndex: number,
    questionIndex: number,
    patch: Partial<ListeningQuestionDraft>,
  ) {
    setDraft((current) => ({
      ...current,
      parts: current.parts.map((part, index) =>
        index === partIndex
          ? {
              ...part,
              questions: part.questions.map((question, qIndex) =>
                qIndex === questionIndex ? { ...question, ...patch } : question,
              ),
            }
          : part,
      ),
    }));
  }

  function addQuestion(partIndex: number) {
    setDraft((current) => ({
      ...current,
      parts: current.parts.map((part, index) =>
        index === partIndex
          ? {
              ...part,
              questions: [
                ...part.questions,
                createBlankQuestion(
                  part.questions.length + 1,
                  part.order === 1 ? "FORM_COMPLETION" : "SHORT_ANSWER",
                ),
              ],
            }
          : part,
      ),
    }));
  }

  function removeQuestion(partIndex: number, questionIndex: number) {
    setDraft((current) => ({
      ...current,
      parts: current.parts.map((part, index) =>
        index === partIndex
          ? {
              ...part,
              questions: part.questions
                .filter((_, qIndex) => qIndex !== questionIndex)
                .map((question, qIndex) => ({ ...question, order: qIndex + 1 })),
            }
          : part,
      ),
    }));
  }

  function addOption(partIndex: number, questionIndex: number) {
    const question = draft.parts[partIndex].questions[questionIndex];
    setQuestion(partIndex, questionIndex, {
      options: [
        ...question.options,
        {
          text: `Option ${question.options.length + 1}`,
          isCorrect: false,
          order: question.options.length + 1,
        },
      ],
    });
  }

  function setOption(
    partIndex: number,
    questionIndex: number,
    optionIndex: number,
    patch: Partial<ListeningOptionDraft>,
  ) {
    const question = draft.parts[partIndex].questions[questionIndex];
    setQuestion(partIndex, questionIndex, {
      options: question.options.map((option, index) =>
        index === optionIndex ? { ...option, ...patch } : option,
      ),
    });
  }

  function removeOption(partIndex: number, questionIndex: number, optionIndex: number) {
    const question = draft.parts[partIndex].questions[questionIndex];
    setQuestion(partIndex, questionIndex, {
      options: question.options
        .filter((_, index) => index !== optionIndex)
        .map((option, index) => ({ ...option, order: index + 1 })),
    });
  }

  async function uploadAudio(partIndex: number, file: File | null) {
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);

    setError(null);
    const response = await fetch("/api/admin/listening/upload", {
      method: "POST",
      body: formData,
    });
    const body = (await response.json().catch(() => null)) as {
      url?: string;
      error?: string;
    } | null;

    if (!response.ok || !body?.url) {
      setError(body?.error ?? "Audio upload failed.");
      return;
    }

    setPart(partIndex, { audioUrl: body.url, audioTitle: file.name });
    setNotice("Audio uploaded.");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      try {
        const response = await fetch(
          draft.id ? `/api/admin/listening/${draft.id}` : "/api/admin/listening",
          {
            method: draft.id ? "PATCH" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(draft),
          },
        );
        const body = (await response.json().catch(() => null)) as { error?: string } | null;

        if (!response.ok) {
          throw new Error(body?.error ?? "Unable to save listening test.");
        }

        setNotice(draft.id ? "Listening test updated." : "Listening test created.");
        setEditorOpen(false);
        router.refresh();
      } catch (saveError) {
        setError(saveError instanceof Error ? saveError.message : "Unable to save listening test.");
      }
    });
  }

  function patchStatus(testId: string, status: StatusValue) {
    startTransition(async () => {
      setError(null);
      const response = await fetch(`/api/admin/listening/${testId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusOnly: true, status }),
      });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(body?.error ?? "Unable to update the test status.");
        return;
      }
      setNotice(status === "PUBLISHED" ? "Test published." : "Test unpublished.");
      router.refresh();
    });
  }

  function deleteTest(testId: string) {
    if (!window.confirm("Delete this listening test? Existing attempts will also be removed."))
      return;

    startTransition(async () => {
      await fetch(`/api/admin/listening/${testId}`, { method: "DELETE" });
      setNotice("Listening test deleted.");
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-col gap-3 rounded-md border border-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-medium text-foreground">Listening test builder</p>
          <p className="text-sm text-muted-foreground">
            Create four-part tests with audio, questions, options, answers, explanations, and
            difficulty. Visual labelling types remain draft-only until a verified source can be
            attached.
          </p>
        </div>
        <Button type="button" onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create listening test
        </Button>
      </div>

      {notice ? (
        <div className="rounded-md border border-primary/30 bg-secondary p-3 text-sm text-secondary-foreground">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-md border border-border bg-white">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Test</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Parts</th>
              <th className="px-4 py-3 text-right font-medium">Questions</th>
              <th className="px-4 py-3 text-right font-medium">Attempts</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {tests.length ? (
              tests.map((test) => {
                const publishingBlocked = test.parts.some((part) =>
                  part.questions.some((question) =>
                    isUnsupportedRichMediaQuestionType(question.questionType),
                  ),
                );

                return (
                  <tr key={test.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{test.title}</p>
                      <p className="text-muted-foreground">{test.slug}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground">
                        {test.status}
                      </span>
                      {publishingBlocked ? (
                        <p className="mt-2 max-w-44 text-xs leading-5 text-amber-700">
                          Learner access blocked: a visual source is required.
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right text-muted-foreground">
                      {test.parts.length}
                    </td>
                    <td className="px-4 py-3 text-right text-muted-foreground">
                      {test.parts.reduce((sum, part) => sum + part.questions.length, 0)}
                    </td>
                    <td className="px-4 py-3 text-right text-muted-foreground">
                      {test.attemptsCount}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openEdit(test)}
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={test.status !== "PUBLISHED" && publishingBlocked}
                          onClick={() =>
                            patchStatus(
                              test.id,
                              test.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
                            )
                          }
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                          {test.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={() => deleteTest(test.id)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  No listening tests yet. Create one to publish it for students.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editorOpen ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-foreground/20 px-4 py-6 backdrop-blur-sm">
          <form
            className="mx-auto grid w-full max-w-5xl gap-5 rounded-md border border-border bg-white p-5 shadow-lg"
            onSubmit={handleSubmit}
          >
            <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 className="text-xl font-semibold text-foreground">
                  {draft.id ? "Edit listening test" : "Create listening test"}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {totalQuestions} questions configured. IELTS Listening normally has 40 questions.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setEditorOpen(false)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">Close</span>
              </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-2 text-sm font-medium text-foreground">
                Title
                <Input
                  value={draft.title}
                  onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                  required
                />
              </label>
              <label className="grid gap-2 text-sm font-medium text-foreground">
                Slug
                <Input
                  value={draft.slug}
                  onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
                  placeholder="Generated if blank"
                />
              </label>
              <label className="grid gap-2 text-sm font-medium text-foreground">
                Duration minutes
                <Input
                  type="number"
                  value={draft.durationMinutes}
                  onChange={(event) =>
                    setDraft({ ...draft, durationMinutes: Number(event.target.value) })
                  }
                  min={1}
                  max={90}
                />
              </label>
              <label className="grid gap-2 text-sm font-medium text-foreground">
                Status
                <select
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={draft.status}
                  onChange={(event) =>
                    setDraft({ ...draft, status: event.target.value as StatusValue })
                  }
                >
                  {statusOptions.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-2 text-sm font-medium text-foreground md:col-span-2">
                Description
                <textarea
                  className="min-h-20 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={draft.description}
                  onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                />
              </label>
            </div>

            <div className="grid gap-5">
              {draft.parts.map((part, partIndex) => (
                <div key={part.order} className="rounded-md border border-border p-4">
                  <div className="mb-4 flex flex-col gap-1">
                    <h3 className="text-lg font-semibold text-foreground">Part {part.order}</h3>
                    <p className="text-sm text-muted-foreground">
                      Audio, instruction, and questions.
                    </p>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="grid gap-2 text-sm font-medium text-foreground">
                      Part title
                      <Input
                        value={part.title}
                        onChange={(event) => setPart(partIndex, { title: event.target.value })}
                      />
                    </label>
                    <label className="grid gap-2 text-sm font-medium text-foreground">
                      Audio URL
                      <Input
                        value={part.audioUrl}
                        onChange={(event) => setPart(partIndex, { audioUrl: event.target.value })}
                      />
                    </label>
                    <label className="grid gap-2 text-sm font-medium text-foreground">
                      Upload audio
                      <span className="flex gap-2">
                        <Input
                          type="file"
                          accept="audio/*"
                          onChange={(event) =>
                            uploadAudio(partIndex, event.target.files?.[0] ?? null)
                          }
                        />
                        <span className="flex h-10 w-10 items-center justify-center rounded-md border border-border text-primary">
                          <Upload className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </span>
                    </label>
                    <label className="grid gap-2 text-sm font-medium text-foreground">
                      Audio title
                      <Input
                        value={part.audioTitle}
                        onChange={(event) => setPart(partIndex, { audioTitle: event.target.value })}
                      />
                    </label>
                    <label className="grid gap-2 text-sm font-medium text-foreground md:col-span-2">
                      Instructions
                      <textarea
                        className="min-h-16 rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={part.instructions}
                        onChange={(event) =>
                          setPart(partIndex, { instructions: event.target.value })
                        }
                      />
                    </label>
                  </div>

                  <div className="mt-4 grid gap-3">
                    {part.questions.map((question, questionIndex) => (
                      <div
                        key={`${part.order}-${question.order}`}
                        className="rounded-md border border-border p-3"
                      >
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <p className="font-medium text-foreground">Question {question.order}</p>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => removeQuestion(partIndex, questionIndex)}
                            disabled={part.questions.length === 1}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            Remove
                          </Button>
                        </div>
                        <div className="grid gap-3 md:grid-cols-2">
                          <label className="grid gap-2 text-sm font-medium text-foreground md:col-span-2">
                            Prompt
                            <textarea
                              className="min-h-16 rounded-md border border-input bg-background px-3 py-2 text-sm"
                              value={question.prompt}
                              onChange={(event) =>
                                setQuestion(partIndex, questionIndex, {
                                  prompt: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="grid gap-2 text-sm font-medium text-foreground">
                            Question type
                            <select
                              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                              value={question.questionType}
                              onChange={(event) =>
                                setQuestion(partIndex, questionIndex, {
                                  questionType: event.target.value as QuestionTypeValue,
                                })
                              }
                            >
                              {listeningQuestionTypes.map((type) => (
                                <option key={type} value={type}>
                                  {listeningQuestionTypeLabels[type]}
                                  {isUnsupportedRichMediaQuestionType(type)
                                    ? " — draft only (visual required)"
                                    : ""}
                                </option>
                              ))}
                            </select>
                            {isUnsupportedRichMediaQuestionType(question.questionType) ? (
                              <span className="text-xs font-normal leading-5 text-amber-700">
                                This type cannot be published until the editor supports a verified
                                visual source.
                              </span>
                            ) : null}
                          </label>
                          <label className="grid gap-2 text-sm font-medium text-foreground">
                            Difficulty
                            <select
                              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                              value={question.difficulty}
                              onChange={(event) =>
                                setQuestion(partIndex, questionIndex, {
                                  difficulty: event.target.value as DifficultyValue,
                                })
                              }
                            >
                              {difficultyLevels.map((level) => (
                                <option key={level} value={level}>
                                  {difficultyLabels[level]}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="grid gap-2 text-sm font-medium text-foreground">
                            Correct answer
                            <Input
                              value={question.correctAnswer}
                              onChange={(event) =>
                                setQuestion(partIndex, questionIndex, {
                                  correctAnswer: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="grid gap-2 text-sm font-medium text-foreground">
                            Explanation
                            <Input
                              value={question.explanation}
                              onChange={(event) =>
                                setQuestion(partIndex, questionIndex, {
                                  explanation: event.target.value,
                                })
                              }
                            />
                          </label>
                        </div>
                        <div className="mt-3 grid gap-2">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-foreground">Options</p>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => addOption(partIndex, questionIndex)}
                            >
                              <Plus className="h-4 w-4" aria-hidden="true" />
                              Add option
                            </Button>
                          </div>
                          {question.options.map((option, optionIndex) => (
                            <div
                              key={option.order}
                              className="grid gap-2 sm:grid-cols-[1fr_auto_auto]"
                            >
                              <Input
                                value={option.text}
                                onChange={(event) =>
                                  setOption(partIndex, questionIndex, optionIndex, {
                                    text: event.target.value,
                                  })
                                }
                              />
                              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                                <input
                                  type="checkbox"
                                  checked={option.isCorrect}
                                  onChange={(event) =>
                                    setOption(partIndex, questionIndex, optionIndex, {
                                      isCorrect: event.target.checked,
                                    })
                                  }
                                />
                                Correct
                              </label>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => removeOption(partIndex, questionIndex, optionIndex)}
                              >
                                Remove
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                    <Button type="button" variant="outline" onClick={() => addQuestion(partIndex)}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Add question to Part {part.order}
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Save listening test
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function createBlankDraft(): ListeningTestDraft {
  return {
    title: "Listening Practice Test",
    slug: "",
    description: "Four-part IELTS Listening practice test.",
    status: "DRAFT",
    durationMinutes: 30,
    parts: Array.from({ length: 4 }, (_, index) => createBlankPart(index + 1)),
  };
}

function createBlankPart(order: number): ListeningPartDraft {
  return {
    title: `Part ${order}`,
    instructions: "Listen to the audio and answer the questions.",
    order,
    durationMinutes: 7,
    audioTitle: `Part ${order} audio`,
    audioUrl: `/audio/listening-demo-part-${order}.wav`,
    durationSec: null,
    transcript: "",
    questions: [createBlankQuestion(1, order === 1 ? "FORM_COMPLETION" : "SHORT_ANSWER")],
  };
}

function createBlankQuestion(
  order: number,
  questionType: QuestionTypeValue,
): ListeningQuestionDraft {
  return {
    prompt: `Question ${order}`,
    questionType,
    difficulty: "MEDIUM",
    correctAnswer: "sample answer",
    explanation: "Review the relevant audio detail.",
    order,
    options:
      questionType === "MULTIPLE_CHOICE"
        ? [
            { text: "Option A", isCorrect: true, order: 1 },
            { text: "Option B", isCorrect: false, order: 2 },
          ]
        : [],
  };
}
