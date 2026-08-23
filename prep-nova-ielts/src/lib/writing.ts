import {
  AIEvaluation,
  ContentStatus,
  DifficultyLevel,
  Prisma,
  SkillType,
  SubmissionStatus,
  TestType,
  WritingTaskType,
} from "@prisma/client";
import { saveWritingEvaluationMistakes } from "@/lib/mistakes";
import { prisma } from "@/lib/prisma";
import { getSubscriptionAccess } from "@/lib/subscription";
import type { writingTaskSchema } from "@/lib/validations/writing";
import {
  normalizeWritingEvaluation,
  validateGeneratedWritingEvaluation,
  validateWritingEvaluationForStorage,
  WRITING_EVALUATION_DISCLAIMER,
  WRITING_EVALUATION_SCHEMA_VERSION,
  writingEvaluationResponseJsonSchema,
  writingEvaluationV1Schema,
  type WritingEvaluationJson,
  type WritingEvaluationParseResult,
} from "@/lib/writing-evaluation";
import type { z } from "zod";

export type { WritingEvaluationJson } from "@/lib/writing-evaluation";

export type WritingTaskInput = z.infer<typeof writingTaskSchema>;

export class WritingSubmissionError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
    this.name = "WritingSubmissionError";
  }
}

type WritingEvaluationResult = {
  evaluation: WritingEvaluationJson;
  provider: "openai" | "mock";
  model: string;
};

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

export function countWords(content: string) {
  return content.trim().split(/\s+/).filter(Boolean).length;
}

export async function getAdminWritingTasks() {
  return prisma.writingTask.findMany({
    include: {
      section: {
        include: {
          test: true,
        },
      },
      _count: {
        select: { submissions: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getPublishedWritingTasks(taskType?: WritingTaskType) {
  return prisma.writingTask.findMany({
    where: {
      ...(taskType ? { taskType } : {}),
      status: ContentStatus.PUBLISHED,
      section: {
        skill: SkillType.WRITING,
        test: {
          status: ContentStatus.PUBLISHED,
          type: { in: [TestType.SECTION, TestType.PRACTICE] },
        },
      },
    },
    include: {
      section: { include: { test: true } },
    },
    orderBy: [{ taskType: "asc" }, { updatedAt: "desc" }],
  });
}

export async function getWritingWorkspaceData(userId: string, taskType: WritingTaskType) {
  const [tasks, usage] = await Promise.all([
    getPublishedWritingTasks(taskType),
    getWritingAiUsage(userId),
  ]);

  const drafts = tasks.length
    ? await prisma.writingSubmission.findMany({
        where: {
          userId,
          status: SubmissionStatus.DRAFT,
          writingTaskId: { in: tasks.map((task) => task.id) },
        },
        orderBy: { updatedAt: "desc" },
      })
    : [];

  return { tasks, drafts, usage };
}

export async function getWritingSubmissions(userId: string) {
  return prisma.writingSubmission.findMany({
    where: { userId },
    include: {
      writingTask: {
        include: {
          section: {
            include: { test: true },
          },
        },
      },
      aiEvaluation: true,
    },
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
  });
}

export async function getWritingSubmission(userId: string, submissionId: string) {
  return prisma.writingSubmission.findFirst({
    where: { id: submissionId, userId },
    include: {
      writingTask: {
        include: {
          section: {
            include: { test: true },
          },
        },
      },
      aiEvaluation: true,
    },
  });
}

export async function createWritingTask(input: WritingTaskInput, adminId?: string) {
  const slug = await createUniqueWritingSlug(`${input.taskType.toLowerCase()}-${input.title}`);
  const durationMinutes = input.taskType === WritingTaskType.TASK_1 ? 20 : 40;

  return prisma.test.create({
    data: {
      title: input.title,
      slug,
      description: input.topic ?? input.category,
      type: TestType.SECTION,
      status: input.status,
      durationMinutes,
      tags: ["writing", input.category, input.topic ?? ""].filter(Boolean),
      createdById: adminId,
      sections: {
        create: {
          skill: SkillType.WRITING,
          title: input.title,
          instructions: input.prompt,
          order: 1,
          durationMinutes,
          writingTasks: {
            create: {
              taskType: input.taskType,
              title: input.title,
              prompt: input.prompt,
              category: input.category,
              topic: input.topic,
              difficulty: input.difficulty as DifficultyLevel,
              imageUrl: input.imageUrl,
              modelAnswer: input.modelAnswer,
              status: input.status,
              wordMin: input.wordMin ?? (input.taskType === WritingTaskType.TASK_1 ? 150 : 250),
              order: 1,
            },
          },
        },
      },
    },
    include: {
      sections: { include: { writingTasks: true } },
    },
  });
}

export async function updateWritingTask(taskId: string, input: WritingTaskInput) {
  const task = await prisma.writingTask.findUnique({
    where: { id: taskId },
    include: { section: { include: { test: true } } },
  });

  if (!task) return null;

  const durationMinutes = input.taskType === WritingTaskType.TASK_1 ? 20 : 40;

  return prisma.$transaction(async (tx) => {
    await tx.test.update({
      where: { id: task.section.testId },
      data: {
        title: input.title,
        description: input.topic ?? input.category,
        status: input.status,
        durationMinutes,
        tags: ["writing", input.category, input.topic ?? ""].filter(Boolean),
      },
    });

    await tx.testSection.update({
      where: { id: task.sectionId },
      data: {
        title: input.title,
        instructions: input.prompt,
        durationMinutes,
      },
    });

    return tx.writingTask.update({
      where: { id: taskId },
      data: {
        taskType: input.taskType,
        title: input.title,
        prompt: input.prompt,
        category: input.category,
        topic: input.topic,
        difficulty: input.difficulty as DifficultyLevel,
        imageUrl: input.imageUrl,
        modelAnswer: input.modelAnswer,
        status: input.status,
        wordMin: input.wordMin ?? (input.taskType === WritingTaskType.TASK_1 ? 150 : 250),
      },
    });
  });
}

export async function setWritingTaskStatus(taskId: string, status: ContentStatus) {
  const task = await prisma.writingTask.findUnique({
    where: { id: taskId },
    include: { section: true },
  });

  if (!task) return null;

  return prisma.$transaction(async (tx) => {
    await tx.test.update({
      where: { id: task.section.testId },
      data: { status },
    });

    return tx.writingTask.update({
      where: { id: taskId },
      data: { status },
    });
  });
}

export async function deleteWritingTask(taskId: string) {
  const task = await prisma.writingTask.findUnique({
    where: { id: taskId },
    include: { section: true },
  });

  if (!task) return null;

  return prisma.test.delete({ where: { id: task.section.testId } });
}

export async function saveWritingDraft(input: {
  userId: string;
  writingTaskId: string;
  content: string;
  timeSpentSec?: number | null;
}) {
  const task = await findAvailableWritingTask(input.writingTaskId);
  if (!task) throw new WritingSubmissionError("Writing task is not available.");

  const data = {
    content: input.content,
    wordCount: countWords(input.content),
    timeSpentSec: input.timeSpentSec,
    status: SubmissionStatus.DRAFT,
  };

  return prisma.$transaction(async (tx) => {
    // The schema intentionally remains unchanged, so serialize draft creation per user/task
    // to prevent simultaneous autosaves from creating duplicate drafts.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${input.userId}), hashtext(${input.writingTaskId}))`;

    const existing = await tx.writingSubmission.findFirst({
      where: {
        userId: input.userId,
        writingTaskId: input.writingTaskId,
        status: SubmissionStatus.DRAFT,
      },
      orderBy: { updatedAt: "desc" },
    });

    return existing
      ? tx.writingSubmission.update({ where: { id: existing.id }, data })
      : tx.writingSubmission.create({
          data: {
            userId: input.userId,
            writingTaskId: input.writingTaskId,
            ...data,
          },
        });
  });
}

export async function submitWriting(input: {
  userId: string;
  submissionId?: string | null;
  writingTaskId: string;
  content: string;
  timeSpentSec?: number | null;
}) {
  const task = await findAvailableWritingTask(input.writingTaskId);
  if (!task) throw new WritingSubmissionError("Writing task is not available.");

  const wordCount = countWords(input.content);
  const existing = input.submissionId
    ? await prisma.writingSubmission.findFirst({
        where: {
          id: input.submissionId,
          userId: input.userId,
          writingTaskId: input.writingTaskId,
        },
        include: {
          writingTask: { include: { section: { include: { test: true } } } },
          aiEvaluation: true,
        },
      })
    : null;
  if (input.submissionId && !existing) {
    throw new WritingSubmissionError("Writing draft was not found.");
  }

  if (existing && existing.status !== SubmissionStatus.DRAFT) {
    if (existing.content !== input.content) {
      throw new WritingSubmissionError(
        "This response was already submitted and can no longer be changed.",
        409,
      );
    }

    if (existing.aiEvaluation) {
      const submission =
        existing.status === SubmissionStatus.EVALUATED
          ? existing
          : await prisma.writingSubmission.update({
              where: { id: existing.id },
              data: { status: SubmissionStatus.EVALUATED },
              include: { writingTask: { include: { section: { include: { test: true } } } } },
            });
      return {
        submission,
        evaluation: existing.aiEvaluation,
        usage: await getWritingAiUsage(input.userId),
        limitReached: false,
      };
    }

    const usage = await getWritingAiUsage(input.userId);
    if (usage.remaining <= 0) {
      return { submission: existing, evaluation: null, usage, limitReached: true };
    }
    if (Date.now() - existing.updatedAt.getTime() < 90_000) {
      throw new WritingSubmissionError(
        "This response is still being processed. Wait a moment, then open it from Writing history.",
        409,
      );
    }
  }

  const submission = existing
    ? existing.status === SubmissionStatus.DRAFT
      ? await claimWritingDraft(existing.id, input)
      : existing
    : await prisma.writingSubmission.create({
        data: {
          userId: input.userId,
          writingTaskId: input.writingTaskId,
          content: input.content,
          wordCount,
          timeSpentSec: input.timeSpentSec,
          status: SubmissionStatus.SUBMITTED,
        },
        include: { writingTask: { include: { section: { include: { test: true } } } } },
      });

  if (!submission) {
    throw new WritingSubmissionError(
      "This response is already being submitted. Wait a moment, then open Writing history.",
      409,
    );
  }

  const usage = await getWritingAiUsage(input.userId);

  if (usage.remaining <= 0) {
    return { submission, evaluation: null, usage, limitReached: true };
  }

  const evaluationResult = await evaluateWritingSubmission({
    taskType: submission.writingTask.taskType,
    prompt: submission.writingTask.prompt,
    category: submission.writingTask.category ?? "Writing task",
    wordMin: submission.writingTask.wordMin ?? 0,
    content: submission.content,
  });

  const evaluation = await saveWritingEvaluation({
    userId: input.userId,
    submissionId: submission.id,
    result: evaluationResult,
  });

  if (!evaluation) {
    return {
      submission,
      evaluation: null,
      usage: await getWritingAiUsage(input.userId),
      limitReached: false,
    };
  }

  const evaluatedSubmission = await prisma.writingSubmission.update({
    where: { id: submission.id },
    data: { status: SubmissionStatus.EVALUATED },
    include: { writingTask: { include: { section: { include: { test: true } } } } },
  });

  if (evaluationResult.evaluation.estimatedBand !== null) {
    try {
      await saveWritingEvaluationMistakes({
        userId: input.userId,
        submissionId: submission.id,
        writingTaskId: submission.writingTaskId,
        taskType: submission.writingTask.taskType,
        taskTitle: submission.writingTask.title ?? submission.writingTask.section.test.title,
        prompt: submission.writingTask.prompt,
        content: submission.content,
        evaluation: {
          ...evaluationResult.evaluation,
          estimatedBand: evaluationResult.evaluation.estimatedBand,
        },
      });
    } catch (error) {
      console.error("[writing-evaluation] Feedback saved but review-item creation failed.", {
        submissionId: submission.id,
        errorCode: getErrorCode(error),
      });
    }
  }

  return {
    submission: evaluatedSubmission,
    evaluation,
    usage: await getWritingAiUsage(input.userId),
    limitReached: false,
  };
}

async function claimWritingDraft(
  submissionId: string,
  input: {
    userId: string;
    writingTaskId: string;
    content: string;
    timeSpentSec?: number | null;
  },
) {
  const claimed = await prisma.writingSubmission.updateMany({
    where: {
      id: submissionId,
      userId: input.userId,
      writingTaskId: input.writingTaskId,
      status: SubmissionStatus.DRAFT,
    },
    data: {
      content: input.content,
      wordCount: countWords(input.content),
      timeSpentSec: input.timeSpentSec,
      status: SubmissionStatus.SUBMITTED,
      submittedAt: new Date(),
    },
  });

  if (!claimed.count) return null;
  return prisma.writingSubmission.findUniqueOrThrow({
    where: { id: submissionId },
    include: { writingTask: { include: { section: { include: { test: true } } } } },
  });
}

function getErrorCode(error: unknown) {
  return error && typeof error === "object" && "code" in error
    ? String(error.code).slice(0, 64)
    : "unknown";
}

function findAvailableWritingTask(writingTaskId: string) {
  return prisma.writingTask.findFirst({
    where: {
      id: writingTaskId,
      status: ContentStatus.PUBLISHED,
      section: {
        skill: SkillType.WRITING,
        test: { status: ContentStatus.PUBLISHED },
      },
    },
    select: { id: true },
  });
}

export async function getWritingAiUsage(userId: string) {
  const [access, used] = await Promise.all([
    getSubscriptionAccess(userId),
    prisma.aIEvaluation.count({
      where: {
        userId,
        writingSubmissionId: { not: null },
        createdAt: { gte: startOfCurrentMonth() },
      },
    }),
  ]);
  const limit = access.entitlements.writingAiMonthly;

  return {
    planSlug: access.plan.slug,
    used,
    limit,
    remaining: Math.max(limit - used, 0),
  };
}

async function saveWritingEvaluation(input: {
  userId: string;
  submissionId: string;
  result: WritingEvaluationResult;
}) {
  const validation = validateWritingEvaluationForStorage(input.result.evaluation);

  if (!validation.success) {
    console.error("[writing-evaluation] Refused to persist invalid feedback.", {
      submissionId: input.submissionId,
      issueCodes: validation.error.issues.map(
        (issue) => `invalid_${issue.path.join("_") || "root"}`,
      ),
    });
    return null;
  }

  const evaluation = validation.data;
  const data = {
    provider: input.result.provider,
    model: input.result.model,
    overallBand: evaluation.estimatedBand,
    criteria: toPrismaJson(evaluation),
    feedback: formatEvaluationFeedback(evaluation),
  };

  return prisma.aIEvaluation.upsert({
    where: { writingSubmissionId: input.submissionId },
    update: data,
    create: {
      userId: input.userId,
      writingSubmissionId: input.submissionId,
      ...data,
    },
  });
}

async function evaluateWritingSubmission(input: {
  taskType: WritingTaskType;
  prompt: string;
  category: string;
  wordMin: number;
  content: string;
}): Promise<WritingEvaluationResult> {
  const model = process.env.OPENAI_MODEL ?? "gpt-4.1-mini";

  if (!process.env.OPENAI_API_KEY) {
    return { evaluation: createMockWritingEvaluation(input), provider: "mock", model: "mock" };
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
              "You are an IELTS Writing practice feedback assistant. Return feedback matching the supplied JSON schema. Do not claim that an estimated score is official.",
          },
          {
            role: "user",
            content: [
              `Task type: ${input.taskType}`,
              `Category: ${input.category}`,
              `Minimum words: ${input.wordMin}`,
              `Prompt: ${input.prompt}`,
              `Essay: ${input.content}`,
              `Set schemaVersion to ${WRITING_EVALUATION_SCHEMA_VERSION}. Use taskAchievement for Task 1 and taskResponse for Task 2; set the non-applicable score to null. Use null rather than inventing any criterion score that cannot be supported.`,
            ].join("\n\n"),
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "ielts_writing_feedback",
            strict: true,
            schema: writingEvaluationResponseJsonSchema,
          },
        },
      }),
      signal: AbortSignal.timeout(60_000),
    });

    if (!response.ok) {
      logWritingProviderFallback("provider_http_error", {
        taskType: input.taskType,
        model,
        responseStatus: response.status,
      });
      return { evaluation: createMockWritingEvaluation(input), provider: "mock", model: "mock" };
    }

    const data = (await response.json()) as {
      output_text?: string;
      output?: { content?: { text?: string }[] }[];
    };
    const text =
      data.output_text ??
      data.output?.flatMap((item) => item.content ?? []).find((item) => item.text)?.text;

    if (!text) {
      logWritingProviderFallback("provider_output_missing", { taskType: input.taskType, model });
      return { evaluation: createMockWritingEvaluation(input), provider: "mock", model: "mock" };
    }

    const validated = validateGeneratedWritingEvaluation(JSON.parse(text), input.taskType);
    if (!validated.success) {
      logWritingProviderFallback("provider_output_invalid", {
        taskType: input.taskType,
        model,
        issueCodes: validated.issueCodes,
      });
      return { evaluation: createMockWritingEvaluation(input), provider: "mock", model: "mock" };
    }

    if (validated.status !== "valid") {
      console.warn("[writing-evaluation] Provider feedback was safely normalized.", {
        taskType: input.taskType,
        model,
        normalizationStatus: validated.status,
      });
    }

    return { evaluation: validated.data, provider: "openai", model };
  } catch {
    logWritingProviderFallback("provider_request_or_parse_failed", {
      taskType: input.taskType,
      model,
    });
    return { evaluation: createMockWritingEvaluation(input), provider: "mock", model: "mock" };
  }
}

function createMockWritingEvaluation(input: {
  taskType: WritingTaskType;
  wordMin: number;
  content: string;
}): WritingEvaluationJson {
  const words = countWords(input.content);
  const underLength = input.wordMin > 0 && words < input.wordMin;
  const estimatedBand = underLength ? 5.5 : words > input.wordMin + 80 ? 6.5 : 6;

  return writingEvaluationV1Schema.parse({
    schemaVersion: WRITING_EVALUATION_SCHEMA_VERSION,
    estimatedBand,
    taskAchievement: input.taskType === WritingTaskType.TASK_1 ? (underLength ? 5.5 : 6) : null,
    taskResponse: input.taskType === WritingTaskType.TASK_2 ? (underLength ? 5.5 : 6) : null,
    coherenceAndCohesion: 6,
    lexicalResource: 6,
    grammaticalRangeAndAccuracy: 6,
    mainProblems: [
      underLength
        ? "The response is below the recommended IELTS word count."
        : "Ideas are understandable but need more precise development.",
      "Some sentence structures and vocabulary choices are repetitive.",
    ],
    improvementPlan: [
      "Add a clearer overview or thesis before developing details.",
      "Use more specific examples and compare key points directly.",
      "Check grammar accuracy in complex sentences.",
    ],
    grammarCorrections: [
      "Review article use, subject-verb agreement, and punctuation in longer sentences.",
    ],
    vocabularySuggestions: [
      "Use topic-specific verbs and avoid repeating common words such as important, good, and many.",
    ],
    improvedVersion:
      "Mock mode is active. Configure an AI provider to generate a full improved version based on this essay.",
    disclaimer: WRITING_EVALUATION_DISCLAIMER,
  });
}

function formatEvaluationFeedback(evaluation: WritingEvaluationJson) {
  return [
    `Estimated band: ${
      evaluation.estimatedBand === null ? "Not available" : evaluation.estimatedBand.toFixed(1)
    }`,
    `Main problems: ${evaluation.mainProblems.join("; ")}`,
    `Improvement plan: ${evaluation.improvementPlan.join("; ")}`,
    evaluation.disclaimer,
  ].join("\n");
}

function logWritingProviderFallback(reason: string, details: Record<string, unknown>) {
  console.error("[writing-evaluation] Used safe fallback feedback.", { reason, ...details });
}

async function createUniqueWritingSlug(value: string) {
  const base = slugify(value) || "writing-task";
  let slug = base;
  let index = 1;

  while (await prisma.test.findUnique({ where: { slug }, select: { id: true } })) {
    index += 1;
    slug = `${base}-${index}`;
  }

  return slug;
}

function toPrismaJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function startOfCurrentMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

export function parseWritingCriteria(
  evaluation: AIEvaluation | null,
  taskType: WritingTaskType,
): WritingEvaluationParseResult {
  return normalizeWritingEvaluation(
    evaluation?.criteria ?? null,
    taskType,
    evaluation?.overallBand,
  );
}

export function logWritingCriteriaDiagnostic(input: {
  submissionId: string;
  evaluationId: string;
  result: WritingEvaluationParseResult;
}) {
  if (input.result.status === "valid") return;

  console.warn("[writing-evaluation] Stored feedback required recovery handling.", {
    submissionId: input.submissionId,
    evaluationId: input.evaluationId,
    status: input.result.status,
    sourceVersion: input.result.sourceVersion,
    issueCodes: input.result.issueCodes,
  });
}
