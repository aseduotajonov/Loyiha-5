import { Prisma, SkillType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { vocabularyItemSchema } from "@/lib/validations/learning";
import type { z } from "zod";

export type VocabularyItemInput = z.infer<typeof vocabularyItemSchema>;

export type VocabularySuggestion = {
  word: string;
  meaning: string;
  example: string;
  topic: string;
  synonyms: string[];
  collocations: string[];
  reason: string;
};

export async function getVocabularyNotebook(userId: string) {
  const now = new Date();
  const items = await prisma.vocabularyItem.findMany({
    where: { userId },
    orderBy: [{ nextReviewAt: "asc" }, { updatedAt: "desc" }],
  });

  return {
    items,
    dueCount: items.filter((item) => item.nextReviewAt <= now).length,
  };
}

export async function saveVocabularyItem(userId: string, input: VocabularyItemInput) {
  const existing = await prisma.vocabularyItem.findFirst({
    where: { userId, word: { equals: input.word, mode: "insensitive" } },
    select: { id: true },
  });
  const data = {
    word: input.word.trim(),
    meaning: input.meaning.trim(),
    example: input.example || null,
    topic: input.topic || null,
    synonyms: normalizeStringList(input.synonyms),
    collocations: normalizeStringList(input.collocations),
    skill: input.skill as SkillType | null | undefined,
    source: input.source || null,
  };

  if (existing) {
    return prisma.vocabularyItem.update({ where: { id: existing.id }, data });
  }

  return prisma.vocabularyItem.create({
    data: { userId, ...data, nextReviewAt: new Date() },
  });
}

export async function updateVocabularyItem(
  userId: string,
  itemId: string,
  input: VocabularyItemInput,
) {
  const item = await prisma.vocabularyItem.findFirst({
    where: { id: itemId, userId },
    select: { id: true },
  });
  if (!item) return null;

  return prisma.vocabularyItem.update({
    where: { id: item.id },
    data: {
      word: input.word.trim(),
      meaning: input.meaning.trim(),
      example: input.example || null,
      topic: input.topic || null,
      synonyms: normalizeStringList(input.synonyms),
      collocations: normalizeStringList(input.collocations),
      skill: input.skill as SkillType | null | undefined,
      source: input.source || null,
    },
  });
}

export async function deleteVocabularyItem(userId: string, itemId: string) {
  const item = await prisma.vocabularyItem.findFirst({
    where: { id: itemId, userId },
    select: { id: true },
  });
  if (!item) return null;
  return prisma.vocabularyItem.delete({ where: { id: item.id } });
}

export async function reviewVocabularyItem(
  userId: string,
  itemId: string,
  rating: "AGAIN" | "HARD" | "GOOD" | "EASY",
) {
  const item = await prisma.vocabularyItem.findFirst({
    where: { id: itemId, userId },
  });
  if (!item) return null;

  const settings = {
    AGAIN: { masteryDelta: -15, days: 1, correct: false },
    HARD: { masteryDelta: 5, days: 2, correct: true },
    GOOD: { masteryDelta: 12, days: 5, correct: true },
    EASY: { masteryDelta: 20, days: 10, correct: true },
  }[rating];

  return prisma.vocabularyItem.update({
    where: { id: item.id },
    data: {
      mastery: clamp(item.mastery + settings.masteryDelta, 0, 100),
      reviewCount: { increment: 1 },
      correctReviewCount: settings.correct ? { increment: 1 } : undefined,
      lastReviewedAt: new Date(),
      nextReviewAt: addDays(new Date(), settings.days),
    },
  });
}

export async function getVocabularySuggestions(userId: string) {
  const [mistakes, evaluations, profile, existing] = await Promise.all([
    prisma.mistakeItem.findMany({
      where: { userId, status: { not: "RESOLVED" } },
      select: {
        skill: true,
        category: true,
        note: true,
        questionText: true,
        userAnswer: true,
        correctAnswer: true,
      },
      orderBy: { updatedAt: "desc" },
      take: 20,
    }),
    prisma.aIEvaluation.findMany({
      where: { userId },
      select: { criteria: true },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.profile.findUnique({ where: { userId }, select: { weakestSkill: true } }),
    prisma.vocabularyItem.findMany({ where: { userId }, select: { word: true } }),
  ]);
  const existingWords = new Set(existing.map((item) => item.word.toLowerCase()));
  const context = [
    ...mistakes.map((mistake) =>
      [
        mistake.skill,
        mistake.category,
        mistake.note,
        mistake.questionText,
        mistake.userAnswer,
        mistake.correctAnswer,
      ]
        .filter(Boolean)
        .join(" | "),
    ),
    ...extractVocabularyEvaluationSignals(evaluations),
  ]
    .filter(Boolean)
    .slice(0, 24);

  if (process.env.OPENAI_API_KEY && context.length) {
    const aiSuggestions = await requestAiVocabularySuggestions(context);
    if (aiSuggestions.length) {
      return {
        suggestions: aiSuggestions
          .filter((suggestion) => !existingWords.has(suggestion.word.toLowerCase()))
          .slice(0, 6),
        provider: "openai" as const,
      };
    }
  }

  return {
    suggestions: createFallbackSuggestions(
      mistakes.map((mistake) => mistake.skill).filter((skill): skill is SkillType => skill != null),
      profile?.weakestSkill ?? null,
      existingWords,
    ),
    provider: "mock" as const,
  };
}

async function requestAiVocabularySuggestions(context: string[]) {
  const model = process.env.OPENAI_MODEL || "gpt-4.1-mini";

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        store: false,
        input: [
          {
            role: "system",
            content:
              "Suggest useful academic IELTS vocabulary based only on the learner signals. Avoid obscure words and return concise, accurate learner-friendly entries.",
          },
          {
            role: "user",
            content: `Learner mistakes and feedback:\n${context.join("\n")}\n\nReturn six vocabulary suggestions that would help address these weaknesses.`,
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "vocabulary_suggestions",
            strict: true,
            schema: vocabularySuggestionSchema,
          },
        },
      }),
      signal: AbortSignal.timeout(45_000),
    });

    if (!response.ok) return [];
    const data = (await response.json()) as {
      output_text?: string;
      output?: Array<{ content?: Array<{ text?: string }> }>;
    };
    const text =
      data.output_text ??
      data.output?.flatMap((item) => item.content ?? []).find((item) => item.text)?.text;
    if (!text) return [];
    const parsed = JSON.parse(text) as { suggestions?: unknown[] };
    return Array.isArray(parsed.suggestions)
      ? parsed.suggestions
          .map(normalizeSuggestion)
          .filter((suggestion): suggestion is VocabularySuggestion => suggestion !== null)
      : [];
  } catch {
    return [];
  }
}

function createFallbackSuggestions(
  mistakeSkills: SkillType[],
  weakestSkill: SkillType | null,
  existingWords: Set<string>,
) {
  const priority = [weakestSkill, ...mistakeSkills, ...Object.values(SkillType)].filter(
    (skill): skill is SkillType => skill != null,
  );
  const uniqueSkills = [...new Set(priority)];
  const suggestions = uniqueSkills.flatMap((skill) => fallbackVocabulary[skill]);
  return suggestions.filter((item) => !existingWords.has(item.word.toLowerCase())).slice(0, 6);
}

function extractVocabularyEvaluationSignals(
  evaluations: Array<{ criteria: Prisma.JsonValue | null }>,
) {
  const signals: string[] = [];
  for (const evaluation of evaluations) {
    if (!evaluation.criteria || Array.isArray(evaluation.criteria)) continue;
    const criteria = evaluation.criteria as Record<string, unknown>;
    for (const key of ["vocabularySuggestions", "vocabularyRange", "repetition"]) {
      const value = criteria[key];
      if (!Array.isArray(value)) continue;
      for (const item of value) {
        if (typeof item === "string") signals.push(item);
      }
    }
  }
  return signals;
}

function normalizeSuggestion(value: unknown): VocabularySuggestion | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const item = value as Partial<VocabularySuggestion>;
  const word = String(item.word ?? "").trim();
  const meaning = String(item.meaning ?? "").trim();
  if (!word || !meaning) return null;

  return {
    word,
    meaning,
    example: String(item.example ?? "").trim(),
    topic: String(item.topic ?? "General").trim(),
    synonyms: normalizeStringList(item.synonyms),
    collocations: normalizeStringList(item.collocations),
    reason: String(item.reason ?? "Suggested from recent learning signals.").trim(),
  };
}

function normalizeStringList(value: unknown) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => String(item).trim()).filter(Boolean))];
}

function addDays(value: Date, days: number) {
  const date = new Date(value);
  date.setDate(date.getDate() + days);
  return date;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

const suggestionProperties = {
  word: { type: "string" },
  meaning: { type: "string" },
  example: { type: "string" },
  topic: { type: "string" },
  synonyms: { type: "array", items: { type: "string" } },
  collocations: { type: "array", items: { type: "string" } },
  reason: { type: "string" },
} as const;

const vocabularySuggestionSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    suggestions: {
      type: "array",
      minItems: 4,
      maxItems: 6,
      items: {
        type: "object",
        additionalProperties: false,
        properties: suggestionProperties,
        required: Object.keys(suggestionProperties),
      },
    },
  },
  required: ["suggestions"],
} as const;

const fallbackVocabulary: Record<SkillType, VocabularySuggestion[]> = {
  LISTENING: [
    {
      word: "clarify",
      meaning: "to make an idea or instruction easier to understand",
      example: "The caller asked the receptionist to clarify the booking time.",
      topic: "Communication",
      synonyms: ["explain", "elucidate"],
      collocations: ["clarify a point", "clarify the details"],
      reason: "Useful when listening for corrections and precise details.",
    },
    {
      word: "availability",
      meaning: "the state of being ready or free to use",
      example: "The customer checked the availability of rooms for Friday night.",
      topic: "Travel and services",
      synonyms: ["accessibility", "supply"],
      collocations: ["check availability", "limited availability"],
      reason: "Common in booking and service conversations.",
    },
  ],
  READING: [
    {
      word: "inference",
      meaning: "a conclusion reached from evidence rather than a direct statement",
      example: "The conclusion is an inference based on several details in the passage.",
      topic: "Academic reading",
      synonyms: ["deduction", "conclusion"],
      collocations: ["draw an inference", "reasonable inference"],
      reason: "Supports Not Given and matching-information decisions.",
    },
    {
      word: "corroborate",
      meaning: "to provide evidence that supports a statement or theory",
      example: "The later study corroborated the researchers' original findings.",
      topic: "Research",
      synonyms: ["confirm", "substantiate"],
      collocations: ["corroborate evidence", "corroborate a claim"],
      reason: "Useful for recognizing support and agreement in academic passages.",
    },
  ],
  WRITING: [
    {
      word: "significant",
      meaning: "important or large enough to be noticeable",
      example: "There was a significant increase in public transport use.",
      topic: "Academic trends",
      synonyms: ["substantial", "notable"],
      collocations: ["significant increase", "statistically significant"],
      reason: "A precise alternative to repeated general adjectives.",
    },
    {
      word: "mitigate",
      meaning: "to make a harmful problem less severe",
      example: "Better public transport could mitigate urban congestion.",
      topic: "Problems and solutions",
      synonyms: ["reduce", "alleviate"],
      collocations: ["mitigate the impact", "mitigate a risk"],
      reason: "Useful for problem-solution and opinion essays.",
    },
  ],
  SPEAKING: [
    {
      word: "perspective",
      meaning: "a particular way of thinking about an issue",
      example: "From my perspective, public libraries remain essential.",
      topic: "Opinions",
      synonyms: ["viewpoint", "outlook"],
      collocations: ["from my perspective", "a broader perspective"],
      reason: "Helps introduce and compare opinions naturally.",
    },
    {
      word: "coherent",
      meaning: "logical, clear, and easy to follow",
      example: "She gave a coherent explanation supported by a relevant example.",
      topic: "Communication",
      synonyms: ["logical", "consistent"],
      collocations: ["coherent argument", "coherent response"],
      reason: "Reinforces the structure expected in developed Speaking answers.",
    },
  ],
};
