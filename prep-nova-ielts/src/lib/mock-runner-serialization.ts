import type { getMockTestForRunner } from "@/lib/mock-tests";

type RunnerData = Awaited<ReturnType<typeof getMockTestForRunner>>;

export function serializeMockRunnerTest(test: NonNullable<RunnerData["test"]>) {
  return {
    id: test.id,
    title: test.title,
    description: test.description,
    durationMinutes: test.durationMinutes ?? 165,
    sections: test.sections.map((section) => ({
      id: section.id,
      title: section.title,
      skill: section.skill,
      order: section.order,
      durationMinutes: section.durationMinutes,
      instructions: section.instructions ?? "",
      audio: section.listeningAudio
        ? {
            title: section.listeningAudio.title ?? section.title,
            url: section.listeningAudio.audioUrl,
          }
        : null,
      passages: section.readingPassages.map((passage) => ({
        id: passage.id,
        title: passage.title,
        content: passage.content,
        order: passage.order,
      })),
      questions: section.questions.map((question) => ({
        id: question.id,
        prompt: question.prompt,
        questionType: question.questionType,
        order: question.order,
        options: question.options.map((option) => ({
          id: option.id,
          text: option.text,
          order: option.order,
        })),
      })),
      writingTasks: section.writingTasks.map((task) => ({
        id: task.id,
        title: task.title ?? section.title,
        prompt: task.prompt,
        imageUrl: task.imageUrl,
        wordMin: task.wordMin,
        modelAnswer: task.modelAnswer,
      })),
      speakingQuestions: section.speakingQuestions.map((question) => ({
        id: question.id,
        title: question.title ?? section.title,
        prompt: question.prompt,
        cuePoints: question.cuePoints,
        preparationSeconds: question.preparationSeconds,
        answerSeconds: question.answerSeconds,
      })),
    })),
  };
}

export function serializeMockRunnerAttempt(attempt: NonNullable<RunnerData["attempt"]>) {
  const writing = attempt.writingSubmissions[0] ?? null;
  const speaking = attempt.speakingSubmissions[0] ?? null;

  return {
    id: attempt.id,
    currentSectionIndex: attempt.currentQuestionIndex,
    timeRemainingSec: attempt.timeRemainingSec,
    answers: Object.fromEntries(
      attempt.answers.map((answer) => [
        answer.questionId,
        {
          value: answer.textAnswer ?? "",
          selectedOptionId: answer.selectedOptionId,
          markedForReview: answer.markedForReview,
        },
      ]),
    ),
    writing: writing
      ? {
          taskId: writing.writingTaskId,
          content: writing.content,
          timeSpentSec: writing.timeSpentSec,
        }
      : null,
    speaking: speaking
      ? {
          questionId: speaking.speakingQuestionId,
          transcript: speaking.transcript ?? "",
          audioUrl: speaking.audioUrl,
          durationSec: speaking.durationSec,
          preparationSec: speaking.preparationSec,
        }
      : null,
  };
}
