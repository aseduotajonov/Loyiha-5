import assert from "node:assert/strict";
import test from "node:test";
import { getRemainingAttemptSeconds, normalizeAttemptSeconds } from "./use-attempt-countdown";

test("normalizes invalid and negative attempt durations", () => {
  assert.equal(normalizeAttemptSeconds(Number.NaN), 0);
  assert.equal(normalizeAttemptSeconds(-15), 0);
  assert.equal(normalizeAttemptSeconds(90.9), 90);
});

test("countdown derives remaining time from a wall-clock deadline", () => {
  const deadline = 10_000;
  assert.equal(getRemainingAttemptSeconds(deadline, 5_000), 5);
  assert.equal(getRemainingAttemptSeconds(deadline, 9_001), 1);
  assert.equal(getRemainingAttemptSeconds(deadline, 10_000), 0);
  assert.equal(getRemainingAttemptSeconds(deadline, 25_000), 0);
});
