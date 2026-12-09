import {
  blankGroup,
  databaseToKind,
  documentSchema,
  newId,
  sectionSchema,
  type AuthorDocument,
} from "./model";

export type LegacyTest = {
  id: string;
  title: string;
  slug?: string;
  description: string | null;
  durationMinutes: number | null;
  status: string;
  tags?: string[];
  authoring?: unknown;
  updatedAt?: Date | string;
  _count?: { attempts: number };
  sections: {
    id: string;
    title: string;
    instructions: string | null;
    order: number;
    durationMinutes?: number | null;
    readingPassages?: { title: string; content: string }[];
    listeningAudio?: {
      audioUrl: string;
      durationSec: number | null;
      startSec?: number | null;
      endSec?: number | null;
      transcript?: string | null;
    } | null;
    questions: {
      id: string;
      order: number;
      prompt: string;
      questionType: string;
      correctAnswer: string | null;
      explanation: string | null;
      difficulty?: string;
      points?: number;
      options: {
        id: string;
        text: string;
        isCorrect: boolean;
        order: number;
      }[];
    }[];
  }[];
};
export function fromLegacy(
  test: LegacyTest,
  module: AuthorDocument["module"],
): AuthorDocument {
  const saved = documentSchema.safeParse(test.authoring);
  if (saved.success) return saved.data;
  return documentSchema.parse({
    version: 1,
    title: test.title,
    slug: test.slug,
    module,
    source: test.description ?? "",
    collection: test.tags?.[0] ?? "",
    durationMinutes: test.durationMinutes ?? (module === "listening" ? 30 : 60),
    expectedQuestions:
      test.sections.reduce((n, s) => n + s.questions.length, 0) || 40,
    sections: test.sections.map((s) => {
      const section = sectionSchema.parse({
        id: s.id,
        durationMinutes: s.durationMinutes,
        transcript: s.listeningAudio?.transcript ?? "",
        title: s.readingPassages?.[0]?.title ?? s.title,
        content: s.readingPassages?.[0]?.content ?? "",
        instructions: s.instructions ?? "",
        audioUrl: s.listeningAudio?.audioUrl ?? "",
        audioDuration: s.listeningAudio?.durationSec,
        audioStart: s.listeningAudio?.startSec ?? 0,
        audioEnd: s.listeningAudio?.endSec ?? null,
      });
      for (const q of s.questions) {
        let group = section.groups.at(-1);
        const kind = databaseToKind(q.questionType);
        if (!group || group.kind !== kind) {
          group = blankGroup(kind);
          group.instructions = s.instructions ?? "";
          section.groups.push(group);
        }
        const options = q.options.map((o, i) => ({
          label: String.fromCharCode(65 + i),
          text: o.text,
        }));
        section.questions.push({
          id: q.id,
          difficulty: q.difficulty as "EASY" | "MEDIUM" | "HARD" | undefined,
          points: q.points,
          number: q.order,
          groupId: group.id,
          prompt: q.prompt,
          answers:
            q.options.length && q.questionType === "MULTIPLE_CHOICE"
              ? q.options.flatMap((o, i) =>
                  o.isCorrect ? [options[i].label] : [],
                )
              : (q.correctAnswer ?? "")
                  .split("|")
                  .filter(Boolean)
                  .map(
                    (answer) =>
                      options.find(
                        (o) =>
                          o.text.trim().toLowerCase() ===
                          answer.trim().toLowerCase(),
                      )?.label ?? answer,
                  ),
          options,
          explanation: q.explanation ?? "",
          review: false,
        });
      }
      return section;
    }),
  });
}
export function revisionDocument(doc: AuthorDocument) {
  const copy = structuredClone(doc);
  for (const section of copy.sections) {
    section.id = newId();
    for (const q of section.questions) q.id = newId();
  }
  return copy;
}
