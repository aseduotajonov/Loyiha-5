export const unsupportedRichMediaQuestionTypes = [
  "MAP_LABELLING",
  "DIAGRAM_LABELLING",
  "PLAN_LABELLING",
  "FLOW_CHART_COMPLETION",
] as const;

export type UnsupportedRichMediaQuestionType = (typeof unsupportedRichMediaQuestionTypes)[number];

const unsupportedRichMediaQuestionTypeSet = new Set<string>(unsupportedRichMediaQuestionTypes);

export function isUnsupportedRichMediaQuestionType(
  questionType: string,
): questionType is UnsupportedRichMediaQuestionType {
  return unsupportedRichMediaQuestionTypeSet.has(questionType);
}

export function getUnsupportedRichMediaPublishMessage(questionType?: string) {
  const label = questionType ? questionType.toLowerCase().replaceAll("_", " ") : "This question";

  return `Cannot publish: ${label} requires a verified visual or structured source, which the current editor cannot attach. Keep the test as Draft or choose a supported question type.`;
}

export class QuestionCapabilityError extends Error {
  constructor(questionType?: string) {
    super(getUnsupportedRichMediaPublishMessage(questionType));
    this.name = "QuestionCapabilityError";
  }
}
