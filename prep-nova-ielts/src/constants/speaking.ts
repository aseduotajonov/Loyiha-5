/**
 * Speaking practice is paused while AI scoring costs are reviewed.
 * While false: /speaking shows a "coming soon" page, practice routes redirect
 * there, speaking items are left out of the practice library, and the
 * recording/submission APIs refuse new work. Set to true to re-enable.
 */
export const SPEAKING_ENABLED = false;

export const speakingComingSoonMessage =
  "Speaking practice is coming soon. We're preparing it for a future update.";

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

/** Drops plan-feature lines that advertise Speaking while it is switched off. */
export function visiblePlanFeatures(features: readonly string[]) {
  return SPEAKING_ENABLED
    ? [...features]
    : features.filter((feature) => !/speaking/i.test(feature));
}
