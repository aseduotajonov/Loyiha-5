export const writingTaskTypeLabels: Record<string, string> = {
  TASK_1: "Writing Task 1",
  TASK_2: "Writing Task 2",
};

export const writingTask1Categories = [
  "Line graph",
  "Bar chart",
  "Pie chart",
  "Table",
  "Map",
  "Process diagram",
  "Mixed charts",
] as const;

export const writingTask2Categories = [
  "Opinion essay",
  "Discussion essay",
  "Advantages/disadvantages",
  "Problem/solution",
  "Two-part question",
] as const;

export const writingDifficultyLabels: Record<string, string> = {
  EASY: "Easy",
  MEDIUM: "Medium",
  HARD: "Hard",
};
