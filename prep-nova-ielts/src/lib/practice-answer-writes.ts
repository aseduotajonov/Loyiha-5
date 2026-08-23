export type PracticeAnswerInput = {
  value?: string | null;
  selectedOptionId?: string | null;
  markedForReview?: boolean;
};

export type StoredPracticeAnswer = {
  questionId: string;
  textAnswer: string | null;
  selectedOptionId: string | null;
  markedForReview: boolean;
};

export type PracticeAnswerWrite = {
  questionId: string;
  data: {
    textAnswer: string | null;
    selectedOptionId: string | null;
    markedForReview: boolean;
  };
};

export function getChangedPracticeAnswerWrites(
  answers: Record<string, PracticeAnswerInput>,
  optionIdsByQuestion: ReadonlyMap<string, ReadonlySet<string>>,
  storedAnswers: readonly StoredPracticeAnswer[],
): PracticeAnswerWrite[] {
  const storedByQuestion = new Map(
    storedAnswers.map((answer) => [answer.questionId, answer]),
  );

  return Object.entries(answers).flatMap<PracticeAnswerWrite>(
    ([questionId, answer]) => {
      const validOptionIds = optionIdsByQuestion.get(questionId);
      if (!validOptionIds) return [];

      const selectedOptionId =
        answer.selectedOptionId && validOptionIds.has(answer.selectedOptionId)
          ? answer.selectedOptionId
          : null;
      const data = {
        textAnswer: normalizeTextAnswer(answer.value),
        selectedOptionId,
        markedForReview: answer.markedForReview === true,
      };
      const stored = storedByQuestion.get(questionId);

      if (!stored) {
        return data.textAnswer !== null ||
          data.selectedOptionId !== null ||
          data.markedForReview
          ? [{ questionId, data }]
          : [];
      }

      const storedData = {
        textAnswer: normalizeTextAnswer(stored.textAnswer),
        selectedOptionId: stored.selectedOptionId,
        markedForReview: stored.markedForReview,
      };

      return storedData.textAnswer === data.textAnswer &&
        storedData.selectedOptionId === data.selectedOptionId &&
        storedData.markedForReview === data.markedForReview
        ? []
        : [{ questionId, data }];
    },
  );
}

function normalizeTextAnswer(value: string | null | undefined) {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}
