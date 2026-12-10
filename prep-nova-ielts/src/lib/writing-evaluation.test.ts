import assert from "node:assert/strict";
import test from "node:test";
import {
  computeWritingOverallBand,
  computeWritingTaskBand,
  roundIeltsBand,
  normalizeWritingEvaluation,
  validateGeneratedWritingEvaluation,
  WRITING_EVALUATION_DISCLAIMER,
} from "./writing-evaluation";

const validV1 = {
  schemaVersion: 1,
  estimatedBand: 6.5,
  taskAchievement: null,
  taskResponse: 6.5,
  coherenceAndCohesion: 6,
  lexicalResource: 7,
  grammaticalRangeAndAccuracy: 6,
  mainProblems: ["Develop the second example."],
  improvementPlan: ["Add one specific supporting detail."],
  grammarCorrections: [],
  vocabularySuggestions: ["Use a more precise reporting verb."],
  improvedVersion: "A concise improved response.",
  disclaimer: WRITING_EVALUATION_DISCLAIMER,
};

test("keeps a valid version 1 result intact", () => {
  const result = normalizeWritingEvaluation(validV1, "TASK_2");

  assert.equal(result.status, "valid");
  assert.deepEqual(result.data, validV1);
  assert.deepEqual(result.issueCodes, []);
});

test("retains a valid partial version 1 result with safe empty collections", () => {
  const result = normalizeWritingEvaluation(
    {
      ...validV1,
      estimatedBand: null,
      taskResponse: null,
      coherenceAndCohesion: null,
      mainProblems: [],
    },
    "TASK_2",
  );

  assert.equal(result.status, "partial");
  assert.equal(result.data?.estimatedBand, null);
  assert.deepEqual(result.data?.mainProblems, []);
});

test("normalizes a complete unversioned legacy result", () => {
  const legacy = Object.fromEntries(
    Object.entries(validV1).filter(([key]) => key !== "schemaVersion"),
  );
  const result = normalizeWritingEvaluation(legacy, "TASK_2");

  assert.equal(result.status, "legacy");
  assert.equal(result.data?.schemaVersion, 1);
  assert.deepEqual(result.data?.mainProblems, validV1.mainProblems);
});

test("normalizes legacy aliases, numeric strings, and non-array collections", () => {
  const result = normalizeWritingEvaluation(
    {
      estimated_band: "6.4",
      task_achievement: "6",
      coherence: { score: 5.6 },
      lexical: 6.5,
      grammar: "7",
      main_problems: "Clarify the overview.",
      improvement_plan: '["Compare the two main trends."]',
      corrections: { items: ["Check article use.", null, { raw: "private" }] },
      vocabularyFeedback: ["Use 'declined' instead of 'went down'."],
      rewrite: "A safer normalized rewrite.",
    },
    "TASK_1",
  );

  assert.equal(result.status, "legacy");
  assert.equal(result.data?.estimatedBand, 6.5);
  assert.equal(result.data?.coherenceAndCohesion, 5.5);
  assert.deepEqual(result.data?.mainProblems, ["Clarify the overview."]);
  assert.deepEqual(result.data?.improvementPlan, ["Compare the two main trends."]);
  assert.deepEqual(result.data?.grammarCorrections, ["Check article use."]);
});

test("normalizes the observed legacy shape that previously crashed FeedbackList", () => {
  const result = normalizeWritingEvaluation(
    {
      estimatedBand: 6,
      taskResponse: 6,
      coherenceAndCohesion: 6,
      lexicalResource: 6,
      grammaticalRangeAndAccuracy: 6,
      mainProblems: ["Develop the argument."],
      improvementPlan: "Add a specific example.",
      disclaimer: WRITING_EVALUATION_DISCLAIMER,
    },
    "TASK_2",
  );

  assert.equal(result.status, "legacy");
  assert.deepEqual(result.data?.improvementPlan, ["Add a specific example."]);
  assert.deepEqual(result.data?.grammarCorrections, []);
  assert.deepEqual(result.data?.vocabularySuggestions, []);
});

test("preserves text-only partial feedback without inventing scores", () => {
  const result = normalizeWritingEvaluation(
    {
      mainProblems: "The conclusion repeats the introduction.",
      improvementPlan: ["Synthesize the main ideas instead."],
    },
    "TASK_2",
  );

  assert.equal(result.status, "partial");
  assert.equal(result.data?.estimatedBand, null);
  assert.deepEqual(result.data?.mainProblems, ["The conclusion repeats the introduction."]);
});

test("uses the database overall band when legacy criteria are missing", () => {
  const result = normalizeWritingEvaluation(null, "TASK_2", 6.5);

  assert.equal(result.status, "partial");
  assert.equal(result.data?.estimatedBand, 6.5);
  assert.deepEqual(result.data?.mainProblems, []);
});

test("returns unavailable for empty and invalid result roots", () => {
  for (const fixture of [{}, [], "not-json-feedback", null, undefined]) {
    const result = normalizeWritingEvaluation(fixture, "TASK_2");
    assert.equal(result.status, "unavailable");
    assert.equal(result.data, null);
  }
});

test("does not guess how to render a future schema version", () => {
  const result = normalizeWritingEvaluation({ ...validV1, schemaVersion: 99 }, "TASK_2");

  assert.equal(result.status, "unsupported");
  assert.equal(result.data, null);
  assert.deepEqual(result.issueCodes, ["unsupported_schema_version"]);
});

test("validates provider output after safe normalization", () => {
  const partial = validateGeneratedWritingEvaluation(
    {
      estimatedBand: "6.5",
      mainProblems: "Use a clearer topic sentence.",
    },
    "TASK_2",
  );
  const invalid = validateGeneratedWritingEvaluation({ arbitrary: "shape" }, "TASK_2");

  assert.equal(partial.success, true);
  if (partial.success) {
    assert.equal(partial.status, "partial");
    assert.equal(partial.data.schemaVersion, 1);
    assert.deepEqual(partial.data.mainProblems, ["Use a clearer topic sentence."]);
  }
  assert.equal(invalid.success, false);
});

test("IELTS rounding sends .25 up to .5 and .75 up to the next band", () => {
  assert.equal(roundIeltsBand(6.25), 6.5);
  assert.equal(roundIeltsBand(6.75), 7);
  assert.equal(roundIeltsBand(6.1), 6);
  assert.equal(roundIeltsBand(6.6), 6.5);
});

test("a task band is the rounded mean of its four criteria", () => {
  const scores = {
    taskAchievement: null,
    taskResponse: 7,
    coherenceAndCohesion: 6,
    lexicalResource: 6,
    grammaticalRangeAndAccuracy: 6,
  };
  const result = computeWritingTaskBand(scores, "TASK_2");
  assert.equal(result?.mean, 6.25);
  assert.equal(result?.band, 6.5);
  assert.equal(computeWritingTaskBand(scores, "TASK_1"), null);
});

test("Writing overall weights Task 2 twice as much as Task 1", () => {
  assert.equal(computeWritingOverallBand(6, 7), 6.5); // 20 / 3 = 6.67
  assert.equal(computeWritingOverallBand(7, 6), 6.5); // 19 / 3 = 6.33
  assert.equal(computeWritingOverallBand(5, 6.5), 6); // 18 / 3 = 6
});
