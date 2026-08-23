import assert from "node:assert/strict";
import test from "node:test";
import {
  getMockAttemptResultRoute,
  getWritingTaskRoute,
} from "./dashboard-routes";

test("Writing draft routes keep the exact task identity", () => {
  const taskOneRoute = getWritingTaskRoute("TASK_1", "task/one?draft");
  assert.equal(taskOneRoute, "/writing/task-1?taskId=task%2Fone%3Fdraft");
  assert.equal(
    new URL(taskOneRoute, "https://prepnova.test").searchParams.get("taskId"),
    "task/one?draft",
  );

  const taskTwoRoute = getWritingTaskRoute("TASK_2", "task two");
  assert.equal(taskTwoRoute, "/writing/task-2?taskId=task%20two");
  assert.equal(
    new URL(taskTwoRoute, "https://prepnova.test").searchParams.get("taskId"),
    "task two",
  );
});

test("mock result routes keep the exact attempt identity", () => {
  const diagnosticRoute = getMockAttemptResultRoute(
    "diagnostic",
    "diagnostic/test",
    "attempt one",
  );
  assert.equal(
    diagnosticRoute,
    "/tests/diagnostic/diagnostic%2Ftest/result?attemptId=attempt%20one",
  );
  assert.equal(
    new URL(diagnosticRoute, "https://prepnova.test").searchParams.get(
      "attemptId",
    ),
    "attempt one",
  );

  const fullMockRoute = getMockAttemptResultRoute(
    "full-mock",
    "full test",
    "attempt/two",
  );
  assert.equal(
    fullMockRoute,
    "/full-mock/full%20test/result?attemptId=attempt%2Ftwo",
  );
  assert.equal(
    new URL(fullMockRoute, "https://prepnova.test").searchParams.get(
      "attemptId",
    ),
    "attempt/two",
  );
});
