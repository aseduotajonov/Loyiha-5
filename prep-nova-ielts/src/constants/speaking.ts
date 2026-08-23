export const speakingDisclaimer =
  "This is an estimated AI-generated score for practice purposes only. It is not an official IELTS score.";

export const speakingPartLabels: Record<number, string> = {
  1: "Part 1",
  2: "Part 2",
  3: "Part 3",
};

export const speakingPartDescriptions: Record<number, string> = {
  1: "Personal and general questions",
  2: "Cue card with one minute to prepare",
  3: "Deeper discussion questions",
};

export const speakingDifficultyLabels: Record<string, string> = {
  EASY: "Easy",
  MEDIUM: "Medium",
  HARD: "Hard",
};

export function getDefaultSpeakingTiming(part: number) {
  if (part === 2) {
    return { preparationSeconds: 60, answerSeconds: 120 };
  }

  return { preparationSeconds: 0, answerSeconds: part === 3 ? 120 : 60 };
}
