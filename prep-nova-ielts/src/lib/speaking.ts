import {
  AIEvaluation,
  ContentStatus,
  DifficultyLevel,
  Prisma,
  SkillType,
  SubmissionStatus,
  TestType,
  TranscriptSource,
} from "@prisma/client";
import { getDefaultSpeakingTiming, speakingDisclaimer } from "@/constants/speaking";
import { saveSpeakingEvaluationMistakes } from "@/lib/mistakes";
import { prisma } from "@/lib/prisma";
import { getSubscriptionAccess } from "@/lib/subscription";
import type { speakingQuestionSchema } from "@/lib/validations/speaking";
import { z } from "zod";

export type SpeakingQuestionInput = z.infer<typeof speakingQuestionSchema>;

export class SpeakingSubmissionError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
    this.name = "SpeakingSubmissionError";
  }
}

export type SpeakingEvaluationJson = {
  estimatedBand: number;
  fluencyAndCoherence: number;
  lexicalResource: number;
  grammaticalRangeAndAccuracy: number;
  pronunciationEstimate: number;
  answerRelevance: number;
  pauses: string[];
  repetition: string[];
  vocabularyRange: string[];
  strengths: string[];
  mainProblems: string[];
  suggestedBetterAnswer: string;
  nextPracticeRecommendation: string;
  assessmentBasis: string;
  disclaimer: string;
};

type SpeakingEvaluationResult = {
  evaluation: SpeakingEvaluationJson;
  provider: "openai" | "mock";
  model: string;
};

export async function getAdminSpeakingQuestions() {
  return prisma.speakingQuestion.findMany({
    include: {
      section: { include: { test: true } },
      _count: { select: { submissions: true } },
    },
    orderBy: [{ part: "asc" }, { updatedAt: "desc" }],
  });
}

export async function getPublishedSpeakingQuestions(part?: number) {
  return prisma.speakingQuestion.findMany({
    where: {
      ...(part ? { part } : {}),
      status: ContentStatus.PUBLISHED,
      section: {
        skill: SkillType.SPEAKING,
        test: { status: ContentStatus.PUBLISHED },
      },
    },
    include: { section: { include: { test: true } } },
    orderBy: [{ part: "asc" }, { order: "asc" }, { updatedAt: "desc" }],
  });
}

export async function getSpeakingPracticeData(userId: string) {
  const [questions, usage] = await Promise.all([
    getPublishedSpeakingQuestions(),
    getSpeakingAiUsage(userId),
  ]);

  return { questions, usage };
}

export async function getSpeakingSubmissions(userId: string) {
  return prisma.speakingSubmission.findMany({
    where: { userId, status: { not: SubmissionStatus.DRAFT } },
    include: {
      speakingQuestion: { include: { section: { include: { test: true } } } },
      aiEvaluation: true,
    },
    orderBy: [{ submittedAt: "desc" }, { createdAt: "desc" }],
  });
}

export async function getSpeakingSubmission(userId: string, submissionId: string) {
  return prisma.speakingSubmission.findFirst({
    where: { id: submissionId, userId },
    include: {
      speakingQuestion: { include: { section: { include: { test: true } } } },
      aiEvaluation: true,
    },
  });
}

export async function createSpeakingQuestion(input: SpeakingQuestionInput, adminId?: string) {
  const timing = resolveTiming(input);
  const slug = await createUniqueSpeakingSlug(`speaking-part-${input.part}-${input.title}`);

  return prisma.test.create({
    data: {
      title: input.title,
      slug,
      description: input.topic || `IELTS Speaking Part ${input.part} practice`,
      type: TestType.PRACTICE,
      status: input.status,
      durationMinutes: Math.max(
        1,
        Math.ceil((timing.preparationSeconds + timing.answerSeconds) / 60),
      ),
      tags: ["speaking", `part-${input.part}`, input.topic ?? ""].filter(Boolean),
      createdById: adminId,
      sections: {
        create: {
          skill: SkillType.SPEAKING,
          title: input.title,
          instructions: input.prompt,
          order: 1,
          durationMinutes: Math.max(1, Math.ceil(timing.answerSeconds / 60)),
          speakingQuestions: {
            create: {
              title: input.title,
              prompt: input.prompt,
              cuePoints: input.part === 2 ? input.cuePoints : [],
              topic: input.topic,
              part: input.part,
              order: 1,
              difficulty: input.difficulty as DifficultyLevel,
              sampleAnswer: input.sampleAnswer,
              status: input.status,
              preparationSeconds: timing.preparationSeconds,
              answerSeconds: timing.answerSeconds,
            },
          },
        },
      },
    },
    include: { sections: { include: { speakingQuestions: true } } },
  });
}

export async function updateSpeakingQuestion(
  speakingQuestionId: string,
  input: SpeakingQuestionInput,
) {
  const question = await prisma.speakingQuestion.findUnique({
    where: { id: speakingQuestionId },
    include: { section: true },
  });

  if (!question) return null;

  const timing = resolveTiming(input);

  return prisma.$transaction(async (tx) => {
    await tx.test.update({
      where: { id: question.section.testId },
      data: {
        title: input.title,
        description: input.topic || `IELTS Speaking Part ${input.part} practice`,
        status: input.status,
        durationMinutes: Math.max(
          1,
          Math.ceil((timing.preparationSeconds + timing.answerSeconds) / 60),
        ),
        tags: ["speaking", `part-${input.part}`, input.topic ?? ""].filter(Boolean),
      },
    });

    await tx.testSection.update({
      where: { id: question.sectionId },
      data: {
        title: input.title,
        instructions: input.prompt,
        durationMinutes: Math.max(1, Math.ceil(timing.answerSeconds / 60)),
      },
    });

    return tx.speakingQuestion.update({
      where: { id: speakingQuestionId },
      data: {
        title: input.title,
        prompt: input.prompt,
        cuePoints: input.part === 2 ? input.cuePoints : [],
        topic: input.topic,
        part: input.part,
        difficulty: input.difficulty as DifficultyLevel,
        sampleAnswer: input.sampleAnswer,
        status: input.status,
        preparationSeconds: timing.preparationSeconds,
        answerSeconds: timing.answerSeconds,
      },
    });
  });
}

export async function setSpeakingQuestionStatus(speakingQuestionId: string, status: ContentStatus) {
  const question = await prisma.speakingQuestion.findUnique({
    where: { id: speakingQuestionId },
    include: { section: true },
  });

  if (!question) return null;

  return prisma.$transaction(async (tx) => {
    await tx.test.update({ where: { id: question.section.testId }, data: { status } });
    return tx.speakingQuestion.update({ where: { id: speakingQuestionId }, data: { status } });
  });
}

export async function deleteSpeakingQuestion(speakingQuestionId: string) {
  const question = await prisma.speakingQuestion.findUnique({
    where: { id: speakingQuestionId },
    include: { section: true },
  });

  if (!question) return null;
  return prisma.test.delete({ where: { id: question.section.testId } });
}

export async function getSpeakingAiUsage(userId: string) {
  const [access, used] = await Promise.all([
    getSubscriptionAccess(userId),
    prisma.speakingSubmission.count({
      where: {
        userId,
        createdAt: { gte: startOfCurrentMonth() },
        OR: [{ transcriptSource: TranscriptSource.OPENAI }, { aiEvaluation: { isNot: null } }],
      },
    }),
  ]);
  const limit = access.entitlements.speakingAiMonthly;

  return {
    planSlug: access.plan.slug,
    used,
    limit,
    remaining: Math.max(limit - used, 0),
  };
}

export async function saveSpeakingRecording(input: {
  userId: string;
  speakingQuestionId: string;
  submissionId?: string | null;
  audioUrl: string;
  transcript: string;
  transcriptSource: TranscriptSource;
  durationSec?: number | null;
  preparationSec?: number | null;
}) {
  const question = await getAvailableQuestion(input.speakingQuestionId);
  if (!question) throw new SpeakingSubmissionError("Speaking question is not available.", 404);

  if (input.submissionId) {
    const existing = await prisma.speakingSubmission.findFirst({
      where: {
        id: input.submissionId,
        userId: input.userId,
        speakingQuestionId: input.speakingQuestionId,
        status: SubmissionStatus.DRAFT,
      },
    });

    if (!existing) throw new SpeakingSubmissionError("Speaking draft was not found.", 404);

    return prisma.speakingSubmission.update({
      where: { id: existing.id },
      data: {
        audioUrl: input.audioUrl,
        transcript: input.transcript || null,
        transcriptSource: input.transcriptSource,
        durationSec: input.durationSec,
        preparationSec: input.preparationSec,
      },
    });
  }

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${input.userId}), hashtext(${input.speakingQuestionId}))`;
    const existing = await tx.speakingSubmission.findFirst({
      where: {
        userId: input.userId,
        speakingQuestionId: input.speakingQuestionId,
        status: SubmissionStatus.DRAFT,
      },
      orderBy: { updatedAt: "desc" },
    });
    const data = {
      audioUrl: input.audioUrl,
      transcript: input.transcript || null,
      transcriptSource: input.transcriptSource,
      durationSec: input.durationSec,
      preparationSec: input.preparationSec,
    };

    return existing
      ? tx.speakingSubmission.update({ where: { id: existing.id }, data })
      : tx.speakingSubmission.create({
          data: {
            userId: input.userId,
            speakingQuestionId: input.speakingQuestionId,
            ...data,
            status: SubmissionStatus.DRAFT,
          },
        });
  });
}

export function getSpeakingAudioPlaybackUrl(submissionId: string) {
  return `/api/speaking/submissions/${encodeURIComponent(submissionId)}/audio`;
}

export async function submitSpeaking(input: {
  userId: string;
  speakingQuestionId: string;
  submissionId?: string | null;
  audioUrl?: string | null;
  transcript?: string | null;
  durationSec?: number | null;
  preparationSec?: number | null;
}) {
  const question = await getAvailableQuestion(input.speakingQuestionId);
  if (!question) throw new SpeakingSubmissionError("Speaking question is not available.", 404);

  const existing = input.submissionId
    ? await prisma.speakingSubmission.findFirst({
        where: {
          id: input.submissionId,
          userId: input.userId,
          speakingQuestionId: input.speakingQuestionId,
        },
        include: { aiEvaluation: true },
      })
    : null;

  if (input.submissionId && !existing) {
    throw new SpeakingSubmissionError("Speaking submission was not found.", 404);
  }
  if (!existing && input.audioUrl) {
    throw new SpeakingSubmissionError(
      "Upload the recording before submitting this speaking answer.",
    );
  }
  if (
    existing &&
    input.audioUrl &&
    input.audioUrl !== existing.audioUrl &&
    input.audioUrl !== getSpeakingAudioPlaybackUrl(existing.id)
  ) {
    throw new SpeakingSubmissionError("The recording does not belong to this speaking draft.", 403);
  }

  const transcript = input.transcript?.trim() ?? existing?.transcript?.trim() ?? "";
  if (!transcript) {
    throw new SpeakingSubmissionError(
      "Review or enter a transcript before requesting speaking feedback.",
    );
  }

  const audioUrl = existing?.audioUrl ?? null;
  const transcriptChanged =
    Boolean(existing) && transcript !== (existing?.transcript?.trim() ?? "");
  const transcriptSource = transcriptChanged
    ? TranscriptSource.MANUAL
    : (existing?.transcriptSource ??
      (transcript ? TranscriptSource.MANUAL : TranscriptSource.NONE));

  if (existing && existing.status !== SubmissionStatus.DRAFT) {
    if (transcriptChanged) {
      throw new SpeakingSubmissionError(
        "This answer was already submitted and can no longer be changed.",
        409,
      );
    }
    if (existing.aiEvaluation) {
      const submission =
        existing.status === SubmissionStatus.EVALUATED
          ? existing
          : await prisma.speakingSubmission.update({
              where: { id: existing.id },
              data: { status: SubmissionStatus.EVALUATED },
            });
      return {
        submission,
        evaluation: existing.aiEvaluation,
        criteria: parseSpeakingCriteria(existing.aiEvaluation),
        usage: await getSpeakingAiUsage(input.userId),
        limitReached: false,
      };
    }

    const usage = await getSpeakingAiUsage(input.userId);
    if (usage.remaining <= 0) {
      return { submission: existing, evaluation: null, criteria: null, usage, limitReached: true };
    }
    if (Date.now() - existing.updatedAt.getTime() < 90_000) {
      throw new SpeakingSubmissionError(
        "This answer is still being processed. Wait a moment, then open it from Speaking history.",
        409,
      );
    }
  }

  const submission = existing
    ? existing.status === SubmissionStatus.DRAFT
      ? await claimSpeakingDraft(existing.id, {
          userId: input.userId,
          speakingQuestionId: input.speakingQuestionId,
          audioUrl,
          transcript,
          transcriptSource,
          durationSec: input.durationSec ?? existing.durationSec,
          preparationSec: input.preparationSec ?? existing.preparationSec,
        })
      : existing
    : await prisma.speakingSubmission.create({
        data: {
          userId: input.userId,
          speakingQuestionId: input.speakingQuestionId,
          audioUrl,
          transcript: transcript || null,
          transcriptSource,
          durationSec: input.durationSec,
          preparationSec: input.preparationSec,
          status: SubmissionStatus.SUBMITTED,
        },
      });

  if (!submission) {
    throw new SpeakingSubmissionError(
      "This answer is already being submitted. Wait a moment, then open Speaking history.",
      409,
    );
  }

  const usage = await getSpeakingAiUsage(input.userId);
  const transcriptionAlreadyUsedAi = submission.transcriptSource === TranscriptSource.OPENAI;

  if (usage.remaining <= 0 && !transcriptionAlreadyUsedAi) {
    return { submission, evaluation: null, criteria: null, usage, limitReached: true };
  }

  const result = await evaluateSpeakingSubmission({
    part: question.part,
    prompt: question.prompt,
    cuePoints: question.cuePoints,
    topic: question.topic ?? "General",
    sampleAnswer: question.sampleAnswer,
    transcript,
    durationSec: submission.durationSec ?? 0,
    hasAudio: Boolean(audioUrl),
  });
  const evaluation = await saveSpeakingEvaluation({
    userId: input.userId,
    submissionId: submission.id,
    result,
  });
  const evaluatedSubmission = await prisma.speakingSubmission.update({
    where: { id: submission.id },
    data: { status: SubmissionStatus.EVALUATED },
  });

  try {
    await saveSpeakingEvaluationMistakes({
      userId: input.userId,
      submissionId: submission.id,
      speakingQuestionId: question.id,
      part: question.part,
      questionTitle: question.title ?? `Speaking Part ${question.part}`,
      prompt: question.prompt,
      transcript,
      evaluation: result.evaluation,
    });
  } catch (error) {
    console.error("[speaking-evaluation] Feedback saved but review-item creation failed.", {
      submissionId: submission.id,
      errorCode: getSpeakingErrorCode(error),
    });
  }

  return {
    submission: evaluatedSubmission,
    evaluation,
    criteria: result.evaluation,
    usage: await getSpeakingAiUsage(input.userId),
    limitReached: false,
  };
}

async function claimSpeakingDraft(
  submissionId: string,
  input: {
    userId: string;
    speakingQuestionId: string;
    audioUrl: string | null;
    transcript: string;
    transcriptSource: TranscriptSource;
    durationSec: number | null;
    preparationSec: number | null;
  },
) {
  const claimed = await prisma.speakingSubmission.updateMany({
    where: {
      id: submissionId,
      userId: input.userId,
      speakingQuestionId: input.speakingQuestionId,
      status: SubmissionStatus.DRAFT,
    },
    data: {
      audioUrl: input.audioUrl,
      transcript: input.transcript,
      transcriptSource: input.transcriptSource,
      durationSec: input.durationSec,
      preparationSec: input.preparationSec,
      status: SubmissionStatus.SUBMITTED,
      submittedAt: new Date(),
    },
  });
  if (!claimed.count) return null;
  return prisma.speakingSubmission.findUniqueOrThrow({ where: { id: submissionId } });
}

function getSpeakingErrorCode(error: unknown) {
  return error && typeof error === "object" && "code" in error
    ? String(error.code).slice(0, 64)
    : "unknown";
}

export async function transcribeSpeakingAudio(file: File, questionPrompt: string) {
  const model = process.env.OPENAI_TRANSCRIPTION_MODEL || "gpt-4o-mini-transcribe";

  if (!process.env.OPENAI_API_KEY) {
    return {
      transcript: "",
      transcriptSource: TranscriptSource.NONE,
      provider: "mock" as const,
      model: "manual-transcript",
      error: null,
    };
  }

  try {
    const formData = new FormData();
    formData.append("file", file, file.name || "speaking-recording.webm");
    formData.append("model", model);
    formData.append("response_format", "json");
    formData.append("language", "en");
    formData.append(
      "prompt",
      `IELTS speaking practice response. Examiner question: ${questionPrompt.slice(0, 600)}`,
    );

    const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: formData,
      signal: AbortSignal.timeout(60_000),
    });

    if (!response.ok) {
      return {
        transcript: "",
        transcriptSource: TranscriptSource.NONE,
        provider: "mock" as const,
        model: "manual-transcript",
        error: "Automatic transcription was unavailable. You can enter the transcript manually.",
      };
    }

    const body = (await response.json()) as { text?: string };
    const transcript = body.text?.trim() ?? "";

    return {
      transcript,
      transcriptSource: transcript ? TranscriptSource.OPENAI : TranscriptSource.NONE,
      provider: "openai" as const,
      model,
      error: transcript ? null : "No speech was detected. You can enter the transcript manually.",
    };
  } catch {
    return {
      transcript: "",
      transcriptSource: TranscriptSource.NONE,
      provider: "mock" as const,
      model: "manual-transcript",
      error: "Automatic transcription was unavailable. You can enter the transcript manually.",
    };
  }
}

async function evaluateSpeakingSubmission(input: {
  part: number;
  prompt: string;
  cuePoints: string[];
  topic: string;
  sampleAnswer: string | null;
  transcript: string;
  durationSec: number;
  hasAudio: boolean;
}): Promise<SpeakingEvaluationResult> {
  const model = process.env.OPENAI_SPEAKING_MODEL || process.env.OPENAI_MODEL || "gpt-4.1-mini";

  if (!process.env.OPENAI_API_KEY) {
    return { evaluation: createMockSpeakingEvaluation(input), provider: "mock", model: "mock" };
  }

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        store: false,
        input: [
          {
            role: "system",
            content:
              "You are an IELTS Speaking practice feedback assistant. Evaluate only the evidence supplied. Do not claim an official score. Pronunciation must be 0 when no acoustic pronunciation evidence is available. Be concise, specific, and constructive.",
          },
          {
            role: "user",
            content: [
              `Part: ${input.part}`,
              `Topic: ${input.topic}`,
              `Question: ${input.prompt}`,
              `Cue points: ${input.cuePoints.join("; ") || "None"}`,
              `Recorded audio exists: ${input.hasAudio ? "yes" : "no"}`,
              `Speaking duration: ${input.durationSec} seconds`,
              `Transcript: ${input.transcript || "No transcript available"}`,
              "Assess fluency/coherence, lexical resource, grammar, answer relevance, pauses, repetition, and vocabulary range. Explain the evidence limits in assessmentBasis.",
            ].join("\n\n"),
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "ielts_speaking_feedback",
            strict: true,
            schema: speakingEvaluationResponseJsonSchema,
          },
        },
      }),
      signal: AbortSignal.timeout(60_000),
    });

    if (!response.ok) {
      return { evaluation: createMockSpeakingEvaluation(input), provider: "mock", model: "mock" };
    }

    const data = (await response.json()) as {
      output_text?: string;
      output?: Array<{ content?: Array<{ text?: string }> }>;
    };
    const outputText =
      data.output_text ??
      data.output?.flatMap((item) => item.content ?? []).find((item) => item.text)?.text;

    if (!outputText) {
      return { evaluation: createMockSpeakingEvaluation(input), provider: "mock", model: "mock" };
    }

    const parsedEvaluation = speakingEvaluationRuntimeSchema.safeParse(JSON.parse(outputText));
    if (!parsedEvaluation.success) {
      console.warn("[speaking-evaluation] Provider output failed runtime validation.", {
        issueCodes: parsedEvaluation.error.issues.map(
          (issue) => `invalid_${issue.path.join("_") || "root"}`,
        ),
      });
      return { evaluation: createMockSpeakingEvaluation(input), provider: "mock", model: "mock" };
    }

    return {
      evaluation: normalizeSpeakingEvaluation(parsedEvaluation.data),
      provider: "openai",
      model,
    };
  } catch {
    return { evaluation: createMockSpeakingEvaluation(input), provider: "mock", model: "mock" };
  }
}

async function saveSpeakingEvaluation(input: {
  userId: string;
  submissionId: string;
  result: SpeakingEvaluationResult;
}) {
  const data = {
    provider: input.result.provider,
    model: input.result.model,
    overallBand: input.result.evaluation.estimatedBand,
    criteria: toPrismaJson(input.result.evaluation),
    feedback: formatSpeakingFeedback(input.result.evaluation),
  };

  return prisma.aIEvaluation.upsert({
    where: { speakingSubmissionId: input.submissionId },
    update: data,
    create: {
      userId: input.userId,
      speakingSubmissionId: input.submissionId,
      ...data,
    },
  });
}

function createMockSpeakingEvaluation(input: {
  part: number;
  prompt: string;
  sampleAnswer: string | null;
  transcript: string;
  durationSec: number;
  hasAudio: boolean;
}): SpeakingEvaluationJson {
  const words = input.transcript.toLowerCase().match(/[a-z']+/g) ?? [];
  const uniqueWords = new Set(words);
  const wordCount = words.length;
  const uniqueRatio = wordCount ? uniqueWords.size / wordCount : 0;
  const fillerCount = (input.transcript.match(/\b(um|uh|erm|like|you know)\b/gi) ?? []).length;
  const wordsPerMinute = input.durationSec > 0 ? (wordCount / input.durationSec) * 60 : 0;
  const repeatedWords = findRepeatedWords(words);

  let band = wordCount < 8 ? 4 : wordCount < 25 ? 5 : wordCount < 55 ? 5.5 : 6;
  if (uniqueRatio > 0.58 && wordCount >= 40) band += 0.5;
  if (fillerCount > Math.max(3, wordCount * 0.08)) band -= 0.5;
  if (input.part === 2 && input.durationSec > 0 && input.durationSec < 45) band -= 0.5;
  band = clampBand(band);

  const pauses =
    input.durationSec === 0
      ? ["Pause timing is unavailable because no recording duration was supplied."]
      : wordsPerMinute < 75
        ? ["The words-per-minute estimate suggests frequent or extended pauses."]
        : wordsPerMinute > 185
          ? ["The pace appears fast; use short pauses to separate ideas clearly."]
          : ["The estimated pace is within a generally clear practice range."];
  const repetition = repeatedWords.length
    ? repeatedWords.map((item) => `The word '${item.word}' appears ${item.count} times.`)
    : ["No strong single-word repetition pattern was detected in the transcript."];
  const vocabularyRange = [
    wordCount
      ? `${uniqueWords.size} different words were detected across ${wordCount} total words.`
      : "No transcript was available for vocabulary analysis.",
    uniqueRatio > 0.55
      ? "The transcript shows a useful range of vocabulary for this answer length."
      : "Replace repeated general words with more topic-specific language.",
  ];
  const mainProblems = [
    ...(wordCount < 25 ? ["The answer needs more development and supporting detail."] : []),
    ...(fillerCount ? [`Reduce filler expressions; ${fillerCount} were detected.`] : []),
    ...(repeatedWords.length ? ["Rephrase repeated vocabulary and sentence openings."] : []),
  ];

  return normalizeSpeakingEvaluation({
    estimatedBand: band,
    fluencyAndCoherence: clampBand(band - (input.durationSec && wordsPerMinute < 75 ? 0.5 : 0)),
    lexicalResource: clampBand(band + (uniqueRatio > 0.58 ? 0.5 : 0)),
    grammaticalRangeAndAccuracy: band,
    pronunciationEstimate: 0,
    answerRelevance: wordCount ? band : 0,
    pauses,
    repetition,
    vocabularyRange,
    strengths: wordCount
      ? ["The response provides usable evidence for text-based practice feedback."]
      : ["The recording was saved successfully for later review."],
    mainProblems: mainProblems.length
      ? mainProblems
      : ["Develop the answer with a clearer example and a more explicit conclusion."],
    suggestedBetterAnswer:
      input.sampleAnswer ||
      `A stronger response would answer '${input.prompt}' directly, explain one main reason, add a specific personal or real-world example, and finish by linking the example back to the question.`,
    nextPracticeRecommendation:
      input.part === 2
        ? "Practise speaking from four short cue-card notes for 90 to 120 seconds without reading a script."
        : "Record the answer again using a direct opening, two developed ideas, and one specific example.",
    assessmentBasis: input.hasAudio
      ? "Mock mode used the transcript and recording duration. Pronunciation was not acoustically assessed."
      : "Mock mode used transcript-only heuristics. Pauses and pronunciation could not be acoustically assessed.",
    disclaimer: speakingDisclaimer,
  });
}

export function normalizeSpeakingEvaluation(value: unknown): SpeakingEvaluationJson {
  const input =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Partial<SpeakingEvaluationJson>)
      : {};

  return {
    estimatedBand: clampBand(Number(input.estimatedBand) || 0),
    fluencyAndCoherence: clampBand(Number(input.fluencyAndCoherence) || 0),
    lexicalResource: clampBand(Number(input.lexicalResource) || 0),
    grammaticalRangeAndAccuracy: clampBand(Number(input.grammaticalRangeAndAccuracy) || 0),
    pronunciationEstimate: clampBand(Number(input.pronunciationEstimate) || 0),
    answerRelevance: clampBand(Number(input.answerRelevance) || 0),
    pauses: toStringArray(input.pauses),
    repetition: toStringArray(input.repetition),
    vocabularyRange: toStringArray(input.vocabularyRange),
    strengths: toStringArray(input.strengths),
    mainProblems: toStringArray(input.mainProblems),
    suggestedBetterAnswer: safeSpeakingText(input.suggestedBetterAnswer, ""),
    nextPracticeRecommendation: safeSpeakingText(input.nextPracticeRecommendation, ""),
    assessmentBasis: safeSpeakingText(input.assessmentBasis, "Transcript-based practice feedback."),
    disclaimer: speakingDisclaimer,
  };
}

export function parseSpeakingCriteria(
  evaluation: AIEvaluation | null,
): SpeakingEvaluationJson | null {
  if (!evaluation?.criteria) return null;
  return normalizeSpeakingEvaluation(evaluation.criteria);
}

function resolveTiming(input: SpeakingQuestionInput) {
  const defaults = getDefaultSpeakingTiming(input.part);
  return {
    preparationSeconds: input.preparationSeconds ?? defaults.preparationSeconds,
    answerSeconds: input.answerSeconds ?? defaults.answerSeconds,
  };
}

async function getAvailableQuestion(speakingQuestionId: string) {
  return getPublishedSpeakingQuestion(speakingQuestionId);
}

export async function getPublishedSpeakingQuestion(speakingQuestionId: string) {
  return prisma.speakingQuestion.findFirst({
    where: {
      id: speakingQuestionId,
      status: ContentStatus.PUBLISHED,
      section: { skill: SkillType.SPEAKING, test: { status: ContentStatus.PUBLISHED } },
    },
  });
}

async function createUniqueSpeakingSlug(value: string) {
  const base =
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "") || "speaking-question";
  let slug = base;
  let index = 1;

  while (await prisma.test.findUnique({ where: { slug }, select: { id: true } })) {
    index += 1;
    slug = `${base}-${index}`;
  }

  return slug;
}

function findRepeatedWords(words: string[]) {
  const ignored = new Set([
    "the",
    "and",
    "that",
    "this",
    "with",
    "have",
    "from",
    "they",
    "because",
    "about",
    "would",
    "there",
  ]);
  const counts = new Map<string, number>();

  for (const word of words) {
    if (word.length < 4 || ignored.has(word)) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }

  return [...counts.entries()]
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([word, count]) => ({ word, count }));
}

function formatSpeakingFeedback(evaluation: SpeakingEvaluationJson) {
  return [
    `Estimated band: ${evaluation.estimatedBand.toFixed(1)}`,
    `Main problems: ${evaluation.mainProblems.join("; ")}`,
    `Next practice: ${evaluation.nextPracticeRecommendation}`,
    evaluation.disclaimer,
  ].join("\n");
}

function clampBand(value: number) {
  return Math.min(Math.max(Math.round(value * 2) / 2, 0), 9);
}

function toStringArray(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().slice(0, 1000))
    .filter(Boolean)
    .slice(0, 20);
}

function safeSpeakingText(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 12000) : fallback;
}

function toPrismaJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function startOfCurrentMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

const scoreProperty = { type: "number", minimum: 0, maximum: 9 } as const;

const speakingEvaluationResponseJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    estimatedBand: scoreProperty,
    fluencyAndCoherence: scoreProperty,
    lexicalResource: scoreProperty,
    grammaticalRangeAndAccuracy: scoreProperty,
    pronunciationEstimate: scoreProperty,
    answerRelevance: scoreProperty,
    pauses: { type: "array", items: { type: "string" } },
    repetition: { type: "array", items: { type: "string" } },
    vocabularyRange: { type: "array", items: { type: "string" } },
    strengths: { type: "array", items: { type: "string" } },
    mainProblems: { type: "array", items: { type: "string" } },
    suggestedBetterAnswer: { type: "string" },
    nextPracticeRecommendation: { type: "string" },
    assessmentBasis: { type: "string" },
    disclaimer: { type: "string" },
  },
  required: [
    "estimatedBand",
    "fluencyAndCoherence",
    "lexicalResource",
    "grammaticalRangeAndAccuracy",
    "pronunciationEstimate",
    "answerRelevance",
    "pauses",
    "repetition",
    "vocabularyRange",
    "strengths",
    "mainProblems",
    "suggestedBetterAnswer",
    "nextPracticeRecommendation",
    "assessmentBasis",
    "disclaimer",
  ],
} as const;

const speakingScoreSchema = z.number().finite().min(0).max(9);
const speakingFeedbackItemsSchema = z.array(z.string().trim().min(1).max(1000)).max(20);
const speakingEvaluationRuntimeSchema = z
  .object({
    estimatedBand: speakingScoreSchema,
    fluencyAndCoherence: speakingScoreSchema,
    lexicalResource: speakingScoreSchema,
    grammaticalRangeAndAccuracy: speakingScoreSchema,
    pronunciationEstimate: speakingScoreSchema,
    answerRelevance: speakingScoreSchema,
    pauses: speakingFeedbackItemsSchema,
    repetition: speakingFeedbackItemsSchema,
    vocabularyRange: speakingFeedbackItemsSchema,
    strengths: speakingFeedbackItemsSchema,
    mainProblems: speakingFeedbackItemsSchema,
    suggestedBetterAnswer: z.string().trim().min(1).max(12000),
    nextPracticeRecommendation: z.string().trim().min(1).max(4000),
    assessmentBasis: z.string().trim().min(1).max(4000),
    disclaimer: z.string().max(4000),
  })
  .strict();
