import assert from "node:assert/strict";
import test from "node:test";
import { onboardingSchema } from "./onboarding";

test("coerces valid onboarding form values and accepts uncertain optional answers", () => {
  const result = onboardingSchema.safeParse({
    currentIeltsLevel: "",
    targetBand: "7.5",
    examDate: "",
    weakestSkill: "",
    studyTimePerDay: "30",
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.targetBand, 7.5);
    assert.equal(result.data.studyTimePerDay, 30);
    assert.equal(result.data.currentIeltsLevel, undefined);
    assert.equal(result.data.examDate, undefined);
    assert.equal(result.data.weakestSkill, undefined);
  }
});

test("accepts onboarding without study time or focus skill", () => {
  const result = onboardingSchema.safeParse({ targetBand: "7.0" });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.studyTimePerDay, undefined);
    assert.equal(result.data.weakestSkill, undefined);
  }
});

test("rejects non-half-band values", () => {
  const result = onboardingSchema.safeParse({
    targetBand: 6.3,
    studyTimePerDay: 30,
  });

  assert.equal(result.success, false);
});

test("rejects impossible calendar dates before database conversion", () => {
  const result = onboardingSchema.safeParse({
    targetBand: 7,
    examDate: "2026-02-31",
    studyTimePerDay: 30,
  });

  assert.equal(result.success, false);
});

test("rejects exam dates in the past and accepts upcoming ones", () => {
  const past = onboardingSchema.safeParse({ targetBand: 7, examDate: "2012-02-05" });
  assert.equal(past.success, false);

  const soon = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const upcoming = onboardingSchema.safeParse({ targetBand: 7, examDate: soon });
  assert.equal(upcoming.success, true);
});
