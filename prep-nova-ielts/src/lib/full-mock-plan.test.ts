import assert from "node:assert/strict";
import test from "node:test";
import {
  encodeFullMockPlan,
  fullMockHeadlineBand,
  fullMockOverviewHref,
  parseFullMockScope,
  planScope,
  openFullMockPlan,
  sealFullMockPlan,
  type FullMockPlan,
} from "@/lib/full-mock-plan";

const plan: FullMockPlan = {
  createdAt: 1_700_000_000_000,
  steps: [
    { key: "L1", id: "listening-test-1" },
    { key: "R1", id: "reading-test-1" },
  ],
};

test("a sealed full mock plan opens for the learner it was issued to", () => {
  const sealed = sealFullMockPlan(plan, "user-a");
  assert.deepEqual(openFullMockPlan(sealed, "user-a"), plan);
});

test("a sealed plan is refused for another learner", () => {
  const sealed = sealFullMockPlan(plan, "user-a");
  assert.equal(openFullMockPlan(sealed, "user-b"), null);
});

test("an edited or unsigned plan is refused", () => {
  const sealed = sealFullMockPlan(plan, "user-a");
  const signature = sealed.slice(sealed.lastIndexOf(".") + 1);
  const forged = encodeFullMockPlan({
    ...plan,
    steps: [{ key: "L1", id: "some-other-test" }],
  });
  assert.equal(openFullMockPlan(`${forged}.${signature}`, "user-a"), null);
  assert.equal(openFullMockPlan(encodeFullMockPlan(plan), "user-a"), null);
  assert.equal(openFullMockPlan("", "user-a"), null);
});

test("a mock's kind is read from its steps", () => {
  const steps = (...keys: string[]) => keys.map((key) => ({ key }));
  assert.equal(planScope(steps("L1", "L2", "L3", "L4")), "LISTENING");
  assert.equal(planScope(steps("R1", "R2", "R3")), "READING");
  assert.equal(planScope(steps("L1", "R1", "W1", "W2")), "FULL");
  assert.equal(planScope([]), "FULL");
});

test("the mock page's ?type= picks the kind of mock", () => {
  assert.equal(parseFullMockScope("listening"), "LISTENING");
  assert.equal(parseFullMockScope("reading"), "READING");
  assert.equal(parseFullMockScope("writing"), "FULL");
  assert.equal(parseFullMockScope(undefined), "FULL");
  assert.equal(fullMockOverviewHref("LISTENING"), "/full-mock?type=listening");
  assert.equal(fullMockOverviewHref("FULL"), "/full-mock");
});

test("a one-section mock is reported by its section band", () => {
  const bands = { listening: 6.5, reading: 7, overall: null };
  assert.equal(fullMockHeadlineBand("LISTENING", bands), 6.5);
  assert.equal(fullMockHeadlineBand("READING", bands), 7);
  assert.equal(fullMockHeadlineBand("FULL", bands), null);
});
