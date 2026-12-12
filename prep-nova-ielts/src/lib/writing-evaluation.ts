import { z } from "zod";

export const WRITING_EVALUATION_SCHEMA_VERSION = 1 as const;
export const WRITING_EVALUATION_DISCLAIMER =
  "This is AI-assisted practice feedback and is not an official IELTS score.";

const bandSchema = z.number().finite().min(0).max(9).multipleOf(0.5);
const nullableBandSchema = bandSchema.nullable();

/**
 * The persisted contract for Writing feedback. New records include a schema version while all
 * optional collections are stored as arrays. Nullable criterion scores let us retain a useful,
 * partial provider response without inventing scores that were not returned.
 */
export const writingEvaluationV1Schema = z
  .object({
    schemaVersion: z.literal(WRITING_EVALUATION_SCHEMA_VERSION),
    estimatedBand: nullableBandSchema,
    taskAchievement: nullableBandSchema,
    taskResponse: nullableBandSchema,
    coherenceAndCohesion: nullableBandSchema,
    lexicalResource: nullableBandSchema,
    grammaticalRangeAndAccuracy: nullableBandSchema,
    mainProblems: z.array(z.string()),
    improvementPlan: z.array(z.string()),
    grammarCorrections: z.array(z.string()),
    vocabularySuggestions: z.array(z.string()),
    improvedVersion: z.string(),
    disclaimer: z.string().trim().min(1),
  })
  .strict();

export type WritingEvaluationJson = z.infer<typeof writingEvaluationV1Schema>;
export type WritingEvaluationTaskType = "TASK_1" | "TASK_2";

export type WritingEvaluationParseStatus =
  "valid" | "legacy" | "partial" | "unavailable" | "unsupported";

export type WritingEvaluationParseResult = {
  status: WritingEvaluationParseStatus;
  data: WritingEvaluationJson | null;
  sourceVersion: number | "legacy" | null;
  issueCodes: string[];
};

type UnknownRecord = Record<string, unknown>;

const aliases = {
  estimatedBand: ["estimatedBand", "estimated_band", "overallBand", "overall_band", "bandScore"],
  taskAchievement: ["taskAchievement", "task_achievement"],
  taskResponse: ["taskResponse", "task_response"],
  coherenceAndCohesion: ["coherenceAndCohesion", "coherence_and_cohesion", "coherence"],
  lexicalResource: ["lexicalResource", "lexical_resource", "lexical"],
  grammaticalRangeAndAccuracy: [
    "grammaticalRangeAndAccuracy",
    "grammatical_range_and_accuracy",
    "grammar",
  ],
  mainProblems: ["mainProblems", "main_problems", "problems"],
  improvementPlan: ["improvementPlan", "improvement_plan", "recommendations"],
  grammarCorrections: ["grammarCorrections", "grammar_corrections", "corrections"],
  vocabularySuggestions: ["vocabularySuggestions", "vocabulary_suggestions", "vocabularyFeedback"],
  improvedVersion: ["improvedVersion", "improved_version", "modelAnswer", "rewrite"],
  disclaimer: ["disclaimer", "scoreDisclaimer", "score_disclaimer"],
} as const;

/**
 * Normalizes current, partial, and legacy database JSON. It never returns unchecked input and it
 * never stringifies arbitrary objects into learner-visible feedback.
 */
export function normalizeWritingEvaluation(
  value: unknown,
  taskType: WritingEvaluationTaskType,
  overallBandFallback?: unknown,
): WritingEvaluationParseResult {
  const root = unwrapEvaluation(value);

  if (!root) {
    const fallbackBand = toBand(overallBandFallback);
    if (fallbackBand === null) {
      return {
        status: "unavailable",
        data: null,
        sourceVersion: null,
        issueCodes: ["invalid_or_empty_root"],
      };
    }

    return {
      status: "partial",
      data: createNormalizedEvaluation({ estimatedBand: fallbackBand }, taskType),
      sourceVersion: null,
      issueCodes: ["criteria_missing_used_overall_band"],
    };
  }

  const sourceVersion = readSourceVersion(root);
  if (typeof sourceVersion === "number" && sourceVersion > WRITING_EVALUATION_SCHEMA_VERSION) {
    return {
      status: "unsupported",
      data: null,
      sourceVersion,
      issueCodes: ["unsupported_schema_version"],
    };
  }

  const direct = writingEvaluationV1Schema.safeParse(root);
  if (direct.success) {
    const isComplete = hasCompleteCriterionScores(direct.data, taskType);
    return {
      status: isComplete ? "valid" : "partial",
      data: direct.data,
      sourceVersion: WRITING_EVALUATION_SCHEMA_VERSION,
      issueCodes: isComplete ? [] : ["criterion_scores_missing"],
    };
  }

  const raw = collectAliasedValues(root);
  const fallbackBand = toBand(overallBandFallback);
  const estimatedBand = toBand(raw.estimatedBand) ?? fallbackBand;
  const normalizedCollections = [
    toStringArray(raw.mainProblems),
    toStringArray(raw.improvementPlan),
    toStringArray(raw.grammarCorrections),
    toStringArray(raw.vocabularySuggestions),
  ];
  const improvedVersion = toText(raw.improvedVersion);

  const hasUsefulData =
    estimatedBand !== null ||
    [
      raw.taskAchievement,
      raw.taskResponse,
      raw.coherenceAndCohesion,
      raw.lexicalResource,
      raw.grammaticalRangeAndAccuracy,
    ].some((item) => toBand(item) !== null) ||
    normalizedCollections.some((items) => items.length > 0) ||
    Boolean(improvedVersion);

  if (!hasUsefulData) {
    return {
      status: "unavailable",
      data: null,
      sourceVersion,
      issueCodes: ["no_recognized_feedback_fields", ...schemaIssueCodes(direct.error)],
    };
  }

  const normalized = createNormalizedEvaluation(
    {
      estimatedBand,
      taskAchievement: toBand(raw.taskAchievement),
      taskResponse: toBand(raw.taskResponse),
      coherenceAndCohesion: toBand(raw.coherenceAndCohesion),
      lexicalResource: toBand(raw.lexicalResource),
      grammaticalRangeAndAccuracy: toBand(raw.grammaticalRangeAndAccuracy),
      mainProblems: normalizedCollections[0],
      improvementPlan: normalizedCollections[1],
      grammarCorrections: normalizedCollections[2],
      vocabularySuggestions: normalizedCollections[3],
      improvedVersion,
      disclaimer: toText(raw.disclaimer) || WRITING_EVALUATION_DISCLAIMER,
    },
    taskType,
  );
  const stored = writingEvaluationV1Schema.safeParse(normalized);

  if (!stored.success) {
    return {
      status: "unavailable",
      data: null,
      sourceVersion,
      issueCodes: ["normalization_failed", ...schemaIssueCodes(stored.error)],
    };
  }

  const isLegacy = sourceVersion === "legacy";
  const isComplete = hasCompleteCriterionScores(stored.data, taskType);

  return {
    status: isLegacy && isComplete ? "legacy" : "partial",
    data: stored.data,
    sourceVersion,
    issueCodes: [
      ...(isLegacy ? ["legacy_shape_normalized"] : ["malformed_v1_normalized"]),
      ...(isComplete ? [] : ["criterion_scores_missing"]),
    ],
  };
}

/** Converts provider output into the only shape that may be persisted. */
export function validateGeneratedWritingEvaluation(
  value: unknown,
  taskType: WritingEvaluationTaskType,
):
  | { success: true; data: WritingEvaluationJson; status: "valid" | "partial" | "legacy" }
  | {
      success: false;
      issueCodes: string[];
    } {
  const normalized = normalizeWritingEvaluation(value, taskType);

  if (
    !normalized.data ||
    (normalized.status !== "valid" &&
      normalized.status !== "partial" &&
      normalized.status !== "legacy")
  ) {
    return {
      success: false,
      issueCodes: normalized.issueCodes.length
        ? normalized.issueCodes
        : ["provider_response_unusable"],
    };
  }

  const stored = writingEvaluationV1Schema.safeParse({
    ...normalized.data,
    disclaimer: WRITING_EVALUATION_DISCLAIMER,
  });
  if (!stored.success) {
    return { success: false, issueCodes: schemaIssueCodes(stored.error) };
  }

  return { success: true, data: stored.data, status: normalized.status };
}

export function validateWritingEvaluationForStorage(value: unknown) {
  return writingEvaluationV1Schema.safeParse(value);
}

export function hasCompleteCriterionScores(
  evaluation: WritingEvaluationJson,
  taskType: WritingEvaluationTaskType,
) {
  return [
    evaluation.estimatedBand,
    taskType === "TASK_1" ? evaluation.taskAchievement : evaluation.taskResponse,
    evaluation.coherenceAndCohesion,
    evaluation.lexicalResource,
    evaluation.grammaticalRangeAndAccuracy,
  ].every((score) => score !== null);
}

export const writingEvaluationResponseJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    schemaVersion: { type: "integer", const: WRITING_EVALUATION_SCHEMA_VERSION },
    estimatedBand: {
      anyOf: [{ type: "number", minimum: 0, maximum: 9, multipleOf: 0.5 }, { type: "null" }],
    },
    taskAchievement: {
      anyOf: [{ type: "number", minimum: 0, maximum: 9, multipleOf: 0.5 }, { type: "null" }],
    },
    taskResponse: {
      anyOf: [{ type: "number", minimum: 0, maximum: 9, multipleOf: 0.5 }, { type: "null" }],
    },
    coherenceAndCohesion: {
      anyOf: [{ type: "number", minimum: 0, maximum: 9, multipleOf: 0.5 }, { type: "null" }],
    },
    lexicalResource: {
      anyOf: [{ type: "number", minimum: 0, maximum: 9, multipleOf: 0.5 }, { type: "null" }],
    },
    grammaticalRangeAndAccuracy: {
      anyOf: [{ type: "number", minimum: 0, maximum: 9, multipleOf: 0.5 }, { type: "null" }],
    },
    mainProblems: { type: "array", items: { type: "string" } },
    improvementPlan: { type: "array", items: { type: "string" } },
    grammarCorrections: { type: "array", items: { type: "string" } },
    vocabularySuggestions: { type: "array", items: { type: "string" } },
    improvedVersion: { type: "string" },
    disclaimer: { type: "string" },
  },
  required: [
    "schemaVersion",
    "estimatedBand",
    "taskAchievement",
    "taskResponse",
    "coherenceAndCohesion",
    "lexicalResource",
    "grammaticalRangeAndAccuracy",
    "mainProblems",
    "improvementPlan",
    "grammarCorrections",
    "vocabularySuggestions",
    "improvedVersion",
    "disclaimer",
  ],
} as const;

function createNormalizedEvaluation(
  input: Partial<Omit<WritingEvaluationJson, "schemaVersion">>,
  taskType: WritingEvaluationTaskType,
): WritingEvaluationJson {
  return {
    schemaVersion: WRITING_EVALUATION_SCHEMA_VERSION,
    estimatedBand: input.estimatedBand ?? null,
    taskAchievement: taskType === "TASK_1" ? (input.taskAchievement ?? null) : null,
    taskResponse: taskType === "TASK_2" ? (input.taskResponse ?? null) : null,
    coherenceAndCohesion: input.coherenceAndCohesion ?? null,
    lexicalResource: input.lexicalResource ?? null,
    grammaticalRangeAndAccuracy: input.grammaticalRangeAndAccuracy ?? null,
    mainProblems: input.mainProblems ?? [],
    improvementPlan: input.improvementPlan ?? [],
    grammarCorrections: input.grammarCorrections ?? [],
    vocabularySuggestions: input.vocabularySuggestions ?? [],
    improvedVersion: input.improvedVersion ?? "",
    disclaimer: input.disclaimer?.trim() || WRITING_EVALUATION_DISCLAIMER,
  };
}

function unwrapEvaluation(value: unknown): UnknownRecord | null {
  if (!isRecord(value)) return null;

  for (const key of ["evaluation", "criteria", "data"]) {
    const nested = value[key];
    if (isRecord(nested) && !containsFeedbackField(value)) {
      return nested;
    }
  }

  return value;
}

function containsFeedbackField(value: UnknownRecord) {
  return Object.values(aliases).some((names) => names.some((name) => name in value));
}

function collectAliasedValues(value: UnknownRecord) {
  return Object.fromEntries(
    Object.entries(aliases).map(([field, names]) => [field, readFirst(value, names)]),
  ) as Record<keyof typeof aliases, unknown>;
}

function readFirst(value: UnknownRecord, names: readonly string[]) {
  for (const name of names) {
    if (name in value) return value[name];
  }
  return undefined;
}

function readSourceVersion(value: UnknownRecord): number | "legacy" {
  const raw = value.schemaVersion ?? value.schema_version ?? value.version;
  if (raw === undefined || raw === null) return "legacy";
  const parsed = typeof raw === "number" ? raw : Number(raw);
  return Number.isInteger(parsed) ? parsed : "legacy";
}

function toBand(value: unknown): number | null {
  const nested = isRecord(value) ? (value.score ?? value.band ?? value.value) : value;
  const number = typeof nested === "number" ? nested : Number(nested);
  if (!Number.isFinite(number) || nested === null || nested === "") return null;
  return Math.min(Math.max(Math.round(number * 2) / 2, 0), 9);
}

function toStringArray(value: unknown): string[] {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];

    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      try {
        return toStringArray(JSON.parse(trimmed));
      } catch {
        return [trimmed];
      }
    }

    return [trimmed];
  }

  if (Array.isArray(value)) {
    return value
      .filter((item): item is string | number | boolean =>
        ["string", "number", "boolean"].includes(typeof item),
      )
      .map((item) => String(item).trim())
      .filter(Boolean);
  }

  if (isRecord(value)) {
    for (const key of ["items", "values", "feedback", "suggestions"]) {
      if (key in value) return toStringArray(value[key]);
    }
  }

  return [];
}

function toText(value: unknown) {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function schemaIssueCodes(error: z.ZodError) {
  return [...new Set(error.issues.map((issue) => `invalid_${issue.path.join("_") || "root"}`))];
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * IELTS rounding: a mean ending in .25 goes up to the half band, .75 up to the next whole band.
 */
export function roundIeltsBand(value: number) {
  return Math.round(value * 2) / 2;
}

export type WritingTaskBandBreakdown = {
  scores: { key: string; short: string; score: number }[];
  mean: number;
  band: number;
};

/** One task's band: the mean of its four criterion bands, rounded the IELTS way. */
export function computeWritingTaskBand(
  evaluation: Pick<
    WritingEvaluationJson,
    | "taskAchievement"
    | "taskResponse"
    | "coherenceAndCohesion"
    | "lexicalResource"
    | "grammaticalRangeAndAccuracy"
  >,
  taskType: WritingEvaluationTaskType,
): WritingTaskBandBreakdown | null {
  const first =
    taskType === "TASK_1"
      ? { key: "taskAchievement", short: "TA", score: evaluation.taskAchievement }
      : { key: "taskResponse", short: "TR", score: evaluation.taskResponse };
  const items = [
    first,
    { key: "coherenceAndCohesion", short: "CC", score: evaluation.coherenceAndCohesion },
    { key: "lexicalResource", short: "LR", score: evaluation.lexicalResource },
    { key: "grammaticalRangeAndAccuracy", short: "GRA", score: evaluation.grammaticalRangeAndAccuracy },
  ];
  if (items.some((item) => item.score === null)) return null;
  const scores = items as { key: string; short: string; score: number }[];
  const mean = scores.reduce((sum, item) => sum + item.score, 0) / scores.length;
  return { scores, mean, band: roundIeltsBand(mean) };
}

/** Writing overall: Task 2 counts twice as much as Task 1. */
export function computeWritingOverallBand(task1Band: number, task2Band: number) {
  return roundIeltsBand((task1Band + task2Band * 2) / 3);
}
