"use client";

import { SPEAKING_ENABLED } from "@/constants/speaking";
import { useMemo, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  PrepNovaIcon,
  PrepNovaStateIllustration,
} from "@/components/prepnova/prepnova-assets";

type VocabularyItem = {
  id: string;
  word: string;
  meaning: string;
  example: string | null;
  topic: string | null;
  synonyms: string[];
  collocations: string[];
  source: string | null;
  skill: "LISTENING" | "READING" | "WRITING" | "SPEAKING" | null;
  mastery: number;
  reviewCount: number;
  correctReviewCount: number;
  lastReviewedAt: string | null;
  nextReviewAt: string;
};

type VocabularySuggestion = {
  word: string;
  meaning: string;
  example: string;
  topic: string;
  synonyms: string[];
  collocations: string[];
  reason: string;
};

type VocabularyForm = {
  word: string;
  meaning: string;
  example: string;
  topic: string;
  synonymsText: string;
  collocationsText: string;
  skill: VocabularyItem["skill"];
  source: string;
};

const emptyForm: VocabularyForm = {
  word: "",
  meaning: "",
  example: "",
  topic: "",
  synonymsText: "",
  collocationsText: "",
  skill: null,
  source: "Manual notebook entry",
};

const skillLabels: Record<string, string> = {
  LISTENING: "Listening",
  READING: "Reading",
  WRITING: "Writing",
  SPEAKING: "Speaking",
};

const NOTEBOOK_PAGE_SIZE = 40;

export function VocabularyNotebook({
  initialItems,
  initialMode,
}: {
  initialItems: VocabularyItem[];
  initialMode: "NOTEBOOK" | "REVIEW" | "SUGGESTIONS";
}) {
  const [items, setItems] = useState(initialItems);
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState<VocabularyForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [topicFilter, setTopicFilter] = useState("ALL");
  const [masteryFilter, setMasteryFilter] = useState("ALL");
  const [formOpen, setFormOpen] = useState(false);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [reviewQueue, setReviewQueue] = useState<string[]>(() => {
    const due = initialItems.filter(
      (item) => new Date(item.nextReviewAt) <= new Date(),
    );
    return (due.length ? due : initialItems).map((item) => item.id);
  });
  const [reviewComplete, setReviewComplete] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [visibleCount, setVisibleCount] = useState(NOTEBOOK_PAGE_SIZE);
  const [suggestions, setSuggestions] = useState<VocabularySuggestion[]>([]);
  const [suggestionProvider, setSuggestionProvider] = useState<string | null>(
    null,
  );
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const dueItems = useMemo(
    () => items.filter((item) => new Date(item.nextReviewAt) <= new Date()),
    [items],
  );
  const currentReview = reviewComplete
    ? null
    : (items.find((item) => item.id === reviewQueue[reviewIndex]) ?? null);
  const wordOfDay = items.length
    ? items[new Date().getUTCDate() % items.length]
    : null;
  const nextScheduledReview = useMemo(
    () =>
      items
        .filter((item) => new Date(item.nextReviewAt) > new Date())
        .sort(
          (first, second) =>
            new Date(first.nextReviewAt).getTime() -
            new Date(second.nextReviewAt).getTime(),
        )[0] ?? null,
    [items],
  );
  const reviewTotals = useMemo(
    () =>
      items.reduce(
        (total, item) => ({
          reviews: total.reviews + item.reviewCount,
          correct: total.correct + item.correctReviewCount,
        }),
        { reviews: 0, correct: 0 },
      ),
    [items],
  );
  const topics = useMemo(
    () =>
      [
        ...new Set(
          items
            .map((item) => item.topic)
            .filter((topic): topic is string => Boolean(topic)),
        ),
      ].sort(),
    [items],
  );
  const recentlyMastered = useMemo(
    () => items.filter((item) => item.mastery >= 80).slice(0, 6),
    [items],
  );
  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesQuery =
        !normalized ||
        [
          item.word,
          item.meaning,
          item.topic,
          ...item.synonyms,
          ...item.collocations,
        ]
          .filter(Boolean)
          .some((value) => value?.toLowerCase().includes(normalized));
      const matchesTopic = topicFilter === "ALL" || item.topic === topicFilter;
      const matchesMastery =
        masteryFilter === "ALL" ||
        (masteryFilter === "NEW" && item.mastery < 40) ||
        (masteryFilter === "LEARNING" &&
          item.mastery >= 40 &&
          item.mastery < 80) ||
        (masteryFilter === "MASTERED" && item.mastery >= 80);
      return matchesQuery && matchesTopic && matchesMastery;
    });
  }, [items, masteryFilter, query, topicFilter]);
  const visibleItems = filteredItems.slice(0, visibleCount);

  function startReview() {
    const sessionItems = dueItems.length ? dueItems : items;
    setReviewQueue(sessionItems.map((item) => item.id));
    setReviewIndex(0);
    setReviewComplete(false);
    setRevealed(false);
    setMode("REVIEW");
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
    setFormOpen(false);
  }

  function editItem(item: VocabularyItem) {
    setEditingId(item.id);
    setForm({
      word: item.word,
      meaning: item.meaning,
      example: item.example ?? "",
      topic: item.topic ?? "",
      synonymsText: item.synonyms.join(", "),
      collocationsText: item.collocations.join(", "),
      skill: item.skill,
      source: item.source ?? "Manual notebook entry",
    });
    setMode("NOTEBOOK");
    setFormOpen(true);
    document
      .getElementById("vocabulary-form")
      ?.scrollIntoView({ behavior: "smooth" });
  }

  function saveItem(override?: VocabularySuggestion) {
    const payload = override
      ? {
          word: override.word,
          meaning: override.meaning,
          example: override.example,
          topic: override.topic,
          synonyms: override.synonyms,
          collocations: override.collocations,
          skill: null,
          source: "Suggested from learning mistakes",
        }
      : {
          word: form.word,
          meaning: form.meaning,
          example: form.example,
          topic: form.topic,
          synonyms: splitList(form.synonymsText),
          collocations: splitList(form.collocationsText),
          skill: form.skill,
          source: form.source,
        };

    startTransition(async () => {
      const response = await fetch(
        editingId ? `/api/vocabulary/${editingId}` : "/api/vocabulary",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const body = (await response.json().catch(() => null)) as {
        item?: VocabularyItem;
        error?: string;
      } | null;
      if (!response.ok || !body?.item) {
        setMessage(body?.error ?? "Unable to save this word.");
        return;
      }

      setItems((current) => {
        const without = current.filter(
          (item) =>
            item.id !== body.item?.id &&
            item.word.toLowerCase() !== body.item?.word.toLowerCase(),
        );
        return [body.item as VocabularyItem, ...without];
      });
      setSuggestions((current) =>
        current.filter(
          (suggestion) =>
            suggestion.word.toLowerCase() !== body.item?.word.toLowerCase(),
        ),
      );
      setMessage(
        editingId ? "Vocabulary item updated." : `Saved "${body.item.word}".`,
      );
      resetForm();
    });
  }

  function deleteItem(item: VocabularyItem) {
    if (!window.confirm(`Delete "${item.word}" from your notebook?`)) return;
    startTransition(async () => {
      const response = await fetch(`/api/vocabulary/${item.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        setMessage("Unable to delete this word.");
        return;
      }
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      setMessage(`Deleted "${item.word}".`);
    });
  }

  function rateReview(rating: "AGAIN" | "HARD" | "GOOD" | "EASY") {
    if (!currentReview) return;
    startTransition(async () => {
      const response = await fetch(
        `/api/vocabulary/${currentReview.id}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rating }),
        },
      );
      const body = (await response.json().catch(() => null)) as {
        item?: VocabularyItem;
        error?: string;
      } | null;
      if (!response.ok || !body?.item) {
        setMessage(body?.error ?? "Unable to save this review.");
        return;
      }
      setItems((current) =>
        current.map((item) =>
          item.id === body.item?.id ? (body.item as VocabularyItem) : item,
        ),
      );
      if (reviewIndex + 1 >= reviewQueue.length) {
        setReviewComplete(true);
      } else {
        setReviewIndex((current) => current + 1);
      }
      setRevealed(false);
      setMessage(
        reviewIndex + 1 >= reviewQueue.length
          ? `Review complete. Last response saved as ${rating.toLowerCase()}.`
          : `Review saved as ${rating.toLowerCase()}.`,
      );
    });
  }

  function loadSuggestions() {
    startTransition(async () => {
      setMessage("Preparing suggestions from mistakes and feedback...");
      const response = await fetch("/api/vocabulary/suggestions", {
        method: "POST",
      });
      const body = (await response.json().catch(() => null)) as {
        suggestions?: VocabularySuggestion[];
        provider?: string;
        error?: string;
      } | null;
      if (!response.ok || !body?.suggestions) {
        setMessage(body?.error ?? "Unable to create vocabulary suggestions.");
        return;
      }
      setSuggestions(body.suggestions);
      setSuggestionProvider(body.provider ?? null);
      setMessage(`${body.suggestions.length} suggestions ready.`);
    });
  }

  return (
    <div className="grid gap-6">
      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(19rem,0.85fr)]">
        <article className="pn-learner-hero rounded-[28px] p-6 sm:p-8">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
              <PrepNovaIcon name="retry" className="h-3.5 w-3.5" />
              Review session
            </div>
            <h2 className="mt-4 text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
              {dueItems.length
                ? `${dueItems.length} ${dueItems.length === 1 ? "word" : "words"} due today`
                : "You're caught up"}
            </h2>
            <p className="mt-3 text-sm leading-6 text-white/70">
              {dueItems.length
                ? `A focused review should take about ${Math.max(2, dueItems.length)} minutes.`
                : nextScheduledReview
                  ? `Your next scheduled review is ${formatDate(nextScheduledReview.nextReviewAt)}.`
                  : items.length
                    ? "No review is scheduled yet. You can still practise all saved words."
                    : "Save your first word to begin spaced review."}
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3 text-xs text-white/60 sm:grid-cols-4">
              <span className="rounded-2xl border border-white/12 bg-white/[0.07] px-4 py-3">
                <strong className="block text-2xl font-bold tracking-tight text-white">
                  {items.length}
                </strong>
                Saved words
              </span>
              <span className="rounded-2xl border border-white/12 bg-white/[0.07] px-4 py-3">
                <strong className="block text-2xl font-bold tracking-tight text-white">
                  {dueItems.length}
                </strong>
                Due now
              </span>
              <span className="rounded-2xl border border-white/12 bg-white/[0.07] px-4 py-3">
                <strong className="block text-2xl font-bold tracking-tight text-white">
                  {reviewTotals.reviews
                    ? `${Math.round((reviewTotals.correct / reviewTotals.reviews) * 100)}%`
                    : "—"}
                </strong>
                Recall rate
              </span>
              <span className="rounded-2xl border border-white/12 bg-white/[0.07] px-4 py-3">
                <strong className="block text-2xl font-bold tracking-tight text-white">
                  {items.length
                    ? `${Math.round(items.reduce((sum, item) => sum + item.mastery, 0) / items.length)}%`
                    : "—"}
                </strong>
                Mastery
              </span>
            </div>
            {items.length ? (
              <button
                type="button"
                className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#0d1530] transition hover:bg-[#eef2ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 dark:bg-white dark:text-[#0d1530]"
                onClick={startReview}
              >
                <PrepNovaIcon name="play" className="h-4 w-4" />
                {dueItems.length ? "Start due review" : "Practise saved words"}
              </button>
            ) : null}
          </div>
        </article>

        <article className="rounded-[28px] bg-gradient-to-br from-primary via-[#5b5cf0] to-[#8b5cf6] p-6 text-white shadow-[0_18px_40px_rgba(91,92,240,0.25)] sm:p-8 dark:shadow-none">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/70">
              Word of the day
            </p>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 text-white">
              <PrepNovaIcon name="vocabulary" className="h-5 w-5" />
            </span>
          </div>
          {wordOfDay ? (
            <>
              <h2 className="mt-5 text-4xl font-bold tracking-tight text-white">
                {wordOfDay.word}
              </h2>
              <p className="mt-3 text-sm leading-6 text-white/85">
                {wordOfDay.meaning}
              </p>
              {wordOfDay.example ? (
                <p className="mt-4 rounded-2xl bg-white/10 p-3.5 text-sm italic leading-6 text-white/80">
                  “{wordOfDay.example}”
                </p>
              ) : null}
              <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold text-white/85">
                <span className="rounded-full bg-white/15 px-3 py-1.5">
                  {wordOfDay.topic ?? "General"}
                </span>
                <span className="rounded-full bg-white/15 px-3 py-1.5">
                  {wordOfDay.mastery}% mastery
                </span>
              </div>
            </>
          ) : (
            <div className="py-8">
              <p className="text-2xl font-bold tracking-tight text-white">
                Nothing saved yet
              </p>
              <p className="mt-2 text-sm leading-6 text-white/75">
                Your first saved word will appear here.
              </p>
            </div>
          )}
        </article>
      </section>

      <div
        className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl border border-border bg-card p-1.5"
        aria-label="Vocabulary views"
      >
        {(["NOTEBOOK", "REVIEW", "SUGGESTIONS"] as const).map((option) => (
          <Button
            key={option}
            type="button"
            variant="ghost"
            aria-pressed={mode === option}
            className={`min-h-11 shrink-0 rounded-xl px-4 ${mode === option ? "bg-gradient-to-r from-primary to-[#6366f1] text-white shadow-[0_8px_20px_rgba(49,87,225,0.28)] hover:text-white" : "text-muted-foreground"}`}
            onClick={() => {
              if (option === "REVIEW") {
                startReview();
              } else {
                setMode(option);
                setRevealed(false);
              }
            }}
          >
            {option === "NOTEBOOK" ? (
              <PrepNovaIcon name="vocabulary" className="h-4 w-4" />
            ) : option === "REVIEW" ? (
              <PrepNovaIcon name="retry" className="h-4 w-4" />
            ) : (
              <PrepNovaIcon name="ask-ai" className="h-4 w-4" />
            )}
            {option === "NOTEBOOK"
              ? "Notebook"
              : option === "REVIEW"
                ? "Review"
                : "Suggestions"}
          </Button>
        ))}
      </div>

      {mode === "NOTEBOOK" ? (
        <>
          <section className="glass-panel grid gap-3 rounded-3xl border p-4 lg:grid-cols-[minmax(0,1fr)_12rem_11rem_auto]">
            <div className="relative">
              <PrepNovaIcon
                name="search"
                className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground"
              />
              <Input
                className="min-h-11 pl-9"
                aria-label="Search vocabulary"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisibleCount(NOTEBOOK_PAGE_SIZE);
                }}
                placeholder="Search words, definitions, topics, or collocations"
              />
            </div>
            <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
              <span className="sr-only">Topic</span>
              <select
                value={topicFilter}
                onChange={(event) => {
                  setTopicFilter(event.target.value);
                  setVisibleCount(NOTEBOOK_PAGE_SIZE);
                }}
                className="min-h-11 rounded-xl border border-input bg-card px-3 text-sm text-foreground"
              >
                <option value="ALL">All topics</option>
                {topics.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
              <span className="sr-only">Mastery</span>
              <select
                value={masteryFilter}
                onChange={(event) => {
                  setMasteryFilter(event.target.value);
                  setVisibleCount(NOTEBOOK_PAGE_SIZE);
                }}
                className="min-h-11 rounded-xl border border-input bg-card px-3 text-sm text-foreground"
              >
                <option value="ALL">All mastery</option>
                <option value="NEW">New</option>
                <option value="LEARNING">Learning</option>
                <option value="MASTERED">Mastered</option>
              </select>
            </label>
            <Button
              type="button"
              className="min-h-11"
              onClick={() => setFormOpen((open) => !open)}
            >
              <PrepNovaIcon name="plus" className="h-4 w-4" />
              {formOpen ? "Close form" : "Add word"}
            </Button>
          </section>

          {formOpen ? (
            <Card id="vocabulary-form" className="overflow-hidden">
              <CardHeader>
                <CardTitle>
                  {editingId ? "Edit vocabulary item" : "Save a new word"}
                </CardTitle>
                <CardDescription>
                  Definition, usage, topic, synonyms, and collocations
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Word">
                    <Input
                      value={form.word}
                      onChange={(event) =>
                        setForm({ ...form, word: event.target.value })
                      }
                    />
                  </Field>
                  <Field label="IELTS topic">
                    <Input
                      value={form.topic}
                      onChange={(event) =>
                        setForm({ ...form, topic: event.target.value })
                      }
                      placeholder="Education, environment, technology..."
                    />
                  </Field>
                </div>
                <Field label="Definition">
                  <textarea
                    className="min-h-24 rounded-md border border-input bg-background px-3 py-2 text-sm leading-6"
                    value={form.meaning}
                    onChange={(event) =>
                      setForm({ ...form, meaning: event.target.value })
                    }
                  />
                </Field>
                <Field label="Example sentence">
                  <textarea
                    className="min-h-24 rounded-md border border-input bg-background px-3 py-2 text-sm leading-6"
                    value={form.example}
                    onChange={(event) =>
                      setForm({ ...form, example: event.target.value })
                    }
                  />
                </Field>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Synonyms - comma separated">
                    <Input
                      value={form.synonymsText}
                      onChange={(event) =>
                        setForm({ ...form, synonymsText: event.target.value })
                      }
                    />
                  </Field>
                  <Field label="Collocations - comma separated">
                    <Input
                      value={form.collocationsText}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          collocationsText: event.target.value,
                        })
                      }
                    />
                  </Field>
                </div>
                <Field label="Skill">
                  <select
                    className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                    value={form.skill ?? ""}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        skill: (event.target.value ||
                          null) as VocabularyItem["skill"],
                      })
                    }
                  >
                    <option value="">General</option>
                    {Object.entries(skillLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    disabled={isPending}
                    onClick={() => saveItem()}
                  >
                    {isPending ? (
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <PrepNovaIcon name="plus" className="h-4 w-4" />
                    )}
                    {editingId ? "Save changes" : "Save word"}
                  </Button>
                  {editingId ? (
                    <Button type="button" variant="outline" onClick={resetForm}>
                      Cancel edit
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ) : null}

          <section className="overflow-hidden rounded-3xl border border-border bg-card">
            <div className="hidden grid-cols-[minmax(11rem,0.7fr)_minmax(0,1.3fr)_8rem_9rem] gap-4 border-b border-border bg-muted/35 px-5 py-3 text-xs font-bold text-muted-foreground md:grid">
              <span>Word</span>
              <span>Meaning and usage</span>
              <span>Mastery</span>
              <span className="text-right">Actions</span>
            </div>
            {visibleItems.map((item) => (
              <article
                key={item.id}
                className="grid gap-4 border-b border-border px-5 py-4 last:border-0 md:grid-cols-[minmax(11rem,0.7fr)_minmax(0,1.3fr)_8rem_9rem] md:items-start"
              >
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    {item.word}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.topic ?? "General"}
                    {item.skill ? ` · ${skillLabels[item.skill]}` : ""}
                  </p>
                </div>
                <div className="grid gap-2 text-sm">
                  <p className="leading-6 text-foreground">{item.meaning}</p>
                  {item.example ? (
                    <p className="text-xs italic leading-5 text-muted-foreground">
                      {item.example}
                    </p>
                  ) : null}
                  <TermList label="Collocations" values={item.collocations} />
                  <p className="text-xs text-muted-foreground">
                    Next review: {formatDate(item.nextReviewAt)}
                  </p>
                </div>
                <div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${item.mastery}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs font-bold text-foreground">
                    {item.mastery}%
                  </p>
                </div>
                <div className="flex gap-2 md:justify-end">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    onClick={() => editItem(item)}
                    title={`Edit ${item.word}`}
                    aria-label={`Edit ${item.word}`}
                  >
                    <PrepNovaIcon name="edit" className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="destructive"
                    onClick={() => deleteItem(item)}
                    title={`Delete ${item.word}`}
                    aria-label={`Delete ${item.word}`}
                  >
                    <PrepNovaIcon name="trash" className="h-4 w-4" />
                  </Button>
                </div>
              </article>
            ))}
          </section>

          {visibleCount < filteredItems.length ? (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setVisibleCount((count) => count + NOTEBOOK_PAGE_SIZE)
                }
              >
                Show{" "}
                {Math.min(
                  NOTEBOOK_PAGE_SIZE,
                  filteredItems.length - visibleCount,
                )}{" "}
                more
              </Button>
            </div>
          ) : null}

          {!filteredItems.length ? (
            <div className="state-panel grid justify-items-center rounded-2xl p-8 text-center">
              <PrepNovaStateIllustration
                name="empty-vocabulary"
                className="h-36 w-36"
              />
              <p className="mt-3 text-sm text-muted-foreground">
                No vocabulary items match this view.
              </p>
            </div>
          ) : null}

          {recentlyMastered.length ? (
            <section className="glass-panel rounded-3xl border p-5 sm:p-6">
              <h2 className="text-base font-bold">Recently mastered</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Words currently at 80% mastery or higher.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {recentlyMastered.map((item) => (
                  <span
                    key={item.id}
                    className="rounded-full border border-success/20 bg-success-subtle px-3 py-2 text-xs font-bold text-success"
                  >
                    {item.word} · {item.mastery}%
                  </span>
                ))}
              </div>
            </section>
          ) : null}
        </>
      ) : null}

      {mode === "REVIEW" ? (
        reviewComplete ? (
          <section className="state-panel mx-auto grid w-full max-w-2xl justify-items-center rounded-3xl p-8 text-center sm:p-10">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-success-subtle text-success">
              <PrepNovaIcon name="check" className="h-7 w-7" />
            </span>
            <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.12em] text-success">
              Session complete
            </p>
            <h2 className="mt-2 text-2xl font-bold text-foreground">
              You reviewed {reviewQueue.length}{" "}
              {reviewQueue.length === 1 ? "word" : "words"}
            </h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              Your responses were saved and each word now has a new review date
              based on its rating.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Button type="button" onClick={startReview}>
                <PrepNovaIcon name="retry" className="h-4 w-4" />
                Review again
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setMode("NOTEBOOK")}
              >
                Back to notebook
              </Button>
            </div>
          </section>
        ) : currentReview ? (
          <div className="mx-auto grid w-full max-w-2xl gap-4">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>
                Card {reviewIndex + 1} of {reviewQueue.length}
              </span>
              <span>
                {Math.round(
                  (reviewIndex / Math.max(reviewQueue.length, 1)) * 100,
                )}
                % complete
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <span
                className="block h-full rounded-full bg-primary transition-[width]"
                style={{
                  width: `${(reviewIndex / Math.max(reviewQueue.length, 1)) * 100}%`,
                }}
              />
            </div>
            <Card className="min-h-80">
              <CardContent className="grid min-h-80 place-items-center p-8 text-center">
                {!revealed ? (
                  <div>
                    <p className="text-sm text-muted-foreground">Flashcard</p>
                    <p className="mt-3 text-4xl font-semibold text-foreground">
                      {currentReview.word}
                    </p>
                    <Button
                      type="button"
                      className="mt-8"
                      onClick={() => setRevealed(true)}
                    >
                      <PrepNovaIcon name="eye" className="h-4 w-4" />
                      Reveal answer
                    </Button>
                  </div>
                ) : (
                  <div className="grid gap-4">
                    <p className="text-3xl font-semibold text-foreground">
                      {currentReview.word}
                    </p>
                    <p className="text-lg leading-7 text-foreground">
                      {currentReview.meaning}
                    </p>
                    {currentReview.example ? (
                      <p className="italic leading-7 text-muted-foreground">
                        {currentReview.example}
                      </p>
                    ) : null}
                    <TermList
                      label="Collocations"
                      values={currentReview.collocations}
                    />
                  </div>
                )}
              </CardContent>
            </Card>
            {revealed ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(["AGAIN", "HARD", "GOOD", "EASY"] as const).map((rating) => (
                  <Button
                    key={rating}
                    type="button"
                    variant={rating === "GOOD" ? "default" : "outline"}
                    disabled={isPending}
                    onClick={() => rateReview(rating)}
                  >
                    {rating[0] + rating.slice(1).toLowerCase()}
                  </Button>
                ))}
              </div>
            ) : null}
            <p className="text-center text-sm text-muted-foreground">
              Choose the rating that best describes how easily you recalled this
              word.
            </p>
          </div>
        ) : (
          <EmptyText text="Save a vocabulary item to begin flashcard review." />
        )
      ) : null}

      {mode === "SUGGESTIONS" ? (
        <section className="grid gap-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-semibold text-foreground">
                Suggested vocabulary
              </h2>
              <p className="text-sm text-muted-foreground">
                Based on unresolved mistakes and recent{" "}
                {SPEAKING_ENABLED ? "Writing or Speaking" : "Writing"} feedback.
              </p>
            </div>
            <Button
              type="button"
              disabled={isPending}
              onClick={loadSuggestions}
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <PrepNovaIcon name="ask-ai" className="h-4 w-4" />
              )}
              Generate suggestions
            </Button>
          </div>
          {suggestionProvider ? (
            <p className="text-sm text-muted-foreground">
              Source:{" "}
              {suggestionProvider === "openai"
                ? "AI-generated"
                : "local fallback"}
            </p>
          ) : null}
          <div className="grid gap-4 md:grid-cols-2">
            {suggestions.map((suggestion) => (
              <Card key={suggestion.word}>
                <CardHeader>
                  <CardTitle>{suggestion.word}</CardTitle>
                  <CardDescription>{suggestion.topic}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 text-sm">
                  <p className="leading-6 text-foreground">
                    {suggestion.meaning}
                  </p>
                  <p className="italic leading-6 text-muted-foreground">
                    {suggestion.example}
                  </p>
                  <TermList label="Synonyms" values={suggestion.synonyms} />
                  <TermList
                    label="Collocations"
                    values={suggestion.collocations}
                  />
                  <p className="text-muted-foreground">{suggestion.reason}</p>
                  <Button
                    type="button"
                    className="w-fit"
                    onClick={() => saveItem(suggestion)}
                  >
                    <PrepNovaIcon name="plus" className="h-4 w-4" />
                    Save to notebook
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          {!suggestions.length ? (
            <EmptyText text="Generate suggestions to review new words." />
          ) : null}
        </section>
      ) : null}

      {message ? (
        <p
          className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground"
          role="status"
          aria-live="polite"
        >
          {message}
        </p>
      ) : null}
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

function TermList({ label, values }: { label: string; values: string[] }) {
  if (!values.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span className="font-medium text-foreground">{label}:</span>
      {values.map((value) => (
        <span key={value} className="rounded-md bg-muted px-2 py-1">
          {value}
        </span>
      ))}
    </div>
  );
}

function EmptyText({ text }: { text: string }) {
  return (
    <div className="state-panel rounded-2xl p-6 text-sm text-muted-foreground">
      {text}
    </div>
  );
}

function splitList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}
