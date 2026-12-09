import { Prisma, QuestionType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { kindToDatabase, type AuthorDocument } from "./model";
import { revisionDocument } from "./legacy";
import { validateDocument } from "./validation";

export class AuthoringError extends Error {}
const json = (value: unknown) =>
  JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
export async function saveAuthoring(input: {
  document: AuthorDocument;
  testId?: string;
  updatedAt?: string;
  status: "DRAFT" | "READY" | "PUBLISHED";
  adminId: string;
}) {
  const warnings = validateDocument(input.document);
  if (input.status !== "DRAFT" && warnings.some((w) => w.critical))
    throw new AuthoringError(
      warnings
        .filter((w) => w.critical)
        .map((w) => w.message)
        .slice(0, 8)
        .join(" "),
    );
  return prisma.$transaction(
    async (tx) => {
      const existing = input.testId
        ? await tx.test.findUnique({
            where: { id: input.testId },
            include: { _count: { select: { attempts: true } } },
          })
        : null;
      if (input.testId && !existing)
        throw new AuthoringError("Test no longer exists.");
      if (
        existing &&
        (!input.updatedAt ||
          existing.updatedAt.toISOString() !== input.updatedAt)
      )
        throw new AuthoringError(
          "This test changed in another window. Reopen it before saving.",
        );
      const revision = Boolean(
        existing &&
        (existing._count.attempts ||
          existing.type === "FULL" ||
          existing.type === "DIAGNOSTIC"),
      );
      const doc = revision
        ? revisionDocument(input.document)
        : structuredClone(input.document);
      doc.ready = input.status === "READY" && !warnings.some((w) => w.critical);
      // The first persisted copy of an import is always a draft, regardless of caller status.
      const status =
        revision || (!existing && doc.importJobId)
          ? "DRAFT"
          : input.status === "PUBLISHED"
            ? "PUBLISHED"
            : "DRAFT";
      const data = {
        title: doc.title,
        description: doc.source,
        durationMinutes: doc.durationMinutes,
        status: status as "DRAFT" | "PUBLISHED",
        tags: [
          ...new Set(
            [...(existing?.tags ?? []), doc.module, doc.collection].filter(
              Boolean,
            ),
          ),
        ],
        authoring: json(doc),
        ...(doc.slug?.trim() && !revision
          ? {
              slug: doc.slug
                .toLowerCase()
                .trim()
                .replace(/[^a-z0-9-]+/g, "-"),
            }
          : {}),
      };
      const test =
        existing && !revision
          ? await tx.test.update({ where: { id: existing.id }, data })
          : await tx.test.create({
              data: {
                ...data,
                slug: revision
                  ? `ielts-${crypto.randomUUID()}`
                  : data.slug || `ielts-${crypto.randomUUID()}`,
                type: "SECTION",
                createdById: input.adminId,
              },
            });
      if (existing && !revision)
        await tx.testSection.deleteMany({ where: { testId: test.id } });
      for (let index = 0; index < doc.sections.length; index++) {
        const section = doc.sections[index];
        await tx.testSection.create({
          data: {
            id: section.id,
            testId: test.id,
            skill: doc.module === "listening" ? "LISTENING" : "READING",
            title: section.title,
            instructions: [
              index === 0 ? doc.instructions : "",
              section.instructions,
            ]
              .filter(Boolean)
              .join("\n"),
            durationMinutes: section.durationMinutes,
            order: index + 1,
            questionGroups: json(section.groups),
            ...(doc.module === "listening"
              ? {
                  listeningAudio: {
                    create: {
                      title: section.title,
                      audioUrl: section.audioUrl,
                      durationSec: section.audioDuration
                        ? Math.round(section.audioDuration)
                        : null,
                      startSec: section.audioStart,
                      endSec: section.audioEnd,
                      transcript: section.transcript,
                    },
                  },
                }
              : {
                  readingPassages: {
                    create: {
                      title: section.title,
                      content: section.content,
                      order: 1,
                    },
                  },
                }),
            questions: {
              create: section.questions.map((q, qi) => {
                const group = section.groups.find((g) => g.id === q.groupId);
                return {
                  id: q.id,
                  order:
                    section.questions.filter((item) => item.number === q.number)
                      .length === 1
                      ? q.number
                      : 1000 + qi,
                  prompt: q.prompt,
                  difficulty: q.difficulty ?? "MEDIUM",
                  points: q.points ?? 1,
                  questionType: (group
                    ? kindToDatabase[group.kind]
                    : "SHORT_ANSWER") as QuestionType,
                  correctAnswer: q.answers.join("|"),
                  explanation: q.explanation,
                  scoring: json({
                    groupId: q.groupId,
                    number: q.number,
                    kind: group?.kind,
                    restriction: group?.restriction,
                    accepted: q.answers,
                    source: q.source,
                    options: q.options,
                  }),
                  options: {
                    create: q.options.map((o, oi) => ({
                      text: o.text,
                      order: oi + 1,
                      isCorrect: q.answers.includes(o.label),
                    })),
                  },
                };
              }),
            },
          },
        });
      }
      if (doc.importJobId)
        await tx.importJob.updateMany({
          where: { id: doc.importJobId, ownerId: input.adminId },
          data: {
            testId: test.id,
            status: "completed",
            progress: 100,
            document: json(doc),
            revision: { increment: 1 },
          },
        });
      return {
        testId: test.id,
        updatedAt: test.updatedAt.toISOString(),
        status,
        ready: input.status === "READY" && !warnings.length,
        revision,
        document: doc,
        warnings,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 30000,
    },
  );
}
