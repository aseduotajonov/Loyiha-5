export type WritingTaskType = "TASK_1" | "TASK_2";

export function getWritingTaskRoute(taskType: WritingTaskType, taskId: string) {
  const pathname =
    taskType === "TASK_1" ? "/writing/task-1" : "/writing/task-2";
  return `${pathname}?taskId=${encodeURIComponent(taskId)}`;
}

export function getMockAttemptResultRoute(
  kind: "diagnostic" | "full-mock",
  testId: string,
  attemptId: string,
) {
  const pathname =
    kind === "diagnostic"
      ? `/tests/diagnostic/${encodeURIComponent(testId)}/result`
      : `/full-mock/${encodeURIComponent(testId)}/result`;
  return `${pathname}?attemptId=${encodeURIComponent(attemptId)}`;
}
