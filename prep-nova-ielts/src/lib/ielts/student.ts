import { groupSchema, restrictionSchema, type AuthorDocument } from "./model";
import { publicGroups } from "./validation";
import { documentSchema } from "./model";
import type { PublicQuestion } from "@/components/ielts/group-renderer";
export function studentGroups(value: unknown) {
  const parsed = groupSchema.array().safeParse(value);
  return parsed.success ? publicGroups(parsed.data) : undefined;
}
export function studentFormatting(authoring: unknown, sectionId: string) {
  const doc = documentSchema.safeParse(authoring);
  return doc.success
    ? doc.data.sections.find((s) => s.id === sectionId)?.formatting
    : undefined;
}
export function studentScoring(
  value: unknown,
): Partial<PublicQuestion> | undefined {
  if (
    !value ||
    typeof value !== "object" ||
    !("groupId" in value) ||
    !("number" in value)
  )
    return undefined;
  const metadata = value as {
    groupId: string;
    number: number;
    options?: PublicQuestion["options"];
  };
  return {
    groupId: metadata.groupId,
    number: metadata.number,
    options: metadata.options ?? [],
  };
}
export function scoringMetadata(value: unknown) {
  if (!value || typeof value !== "object" || !("accepted" in value))
    return null;
  const metadata = value as {
    accepted: string[];
    restriction?: unknown;
    kind?: string;
  };
  return {
    ...metadata,
    restriction: restrictionSchema.safeParse(metadata.restriction).data,
  };
}
export function previewTest(doc: AuthorDocument) {
  const sections = doc.sections.map((s, i) => ({
    id: s.id,
    title: s.title,
    content: s.content,
    formatting: s.formatting,
    instructions: [i === 0 ? doc.instructions : "", s.instructions]
      .filter(Boolean)
      .join("\n"),
    order: i + 1,
    groups: publicGroups(s.groups),
    audio: s.audioUrl
      ? {
          title: s.title,
          url: s.audioUrl,
          start: s.audioStart,
          end: s.audioEnd,
        }
      : null,
    questions: s.questions.map((q) => ({
      id: q.id,
      number: q.number,
      groupId: q.groupId,
      prompt: q.prompt,
      questionType:
        s.groups.find((g) => g.id === q.groupId)?.kind ?? "short_answer",
      order: q.number,
      authored: { groupId: q.groupId, number: q.number, options: q.options },
      options: q.options.map((o, oi) => ({
        id: `${q.id}-${oi}`,
        text: o.text,
        order: oi + 1,
      })),
    })),
  }));
  return {
    id: "admin-preview",
    title: doc.title,
    durationMinutes: doc.durationMinutes,
    passages: sections,
    parts: sections,
  };
}
