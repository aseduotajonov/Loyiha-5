import assert from "node:assert/strict";
import test from "node:test";
import {
  encodeFullMockPlan,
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
