"use client";

import { useMemo, useState, useTransition } from "react";
import { BookOpenCheck, Edit3, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { difficultyLabels, readingQuestionTypeLabels } from "@/constants/reading";
import { isUnsupportedRichMediaQuestionType } from "@/lib/question-capabilities";
import { readingQuestionTypes } from "@/lib/validations/reading";

type AdminReadingTest = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  durationMinutes: number | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  tags: string[];
  sections: {
    id: string;
    title: string;
    instructions: string | null;
    order: number;
    durationMinutes: number | null;
    readingPassages: {
      id: string;
      title: string;
      content: string;
      order: number;
    }[];
    questions: {
      id: string;
      prompt: string;
      questionType: string;
      difficulty: string;
      correctAnswer: string | null;
      explanation: string | null;
      order: number;
      options: {
        id: string;
        text: string;
        isCorrect: boolean;
        order: number;
      }[];
    }[];
  }[];
  _count: { attempts: number };
};

type ReadingForm = {
  title: string;
  slug: string;
  description: string;
  tagsText: string;
  durationMinutes: number;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  passages: {
    title: string;
    content: string;
    instructions: string;
    order: number;
    durationMinutes: number | null;
    questions: {
      prompt: string;
      questionType: (typeof readingQuestionTypes)[number];
      difficulty: "EASY" | "MEDIUM" | "HARD";
      correctAnswer: string;
      explanation: string;
      order: number;
      options: {
        text: string;
        isCorrect: boolean;
        order: number;
      }[];
    }[];
  }[];
};

const emptyQuestion = (order: number): ReadingForm["passages"][number]["questions"][number] => ({
  prompt: "",
  questionType: "SHORT_ANSWER",
  difficulty: "MEDIUM",
  correctAnswer: "",
  explanation: "",
  order,
  options: [],
});

const defaultForm = (): ReadingForm => ({
  title: "Reading Practice Test",
  slug: "",
  description: "A 60-minute IELTS Reading practice test.",
  tagsText: "academic, practice",
  durationMinutes: 60,
  status: "DRAFT",
  passages: [1, 2, 3].map((order) => ({
    title: `Passage ${order}`,
    content: "",
    instructions: `Questions for Reading Passage ${order}. Answer all questions.`,
    order,
    durationMinutes: 20,
    questions: [emptyQuestion(order === 1 ? 1 : order === 2 ? 14 : 27)],
  })),
});

export function AdminReadingManager({ initialTests }: { initialTests: AdminReadingTest[] }) {
  const [tests, setTests] = useState(initialTests);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ReadingForm>(defaultForm);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const editingTest = useMemo(
    () => tests.find((test) => test.id === editingId) ?? null,
    [editingId, tests],
  );

  function startNew() {
    setEditingId(null);
    setForm(defaultForm());
    setMessage(null);
  }

  function startEdit(test: AdminReadingTest) {
    setEditingId(test.id);
    setForm({
      title: test.title,
      slug: test.slug,
      description: test.description ?? "",
      tagsText: test.tags.join(", "),
      durationMinutes: test.durationMinutes ?? 60,
      status: test.status,
      passages: test.sections
        .sort((a, b) => a.order - b.order)
        .map((section) => {
          const passage = section.readingPassages[0];

          return {
            title: passage?.title ?? section.title,
            content: passage?.content ?? "",
            instructions: section.instructions ?? "",
            order: section.order,
            durationMinutes: section.durationMinutes ?? 20,
            questions: section.questions.map((question) => ({
              prompt: question.prompt,
              questionType: question.questionType as (typeof readingQuestionTypes)[number],
              difficulty: question.difficulty as "EASY" | "MEDIUM" | "HARD",
              correctAnswer: question.correctAnswer ?? "",
              explanation: question.explanation ?? "",
              order: question.order,
              options: question.options.map((option) => ({
                text: option.text,
                isCorrect: option.isCorrect,
                order: option.order,
              })),
            })),
          };
        }),
    });
    setMessage(null);
  }

  function updatePassage(index: number, value: Partial<ReadingForm["passages"][number]>) {
    setForm((current) => ({
      ...current,
      passages: current.passages.map((passage, passageIndex) =>
        passageIndex === index ? { ...passage, ...value } : passage,
      ),
    }));
  }

  function updateQuestion(
    passageIndex: number,
    questionIndex: number,
    value: Partial<ReadingForm["passages"][number]["questions"][number]>,
  ) {
    setForm((current) => ({
      ...current,
      passages: current.passages.map((passage, currentPassageIndex) =>
        currentPassageIndex === passageIndex
          ? {
              ...passage,
              questions: passage.questions.map((question, currentQuestionIndex) =>
                currentQuestionIndex === questionIndex ? { ...question, ...value } : question,
              ),
            }
          : passage,
      ),
    }));
  }

  function addQuestion(passageIndex: number) {
    setForm((current) => {
      const maxOrder = Math.max(
        0,
        ...current.passages.flatMap((passage) =>
          passage.questions.map((question) => question.order),
        ),
      );

      return {
        ...current,
        passages: current.passages.map((passage, currentPassageIndex) =>
          currentPassageIndex === passageIndex
            ? { ...passage, questions: [...passage.questions, emptyQuestion(maxOrder + 1)] }
            : passage,
        ),
      };
    });
  }

  function removeQuestion(passageIndex: number, questionIndex: number) {
    setForm((current) => ({
      ...current,
      passages: current.passages.map((passage, currentPassageIndex) =>
        currentPassageIndex === passageIndex
          ? {
              ...passage,
              questions: passage.questions.filter(
                (_, currentQuestionIndex) => currentQuestionIndex !== questionIndex,
              ),
            }
          : passage,
      ),
    }));
  }

  function addOption(passageIndex: number, questionIndex: number) {
    const question = form.passages[passageIndex].questions[questionIndex];
    updateQuestion(passageIndex, questionIndex, {
      options: [
        ...question.options,
        { text: "", isCorrect: false, order: question.options.length + 1 },
      ],
    });
  }

  function updateOption(
    passageIndex: number,
    questionIndex: number,
    optionIndex: number,
    value: Partial<ReadingForm["passages"][number]["questions"][number]["options"][number]>,
  ) {
    const question = form.passages[passageIndex].questions[questionIndex];
    updateQuestion(passageIndex, questionIndex, {
      options: question.options.map((option, currentOptionIndex) =>
        currentOptionIndex === optionIndex ? { ...option, ...value } : option,
      ),
    });
  }

  function removeOption(passageIndex: number, questionIndex: number, optionIndex: number) {
    const question = form.passages[passageIndex].questions[questionIndex];
    updateQuestion(passageIndex, questionIndex, {
      options: question.options.filter(
        (_, currentOptionIndex) => currentOptionIndex !== optionIndex,
      ),
    });
  }

  function refreshTests() {
    return fetch("/api/admin/reading")
      .then((response) => response.json())
      .then((body: { tests?: AdminReadingTest[] }) => {
        if (body.tests) setTests(body.tests);
      });
  }

  function save() {
    startTransition(async () => {
      setMessage(null);
      const payload = {
        title: form.title,
        slug: form.slug,
        description: form.description,
        tags: form.tagsText
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        durationMinutes: Number(form.durationMinutes),
        status: form.status,
        passages: form.passages.map((passage) => ({
          ...passage,
          questions: passage.questions.map((question) => ({
            ...question,
            options: question.options.map((option, index) => ({ ...option, order: index + 1 })),
          })),
        })),
      };
      const response = await fetch(
        editingId ? `/api/admin/reading/${editingId}` : "/api/admin/reading",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const body = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setMessage(body?.error ?? "Unable to save reading test.");
        return;
      }

      await refreshTests();
      setMessage(editingId ? "Reading test updated." : "Reading test created.");
    });
  }

  function setStatus(test: AdminReadingTest, status: "DRAFT" | "PUBLISHED" | "ARCHIVED") {
    startTransition(async () => {
      setMessage(null);
      const response = await fetch(`/api/admin/reading/${test.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusOnly: true, status }),
      });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setMessage(body?.error ?? "Unable to update the test status.");
        return;
      }
      await refreshTests();
    });
  }

  function deleteTest(test: AdminReadingTest) {
    if (
      !window.confirm(`Delete ${test.title}? Attempts and results for this test will be removed.`)
    ) {
      return;
    }

    startTransition(async () => {
      await fetch(`/api/admin/reading/${test.id}`, { method: "DELETE" });
      await refreshTests();
      if (editingId === test.id) startNew();
    });
  }

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle>Reading test builder</CardTitle>
            <CardDescription>
              Create three-passage reading tests with question types, answers, explanations, tags,
              and publish controls. Diagram and structured flow-chart types remain draft-only until
              a verified source can be attached.
            </CardDescription>
          </div>
          <Button type="button" onClick={startNew} variant="outline">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New reading test
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-border bg-muted text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Test</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Structure</th>
                <th className="px-3 py-2 font-medium">Tags</th>
                <th className="px-3 py-2 font-medium">Attempts</th>
                <th className="px-3 py-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tests.map((test) => {
                const questions = test.sections.reduce(
                  (sum, section) => sum + section.questions.length,
                  0,
                );
                const publishingBlocked = test.sections.some((section) =>
                  section.questions.some((question) =>
                    isUnsupportedRichMediaQuestionType(question.questionType),
                  ),
                );

                return (
                  <tr key={test.id}>
                    <td className="px-3 py-3">
                      <p className="font-medium text-foreground">{test.title}</p>
                      <p className="text-xs text-muted-foreground">{test.slug}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p>{test.status}</p>
                      {publishingBlocked ? (
                        <p className="mt-1 max-w-44 text-xs leading-5 text-amber-700">
                          Learner access blocked: a visual or structured source is required.
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-3">
                      {test.sections.length} passages / {questions} questions
                    </td>
                    <td className="px-3 py-3">{test.tags.join(", ") || "None"}</td>
                    <td className="px-3 py-3">{test._count.attempts}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => startEdit(test)}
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
                            setStatus(test, test.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED")
                          }
                        >
                          {test.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={() => deleteTest(test)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!tests.length ? (
            <div className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
              No reading tests yet. Use the form below to create the first one.
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{editingTest ? `Edit ${editingTest.title}` : "Create reading test"}</CardTitle>
          <CardDescription>
            Keep question order continuous from 1 to 40 for the student exam navigator.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-4 lg:grid-cols-4">
            <Field label="Title">
              <Input
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
              />
            </Field>
            <Field label="Slug">
              <Input
                value={form.slug}
                onChange={(event) => setForm({ ...form, slug: event.target.value })}
              />
            </Field>
            <Field label="Duration minutes">
              <Input
                type="number"
                value={form.durationMinutes}
                onChange={(event) =>
                  setForm({ ...form, durationMinutes: Number(event.target.value) })
                }
              />
            </Field>
            <Field label="Status">
              <select
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                value={form.status}
                onChange={(event) =>
                  setForm({ ...form, status: event.target.value as ReadingForm["status"] })
                }
              >
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </Field>
          </div>
          <Field label="Description">
            <textarea
              className="min-h-20 rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
          </Field>
          <Field label="Tags">
            <Input
              value={form.tagsText}
              onChange={(event) => setForm({ ...form, tagsText: event.target.value })}
              placeholder="academic, practice, medium"
            />
          </Field>

          {form.passages.map((passage, passageIndex) => (
            <section key={passage.order} className="grid gap-4 rounded-md border border-border p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BookOpenCheck className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h3 className="font-semibold text-foreground">Reading Passage {passage.order}</h3>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => addQuestion(passageIndex)}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add question
                </Button>
              </div>
              <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
                <div className="grid gap-3">
                  <Field label="Passage title">
                    <Input
                      value={passage.title}
                      onChange={(event) =>
                        updatePassage(passageIndex, { title: event.target.value })
                      }
                    />
                  </Field>
                  <Field label="Instructions">
                    <textarea
                      className="min-h-28 rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={passage.instructions}
                      onChange={(event) =>
                        updatePassage(passageIndex, { instructions: event.target.value })
                      }
                    />
                  </Field>
                </div>
                <Field label="Passage content">
                  <textarea
                    className="min-h-56 rounded-md border border-input bg-background px-3 py-2 text-sm leading-6"
                    value={passage.content}
                    onChange={(event) =>
                      updatePassage(passageIndex, { content: event.target.value })
                    }
                  />
                </Field>
              </div>

              <div className="grid gap-3">
                {passage.questions.map((question, questionIndex) => (
                  <div
                    key={`${passage.order}-${questionIndex}`}
                    className="grid gap-3 rounded-md border border-border bg-muted/20 p-3"
                  >
                    <div className="grid gap-3 lg:grid-cols-[80px_1fr_190px_120px]">
                      <Field label="No.">
                        <Input
                          type="number"
                          value={question.order}
                          onChange={(event) =>
                            updateQuestion(passageIndex, questionIndex, {
                              order: Number(event.target.value),
                            })
                          }
                        />
                      </Field>
                      <Field label="Prompt">
                        <Input
                          value={question.prompt}
                          onChange={(event) =>
                            updateQuestion(passageIndex, questionIndex, {
                              prompt: event.target.value,
                            })
                          }
                        />
                      </Field>
                      <Field label="Question type">
                        <select
                          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                          value={question.questionType}
                          onChange={(event) =>
                            updateQuestion(passageIndex, questionIndex, {
                              questionType: event.target
                                .value as (typeof readingQuestionTypes)[number],
                            })
                          }
                        >
                          {readingQuestionTypes.map((type) => (
                            <option key={type} value={type}>
                              {readingQuestionTypeLabels[type]}
                              {isUnsupportedRichMediaQuestionType(type)
                                ? " — draft only (source required)"
                                : ""}
                            </option>
                          ))}
                        </select>
                        {isUnsupportedRichMediaQuestionType(question.questionType) ? (
                          <span className="text-xs font-normal leading-5 text-amber-700">
                            This type cannot be published until the editor supports a verified
                            visual or structured source.
                          </span>
                        ) : null}
                      </Field>
                      <Field label="Difficulty">
                        <select
                          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                          value={question.difficulty}
                          onChange={(event) =>
                            updateQuestion(passageIndex, questionIndex, {
                              difficulty: event.target.value as "EASY" | "MEDIUM" | "HARD",
                            })
                          }
                        >
                          {Object.entries(difficultyLabels).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>
                    <div className="grid gap-3 lg:grid-cols-2">
                      <Field label="Correct answer">
                        <Input
                          value={question.correctAnswer}
                          onChange={(event) =>
                            updateQuestion(passageIndex, questionIndex, {
                              correctAnswer: event.target.value,
                            })
                          }
                        />
                      </Field>
                      <Field label="Explanation">
                        <Input
                          value={question.explanation}
                          onChange={(event) =>
                            updateQuestion(passageIndex, questionIndex, {
                              explanation: event.target.value,
                            })
                          }
                        />
                      </Field>
                    </div>
                    <div className="grid gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-foreground">Options</p>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => addOption(passageIndex, questionIndex)}
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            Option
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => removeQuestion(passageIndex, questionIndex)}
                          >
                            Remove question
                          </Button>
                        </div>
                      </div>
                      {question.options.map((option, optionIndex) => (
                        <div
                          key={optionIndex}
                          className="grid gap-2 md:grid-cols-[1fr_auto_auto] md:items-center"
                        >
                          <Input
                            value={option.text}
                            placeholder={`Option ${optionIndex + 1}`}
                            onChange={(event) =>
                              updateOption(passageIndex, questionIndex, optionIndex, {
                                text: event.target.value,
                              })
                            }
                          />
                          <label className="flex items-center gap-2 text-sm text-muted-foreground">
                            <input
                              type="checkbox"
                              checked={option.isCorrect}
                              onChange={(event) =>
                                updateOption(passageIndex, questionIndex, optionIndex, {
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
                            onClick={() => removeOption(passageIndex, questionIndex, optionIndex)}
                          >
                            Remove
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}

          {message ? (
            <div className="rounded-md border border-border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
              {message}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={isPending} onClick={save}>
              <Save className="h-4 w-4" aria-hidden="true" />
              {editingId ? "Save changes" : "Create test"}
            </Button>
            <Button type="button" variant="outline" onClick={startNew}>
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
