"use client";
import { duplicateGroup, renumberDocument } from "@/lib/ielts/editing";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  blankGroup,
  newId,
  questionKinds,
  sectionSchema,
  type AuthorDocument,
  type AuthorQuestion,
  type AuthorSection,
  type Group,
  type Source,
} from "@/lib/ielts/model";
import { detectRestriction } from "@/lib/ielts/answers";
import { validateDocument } from "@/lib/ielts/validation";
import { parseIeltsBlocks } from "@/lib/ielts/parser";
import { useAuthoringHistory } from "@/hooks/use-authoring-history";
import { LayoutEditor } from "./layout-editor";
import { SourceViewer } from "./source-viewer";
import { OptionsEditor } from "./options-editor";
import { StudentPreview } from "./student-preview";

const field =
  "w-full rounded-md border border-input bg-white px-3 py-2 text-sm";
export function AuthoringEditor({
  initial,
  aiAvailable = false,
  testId: initialTestId,
  updatedAt: initialUpdatedAt,
  storageKey,
  onSaved,
}: {
  initial: AuthorDocument;
  aiAvailable?: boolean;
  testId?: string;
  updatedAt?: string;
  storageKey: string;
  onSaved?: () => void;
}) {
  const history = useAuthoringHistory(initial, storageKey);
  const { doc, change } = history;
  const [testId, setTestId] = useState(initialTestId);
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState(false);
  const [source, setSource] = useState<Source>();
  const [selectedGroup, setSelectedGroup] = useState<string>();
  const [blockPage, setBlockPage] = useState(0);
  const [showWarnings, setShowWarnings] = useState(false);
  const [onlyReview, setOnlyReview] = useState(false);
  const [suggestions, setSuggestions] = useState<
    Record<
      string,
      {
        kind: Group["kind"];
        instructions: string;
        options: Group["options"];
        rationale: string;
      }
    >
  >({});
  const [aiBusy, setAiBusy] = useState<string>();
  const warnings = validateDocument(doc);
  const allGroups = doc.sections.flatMap((section) => section.groups);
  const allQuestions = doc.sections.flatMap((section) => section.questions);
  function selectPdfBlock(block: AuthorDocument["blocks"][number]) {
    setSource(block.source);
    const index = doc.blocks.findIndex((item) => item.id === block.id);
    if (index >= 0) setBlockPage(Math.floor(index / 40));
    const question = allQuestions.find(
      (item) =>
        item.blockIds?.includes(block.id) ||
        (item.source?.fileId === block.source.fileId &&
          item.source.page === block.source.page &&
          item.source.box.y === block.source.box.y),
    );
    const group = allGroups.find(
      (item) =>
        item.blockIds?.includes(block.id) ||
        (item.source?.fileId === block.source.fileId &&
          item.source.page === block.source.page &&
          item.source.box.y === block.source.box.y),
    );
    const target = question
      ? `question-${question.id}`
      : group
        ? `group-${group.id}`
        : `block-${block.id}`;
    setTimeout(
      () =>
        document
          .getElementById(target)
          ?.scrollIntoView({ behavior: "smooth", block: "center" }),
      0,
    );
  }
  function sectionPatch(id: string, value: Partial<AuthorSection>) {
    change({
      ...doc,
      sections: doc.sections.map((s) => (s.id === id ? { ...s, ...value } : s)),
    });
  }
  function groupPatch(
    section: AuthorSection,
    group: Group,
    value: Partial<Group>,
  ) {
    sectionPatch(section.id, {
      groups: section.groups.map((g) =>
        g.id === group.id ? { ...g, ...value } : g,
      ),
    });
  }
  function questionPatch(
    section: AuthorSection,
    question: AuthorQuestion,
    value: Partial<AuthorQuestion>,
  ) {
    sectionPatch(section.id, {
      questions: section.questions.map((q) =>
        q.id === question.id ? { ...q, ...value } : q,
      ),
    });
  }
  function reorder<T>(items: T[], from: number, to: number) {
    const next = [...items];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
  }
  async function suggestGroup(group: Group) {
    if (!doc.importJobId) return;
    setAiBusy(group.id);
    setMessage("");
    try {
      const response = await fetch(
        `/api/admin/import-ielts/${doc.importJobId}/suggest`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ groupId: group.id }),
        },
      );
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "AI suggestion failed.");
      setSuggestions((current) => ({
        ...current,
        [group.id]: body.suggestion,
      }));
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "AI suggestion failed.",
      );
    } finally {
      setAiBusy(undefined);
    }
  }
  async function save(status: "DRAFT" | "READY" | "PUBLISHED") {
    if (status !== "DRAFT" && warnings.some((w) => w.critical)) {
      setShowWarnings(true);
      setMessage(
        "Resolve the critical issues before marking ready or publishing.",
      );
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/tests/authoring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ document: doc, testId, updatedAt, status }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setTestId(body.testId);
      setUpdatedAt(body.updatedAt);
      change(body.document);
      history.markSaved();
      setMessage(
        body.revision
          ? "Saved a new revision. Existing attempts and results remain on the original test."
          : body.status === "PUBLISHED"
            ? "Published."
            : body.ready
              ? "Marked as ready. The test remains a draft until you publish."
              : "Saved as draft.",
      );
      onSaved?.();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to save. Your input is retained.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function audio(file: File | undefined, sectionId?: string) {
    if (!file) return;
    const form = new FormData();
    form.set("file", file);
    setBusy(true);
    try {
      const response = await fetch("/api/admin/listening/upload", {
        method: "POST",
        body: form,
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      change({
        ...doc,
        sections: doc.sections.map((s) =>
          !sectionId || s.id === sectionId ? { ...s, audioUrl: body.url } : s,
        ),
      });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }
  async function capture(file: File) {
    if (!selectedGroup) {
      setMessage("Select a diagram group first.");
      return;
    }
    const form = new FormData();
    form.set("file", file);
    const response = await fetch("/api/admin/writing/upload", {
      method: "POST",
      body: form,
    });
    const body = await response.json();
    if (!response.ok) {
      setMessage(body.error);
      return;
    }
    change({
      ...doc,
      sections: doc.sections.map((s) => ({
        ...s,
        groups: s.groups.map((g) =>
          g.id === selectedGroup
            ? {
                ...g,
                layout: { ...g.layout, type: "diagram", image: body.url },
                reviewed: false,
              }
            : g,
        ),
      })),
    });
  }
  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-20 flex flex-wrap items-center gap-2 rounded-xl border bg-white/95 p-3 shadow-sm">
        <Button variant="outline" size="sm" onClick={history.undo}>
          Undo
        </Button>
        <Button variant="outline" size="sm" onClick={history.redo}>
          Redo
        </Button>
        <Button variant="outline" size="sm" onClick={history.restore}>
          Restore browser recovery
        </Button>
        <span className="text-xs text-slate-500">
          {history.saved ? "Recovery saved on this browser" : "Unsaved changes"}
        </span>
        <Button variant="outline" onClick={() => setPreview(!preview)}>
          {preview ? "Return to Review" : "Preview as Student"}
        </Button>
        <Button disabled={busy} onClick={() => void save("DRAFT")}>
          Save as Draft
        </Button>
        <Button
          disabled={busy}
          variant="outline"
          onClick={() => void save("READY")}
        >
          Mark as Ready
        </Button>
        <Button
          disabled={busy || (!testId && !!doc.importJobId)}
          onClick={() => void save("PUBLISHED")}
        >
          Publish
        </Button>
      </div>
      {message && (
        <p role="status" className="rounded border bg-slate-50 p-3 text-sm">
          {message}
        </p>
      )}
      {doc.importJobId && (
        <div className="grid grid-cols-2 gap-2 rounded-xl border bg-white p-3 text-sm sm:grid-cols-4 xl:grid-cols-8">
          {[
            [
              doc.module === "listening" ? "Sections" : "Passages",
              doc.sections.length,
            ],
            ["Groups", allGroups.length],
            ["Questions", allQuestions.length],
            [
              "Missing",
              warnings.filter((item) => item.code === "missing_number").length,
            ],
            [
              "Duplicates",
              warnings.filter((item) => item.code === "duplicate_number")
                .length,
            ],
            [
              "Tables",
              allGroups.filter((item) => item.layout.type === "table").length,
            ],
            [
              "Maps/plans",
              allGroups.filter(
                (item) =>
                  item.kind === "map_labelling" ||
                  item.kind === "plan_labelling",
              ).length,
            ],
            [
              "Diagrams",
              allGroups.filter((item) => item.kind === "diagram_labelling")
                .length,
            ],
            [
              "Unknown blocks",
              doc.blocks.filter((item) => item.kind === "unknown").length,
            ],
            [
              "Low confidence",
              allGroups.filter((item) => item.confidence === "low").length,
            ],
          ].map(([label, value]) => (
            <div key={label} className="rounded bg-slate-50 p-2">
              <strong className="block text-lg">{value}</strong>
              {label}
            </div>
          ))}
        </div>
      )}
      <button
        type="button"
        className="text-sm font-semibold text-amber-800 underline"
        onClick={() => setShowWarnings(!showWarnings)}
      >
        {warnings.length} review issues
      </button>
      {showWarnings && (
        <ul className="max-h-64 overflow-auto rounded border border-amber-200 bg-amber-50 p-4 text-sm">
          {warnings.map((w, i) => (
            <li className="py-1" key={i}>
              {w.question ? `Q${w.question}: ` : ""}
              {w.message}
            </li>
          ))}
        </ul>
      )}
      {preview ? (
        <StudentPreview document={doc} />
      ) : (
        <div
          className={`grid items-start gap-5 ${doc.importJobId ? "xl:grid-cols-[minmax(300px,0.85fr)_minmax(0,1.15fr)]" : ""}`}
        >
          {doc.blocks.some((b) => b.source.method === "ocr") && (
            <p className="text-xs text-amber-800 xl:col-span-2">
              OCR pages:{" "}
              {[
                ...new Set(
                  doc.blocks
                    .filter((b) => b.source.method === "ocr")
                    .map(
                      (b) =>
                        `${b.source.fileId.endsWith(":key") ? "Answer key " : ""}${b.source.page}`,
                    ),
                ),
              ].join(", ")}
              . Verify recognized text against the source.
            </p>
          )}
          {doc.importJobId && (
            <div className="min-w-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSource(undefined)}
              >
                Clear source selection
              </Button>
              <SourceViewer
                jobId={doc.importJobId}
                source={source}
                blocks={doc.blocks}
                onSelectBlock={selectPdfBlock}
                onCapture={(file) => void capture(file)}
              />
            </div>
          )}
          <div className="min-w-0 space-y-4">
            <div className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2">
              <label>
                Title
                <input
                  className={field}
                  value={doc.title}
                  onChange={(e) => change({ ...doc, title: e.target.value })}
                />
              </label>
              <label>
                Module
                <select
                  className={field}
                  value={doc.module}
                  onChange={(e) =>
                    change({
                      ...doc,
                      module: e.target.value as AuthorDocument["module"],
                    })
                  }
                >
                  <option value="academic">Academic Reading</option>
                  <option value="general">General Training Reading</option>
                  <option value="listening">Listening</option>
                </select>
              </label>
              <label>
                Source
                <input
                  className={field}
                  value={doc.source}
                  onChange={(e) => change({ ...doc, source: e.target.value })}
                />
              </label>
              <label>
                Collection
                <input
                  className={field}
                  value={doc.collection}
                  onChange={(e) =>
                    change({ ...doc, collection: e.target.value })
                  }
                />
              </label>
              <label>
                Duration (minutes)
                <input
                  className={field}
                  type="number"
                  min="1"
                  value={doc.durationMinutes}
                  onChange={(e) =>
                    change({ ...doc, durationMinutes: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Expected questions
                <input
                  className={field}
                  type="number"
                  min="1"
                  value={doc.expectedQuestions}
                  onChange={(e) =>
                    change({
                      ...doc,
                      expectedQuestions: Number(e.target.value),
                    })
                  }
                />
              </label>
              {doc.module === "listening" && (
                <label className="sm:col-span-2">
                  One MP3 for the complete test
                  <input
                    type="file"
                    accept="audio/mpeg,.mp3"
                    onChange={(e) => void audio(e.target.files?.[0])}
                  />
                </label>
              )}
            </div>
            <details className="rounded border bg-white p-3">
              <summary>Advanced metadata</summary>
              <label className="block">
                General instructions
                <textarea
                  className={field}
                  value={doc.instructions ?? ""}
                  onChange={(e) =>
                    change({ ...doc, instructions: e.target.value })
                  }
                />
              </label>
              <label className="block">
                Slug
                <input
                  className={field}
                  value={doc.slug ?? ""}
                  onChange={(e) => change({ ...doc, slug: e.target.value })}
                />
              </label>
            </details>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={onlyReview}
                onChange={(e) => setOnlyReview(e.target.checked)}
              />{" "}
              Show only groups needing review
            </label>
            {doc.sections.map((s, si) => (
              <details
                open
                key={s.id}
                className="rounded-xl border bg-white p-4"
                draggable
                onDragStart={(e) =>
                  e.dataTransfer.setData("section", String(si))
                }
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const from = e.dataTransfer.getData("section");
                  if (from !== "") {
                    e.preventDefault();
                    sectionPatch(s.id, {});
                    change({
                      ...doc,
                      sections: reorder(doc.sections, Number(from), si),
                    });
                  }
                }}
              >
                <summary className="cursor-pointer font-semibold">
                  {si + 1}. {s.title} · {s.questions.length} questions
                </summary>
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!si}
                      onClick={() =>
                        change({
                          ...doc,
                          sections: reorder(doc.sections, si, si - 1),
                        })
                      }
                    >
                      Move section up
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (confirm("Remove this section and its questions?"))
                          change({
                            ...doc,
                            sections: doc.sections.filter(
                              (section) => section.id !== s.id,
                            ),
                          });
                      }}
                    >
                      Remove section
                    </Button>
                  </div>
                  <label className="block">
                    Section title
                    <input
                      className={field}
                      value={s.title}
                      onChange={(e) =>
                        sectionPatch(s.id, { title: e.target.value })
                      }
                    />
                  </label>
                  <label className="block">
                    Instructions
                    <textarea
                      className={field}
                      value={s.instructions}
                      onChange={(e) =>
                        sectionPatch(s.id, { instructions: e.target.value })
                      }
                    />
                  </label>
                  {doc.module !== "listening" && (
                    <label className="block">
                      Passage text
                      <textarea
                        className={`${field} min-h-52`}
                        value={s.content}
                        onFocus={() => setSource(s.source)}
                        onChange={(e) =>
                          sectionPatch(s.id, { content: e.target.value })
                        }
                      />
                    </label>
                  )}
                  {doc.module === "listening" && (
                    <details>
                      <summary>Section audio and timestamps</summary>
                      <label className="block">
                        Transcript (admin only)
                        <textarea
                          className={field}
                          value={s.transcript ?? ""}
                          onChange={(e) =>
                            sectionPatch(s.id, { transcript: e.target.value })
                          }
                        />
                      </label>
                      <input
                        type="file"
                        accept="audio/*"
                        onChange={(e) => void audio(e.target.files?.[0], s.id)}
                      />
                      <label className="block">
                        Audio URL
                        <input
                          className={field}
                          value={s.audioUrl}
                          onChange={(e) =>
                            sectionPatch(s.id, { audioUrl: e.target.value })
                          }
                        />
                      </label>
                      {s.audioUrl && (
                        <audio
                          className="w-full"
                          controls
                          src={s.audioUrl}
                          onLoadedMetadata={(e) => {
                            if (
                              Number.isFinite(e.currentTarget.duration) &&
                              s.audioDuration !== e.currentTarget.duration
                            )
                              sectionPatch(s.id, {
                                audioDuration: e.currentTarget.duration,
                              });
                          }}
                        />
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <label>
                          Start seconds
                          <input
                            className={field}
                            type="number"
                            value={s.audioStart}
                            onChange={(e) =>
                              sectionPatch(s.id, {
                                audioStart: Number(e.target.value),
                              })
                            }
                          />
                        </label>
                        <label>
                          End seconds
                          <input
                            className={field}
                            type="number"
                            value={s.audioEnd ?? ""}
                            onChange={(e) =>
                              sectionPatch(s.id, {
                                audioEnd: e.target.value
                                  ? Number(e.target.value)
                                  : null,
                              })
                            }
                          />
                        </label>
                      </div>
                    </details>
                  )}
                  {s.groups
                    .filter(
                      (g) =>
                        !onlyReview ||
                        !g.reviewed ||
                        warnings.some(
                          (w) =>
                            w.groupId === g.id ||
                            s.questions.some(
                              (q) =>
                                q.groupId === g.id && q.number === w.question,
                            ),
                        ),
                    )
                    .map((g, gi) => (
                      <details
                        open
                        key={g.id}
                        id={`group-${g.id}`}
                        className={`rounded-lg border p-3 ${g.confidence === "low" ? "border-amber-400 bg-amber-50/40" : ""}`}
                        onFocus={() => setSelectedGroup(g.id)}
                      >
                        <summary className="cursor-pointer font-medium">
                          Group {gi + 1} · {g.kind.replaceAll("_", " ")}
                          {g.confidenceScore !== undefined
                            ? ` · ${Math.round(g.confidenceScore * 100)}% confidence`
                            : ""}
                          {!g.reviewed ? " · Needs review" : ""}
                        </summary>
                        <div className="mt-3 space-y-3">
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const duplicated = duplicateGroup(
                                  g,
                                  s.questions,
                                  Math.max(
                                    0,
                                    ...doc.sections.flatMap((section) =>
                                      section.questions.map((q) => q.number),
                                    ),
                                  ) + 1,
                                );
                                sectionPatch(s.id, {
                                  groups: [...s.groups, duplicated.group],
                                  questions: [
                                    ...s.questions,
                                    ...duplicated.questions,
                                  ],
                                });
                              }}
                            >
                              Duplicate group
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const index = s.groups.findIndex(
                                  (group) => group.id === g.id,
                                );
                                if (index)
                                  sectionPatch(s.id, {
                                    groups: reorder(s.groups, index, index - 1),
                                  });
                              }}
                            >
                              Move group up
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                if (
                                  confirm(
                                    "Remove this group and its questions?",
                                  )
                                )
                                  sectionPatch(s.id, {
                                    groups: s.groups.filter(
                                      (group) => group.id !== g.id,
                                    ),
                                    questions: s.questions.filter(
                                      (q) => q.groupId !== g.id,
                                    ),
                                  });
                              }}
                            >
                              Remove group
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSource(g.source)}
                            >
                              Show source
                            </Button>
                            {aiAvailable &&
                              doc.importJobId &&
                              g.confidence === "low" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={aiBusy === g.id}
                                  onClick={() => void suggestGroup(g)}
                                >
                                  {aiBusy === g.id
                                    ? "Analyzing group…"
                                    : "Suggest structure with AI"}
                                </Button>
                              )}
                          </div>
                          {suggestions[g.id] && (
                            <div className="space-y-2 rounded border border-blue-200 bg-blue-50 p-3 text-sm">
                              <p className="font-semibold">
                                AI suggestion · review against the PDF before
                                applying
                              </p>
                              <p>
                                Type:{" "}
                                {suggestions[g.id].kind.replaceAll("_", " ")}
                              </p>
                              <p className="whitespace-pre-wrap">
                                Instructions: {suggestions[g.id].instructions}
                              </p>
                              <p>
                                Shared candidates:{" "}
                                {suggestions[g.id].options
                                  .map(
                                    (option) =>
                                      `${option.label} ${option.text}`,
                                  )
                                  .join("; ") || "none"}
                              </p>
                              <p>{suggestions[g.id].rationale}</p>
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    const suggestion = suggestions[g.id];
                                    groupPatch(s, g, {
                                      kind: suggestion.kind,
                                      instructions: suggestion.instructions,
                                      options: suggestion.options,
                                      restriction: detectRestriction(
                                        suggestion.instructions,
                                      ),
                                      reviewed: false,
                                    });
                                    setSuggestions((current) => {
                                      const next = { ...current };
                                      delete next[g.id];
                                      return next;
                                    });
                                  }}
                                >
                                  Apply suggestion
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    setSuggestions((current) => {
                                      const next = { ...current };
                                      delete next[g.id];
                                      return next;
                                    })
                                  }
                                >
                                  Dismiss
                                </Button>
                              </div>
                            </div>
                          )}
                          <label className="block">
                            Passage or Listening section
                            <select
                              className={field}
                              value={s.id}
                              onChange={(event) => {
                                const destinationId = event.target.value;
                                if (destinationId === s.id) return;
                                change({
                                  ...doc,
                                  sections: doc.sections.map((section) =>
                                    section.id === s.id
                                      ? {
                                          ...section,
                                          groups: section.groups.filter(
                                            (item) => item.id !== g.id,
                                          ),
                                          questions: section.questions.filter(
                                            (item) => item.groupId !== g.id,
                                          ),
                                        }
                                      : section.id === destinationId
                                        ? {
                                            ...section,
                                            groups: [
                                              ...section.groups,
                                              { ...g, reviewed: false },
                                            ],
                                            questions: [
                                              ...section.questions,
                                              ...s.questions.filter(
                                                (item) => item.groupId === g.id,
                                              ),
                                            ],
                                          }
                                        : section,
                                  ),
                                });
                              }}
                            >
                              {doc.sections.map((section) => (
                                <option key={section.id} value={section.id}>
                                  {section.title}
                                </option>
                              ))}
                            </select>
                          </label>
                          {g.range && (
                            <div className="grid grid-cols-2 gap-2">
                              {([0, 1] as const).map((index) => (
                                <label key={index}>
                                  {index ? "Range end" : "Range start"}
                                  <input
                                    className={field}
                                    type="number"
                                    min="1"
                                    value={g.range![index]}
                                    onChange={(event) => {
                                      const range: [number, number] = [
                                        ...g.range!,
                                      ];
                                      range[index] = Number(event.target.value);
                                      groupPatch(s, g, { range });
                                    }}
                                  />
                                </label>
                              ))}
                            </div>
                          )}
                          <label className="block">
                            Question type
                            <select
                              className={field}
                              value={g.kind}
                              onChange={(e) =>
                                groupPatch(s, g, {
                                  kind: e.target.value as Group["kind"],
                                  reviewed: false,
                                })
                              }
                            >
                              {questionKinds.map((kind) => (
                                <option key={kind} value={kind}>
                                  {kind.replaceAll("_", " ")}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="block">
                            Shared instructions
                            <textarea
                              className={field}
                              value={g.instructions}
                              onFocus={() =>
                                setSource(
                                  doc.blocks.find(
                                    (block) =>
                                      block.id === g.instructionBlockIds?.[1],
                                  )?.source ?? g.source,
                                )
                              }
                              onChange={(e) =>
                                groupPatch(s, g, {
                                  instructions: e.target.value,
                                  restriction: detectRestriction(
                                    e.target.value,
                                  ),
                                })
                              }
                            />
                          </label>
                          <details>
                            <summary>
                              Answer restrictions and shared options
                            </summary>
                            <div className="grid grid-cols-2 gap-2">
                              {["maxWords", "maxNumbers", "choices"].map(
                                (key) => (
                                  <label key={key}>
                                    {key}
                                    <input
                                      className={field}
                                      type="number"
                                      min="0"
                                      value={
                                        g.restriction[key as "maxWords"] ?? ""
                                      }
                                      onChange={(e) =>
                                        groupPatch(s, g, {
                                          restriction: {
                                            ...g.restriction,
                                            [key]: e.target.value
                                              ? Number(e.target.value)
                                              : undefined,
                                          },
                                        })
                                      }
                                    />
                                  </label>
                                ),
                              )}
                              <label className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={g.restriction.orderMatters}
                                  onChange={(e) =>
                                    groupPatch(s, g, {
                                      restriction: {
                                        ...g.restriction,
                                        orderMatters: e.target.checked,
                                      },
                                    })
                                  }
                                />{" "}
                                Choice order matters
                              </label>
                            </div>
                            <OptionsEditor
                              label="Shared options (one per line, label | text)"
                              value={g.options}
                              onChange={(options) =>
                                groupPatch(s, g, { options })
                              }
                            />
                          </details>
                          <LayoutEditor
                            layout={g.layout}
                            onChange={(layout) => groupPatch(s, g, { layout })}
                          />
                          {s.questions
                            .filter((q) => q.groupId === g.id)
                            .map((q) => (
                              <div
                                id={`question-${q.id}`}
                                key={q.id}
                                className="space-y-2 rounded border bg-slate-50 p-3"
                                onFocus={() => setSource(q.source)}
                                draggable
                                onDragStart={(e) => {
                                  e.stopPropagation();
                                  e.dataTransfer.setData("question", q.id);
                                }}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => {
                                  e.stopPropagation();
                                  const from = s.questions.findIndex(
                                    (item) =>
                                      item.id ===
                                      e.dataTransfer.getData("question"),
                                  );
                                  const to = s.questions.findIndex(
                                    (item) => item.id === q.id,
                                  );
                                  if (from >= 0)
                                    sectionPatch(s.id, {
                                      questions: reorder(s.questions, from, to),
                                    });
                                }}
                              >
                                <div className="grid grid-cols-[70px_1fr] gap-2">
                                  <label>
                                    No.
                                    <input
                                      className={field}
                                      type="number"
                                      min="1"
                                      value={q.number}
                                      onChange={(e) =>
                                        questionPatch(s, q, {
                                          number: Number(e.target.value),
                                        })
                                      }
                                    />
                                  </label>
                                  <label>
                                    Question
                                    <textarea
                                      className={field}
                                      value={q.prompt}
                                      onChange={(e) =>
                                        questionPatch(s, q, {
                                          prompt: e.target.value,
                                        })
                                      }
                                    />
                                  </label>
                                </div>
                                {q.confidenceScore !== undefined && (
                                  <p className="text-xs text-slate-500">
                                    Detection confidence:{" "}
                                    {Math.round(q.confidenceScore * 100)}%
                                  </p>
                                )}
                                <label className="block">
                                  Accepted answers (alternatives separated by |;
                                  multi-select letters by commas)
                                  <input
                                    className={field}
                                    value={q.answers.join("|")}
                                    onChange={(e) =>
                                      questionPatch(s, q, {
                                        answers: e.target.value.split("|"),
                                      })
                                    }
                                  />
                                </label>
                                {warnings
                                  .filter((w) => w.question === q.number)
                                  .map((w, i) => (
                                    <p
                                      key={i}
                                      className="text-xs text-amber-800"
                                    >
                                      {w.message}
                                    </p>
                                  ))}
                                <details>
                                  <summary>
                                    Options, explanation and group assignment
                                  </summary>
                                  <OptionsEditor
                                    label="Question options (label | text)"
                                    value={q.options}
                                    onChange={(options) =>
                                      questionPatch(s, q, { options })
                                    }
                                  />
                                  <label className="block">
                                    Explanation
                                    <input
                                      className={field}
                                      value={q.explanation}
                                      onChange={(e) =>
                                        questionPatch(s, q, {
                                          explanation: e.target.value,
                                        })
                                      }
                                    />
                                  </label>
                                  <label className="block">
                                    Difficulty
                                    <select
                                      className={field}
                                      value={q.difficulty ?? "MEDIUM"}
                                      onChange={(e) =>
                                        questionPatch(s, q, {
                                          difficulty: e.target.value as
                                            "EASY" | "MEDIUM" | "HARD",
                                        })
                                      }
                                    >
                                      <option>EASY</option>
                                      <option>MEDIUM</option>
                                      <option>HARD</option>
                                    </select>
                                  </label>
                                  <label className="block">
                                    Group
                                    <select
                                      className={field}
                                      value={q.groupId}
                                      onChange={(e) =>
                                        questionPatch(s, q, {
                                          groupId: e.target.value,
                                        })
                                      }
                                    >
                                      {s.groups.map((group, i) => (
                                        <option key={group.id} value={group.id}>
                                          {i + 1}. {group.kind}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                </details>
                                <div className="flex flex-wrap gap-2">
                                  <label className="text-sm">
                                    <input
                                      type="checkbox"
                                      checked={q.review}
                                      onChange={(e) =>
                                        questionPatch(s, q, {
                                          review: e.target.checked,
                                        })
                                      }
                                    />{" "}
                                    Review later
                                  </label>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      sectionPatch(s.id, {
                                        questions: [
                                          ...s.questions,
                                          {
                                            ...structuredClone(q),
                                            id: newId(),
                                            number:
                                              Math.max(
                                                ...doc.sections.flatMap(
                                                  (section) =>
                                                    section.questions.map(
                                                      (item) => item.number,
                                                    ),
                                                ),
                                              ) + 1,
                                          },
                                        ],
                                      })
                                    }
                                  >
                                    Duplicate
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      const index = s.questions.indexOf(q);
                                      if (index)
                                        sectionPatch(s.id, {
                                          questions: reorder(
                                            s.questions,
                                            index,
                                            index - 1,
                                          ),
                                        });
                                    }}
                                  >
                                    Move up
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      if (
                                        confirm(`Remove question ${q.number}?`)
                                      )
                                        sectionPatch(s.id, {
                                          questions: s.questions.filter(
                                            (item) => item.id !== q.id,
                                          ),
                                        });
                                    }}
                                  >
                                    Remove
                                  </Button>
                                </div>
                              </div>
                            ))}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              sectionPatch(s.id, {
                                questions: [
                                  ...s.questions,
                                  {
                                    id: newId(),
                                    number:
                                      Math.max(
                                        0,
                                        ...doc.sections.flatMap((section) =>
                                          section.questions.map(
                                            (q) => q.number,
                                          ),
                                        ),
                                      ) + 1,
                                    groupId: g.id,
                                    prompt: "",
                                    answers: [],
                                    options: [],
                                    explanation: "",
                                    review: false,
                                  },
                                ],
                              })
                            }
                          >
                            Add question
                          </Button>
                          <label className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={g.reviewed}
                              onChange={(e) =>
                                groupPatch(s, g, { reviewed: e.target.checked })
                              }
                            />{" "}
                            I checked the type, instructions and layout
                          </label>
                        </div>
                      </details>
                    ))}
                  <Button
                    variant="outline"
                    onClick={() =>
                      sectionPatch(s.id, {
                        groups: [...s.groups, blankGroup()],
                      })
                    }
                  >
                    Add question group
                  </Button>
                </div>
              </details>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() =>
                  change({
                    ...doc,
                    sections: [
                      ...doc.sections,
                      sectionSchema.parse({
                        id: newId(),
                        title: `Section ${doc.sections.length + 1}`,
                        groups: [blankGroup()],
                      }),
                    ],
                  })
                }
              >
                Add section
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  if (
                    confirm(
                      "Renumber questions and layout blanks in current section and group order?",
                    )
                  ) {
                    change(renumberDocument(doc));
                  }
                }}
              >
                Correct numbering
              </Button>
            </div>
            {doc.blocks.length > 0 && (
              <details open className="rounded border bg-white p-3">
                <summary>
                  Extracted source blocks · {doc.blocks.length} · merge, split
                  or recover text
                </summary>
                <p className="my-2 text-xs">
                  Changes stay in source blocks until you copy them into the
                  editor or choose Rebuild. Rebuild replaces structured fields;
                  Undo restores them.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (
                      confirm(
                        "Rebuild the structured draft from edited blocks?",
                      )
                    )
                      change(parseIeltsBlocks(doc.blocks, doc));
                  }}
                >
                  Rebuild from blocks
                </Button>
                <div className="my-3 flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!blockPage}
                    onClick={() => setBlockPage(blockPage - 1)}
                  >
                    Previous blocks
                  </Button>
                  <span className="text-xs">
                    {blockPage * 40 + 1}?
                    {Math.min(doc.blocks.length, blockPage * 40 + 40)} of{" "}
                    {doc.blocks.length}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={(blockPage + 1) * 40 >= doc.blocks.length}
                    onClick={() => setBlockPage(blockPage + 1)}
                  >
                    Next blocks
                  </Button>
                </div>
                {doc.blocks
                  .slice(blockPage * 40, blockPage * 40 + 40)
                  .map((block, index) => {
                    const i = blockPage * 40 + index;
                    return (
                      <div
                        id={`block-${block.id}`}
                        key={block.id}
                        className="my-2 space-y-1 border p-2"
                      >
                        <span className="text-xs">
                          Page {block.source.page} · {block.source.method} ·{" "}
                          {block.source.confidence}
                        </span>
                        <select
                          aria-label="Block type"
                          value={block.kind}
                          onChange={(e) =>
                            change({
                              ...doc,
                              blocks: doc.blocks.map((b) =>
                                b.id === block.id
                                  ? {
                                      ...b,
                                      kind: e.target.value as typeof block.kind,
                                    }
                                  : b,
                              ),
                            })
                          }
                        >
                          {[
                            "text",
                            "heading",
                            "instruction",
                            "question",
                            "option",
                            "answer",
                            "unknown",
                            "discarded",
                          ].map((k) => (
                            <option key={k}>{k}</option>
                          ))}
                        </select>
                        <textarea
                          aria-label={`Source block ${i + 1}`}
                          className={field}
                          value={block.text}
                          onFocus={() => setSource(block.source)}
                          onChange={(e) =>
                            change({
                              ...doc,
                              blocks: doc.blocks.map((b) =>
                                b.id === block.id
                                  ? { ...b, text: e.target.value }
                                  : b,
                              ),
                            })
                          }
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={i === doc.blocks.length - 1}
                            onClick={() => {
                              const next = doc.blocks[i + 1];
                              change({
                                ...doc,
                                blocks: doc.blocks.flatMap((b, bi) =>
                                  bi === i
                                    ? [
                                        {
                                          ...b,
                                          text: `${b.text}\n${next.text}`,
                                          source: {
                                            ...b.source,
                                            confidence: "low",
                                          },
                                        },
                                      ]
                                    : bi === i + 1
                                      ? []
                                      : [b],
                                ),
                              });
                            }}
                          >
                            Merge next
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const split = block.text.indexOf("\n");
                              if (split < 0) {
                                setMessage(
                                  "Insert a line break at the desired split point first.",
                                );
                                return;
                              }
                              change({
                                ...doc,
                                blocks: doc.blocks.flatMap((b) =>
                                  b.id === block.id
                                    ? [
                                        { ...b, text: b.text.slice(0, split) },
                                        {
                                          ...b,
                                          id: newId(),
                                          text: b.text.slice(split + 1),
                                        },
                                      ]
                                    : [b],
                                ),
                              });
                            }}
                          >
                            Split at line break
                          </Button>
                        </div>
                      </div>
                    );
                  })}
              </details>
            )}
            {doc.importJobId && (
              <label className="flex items-start gap-2 rounded border bg-white p-3 text-sm">
                <input
                  type="checkbox"
                  checked={doc.reviewed}
                  onChange={(e) =>
                    change({ ...doc, reviewed: e.target.checked })
                  }
                />{" "}
                I reviewed all source pages, checked for missing content, and
                resolved unassigned blocks.
              </label>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
