import { z } from "zod";

export const questionKinds = [
  "multiple_choice_single",
  "multiple_choice_multiple",
  "true_false_not_given",
  "yes_no_not_given",
  "matching_headings",
  "matching_information",
  "matching_features",
  "matching_paragraphs",
  "matching_sentence_endings",
  "sentence_completion",
  "summary_completion",
  "note_completion",
  "table_completion",
  "form_completion",
  "flowchart_completion",
  "diagram_labelling",
  "map_labelling",
  "plan_labelling",
  "short_answer",
] as const;
export const boxSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  width: z.number().min(0.1).max(100),
  height: z.number().min(0.1).max(100),
});
export const sourceSchema = z.object({
  fileId: z.string(),
  page: z.number().int().min(1),
  box: boxSchema,
  method: z.enum(["text", "ocr"]),
  confidence: z.enum(["high", "medium", "low"]),
});
export const restrictionSchema = z.object({
  maxWords: z.number().int().min(0).max(20).optional(),
  maxNumbers: z.number().int().min(0).max(5).optional(),
  choices: z.number().int().min(1).max(10).optional(),
  orderMatters: z.boolean().default(false),
  text: z.string().max(500).default(""),
});
export type Restriction = z.infer<typeof restrictionSchema>;
export type Source = z.infer<typeof sourceSchema>;
export const blockSchema = z.object({
  id: z.string(),
  text: z.string().max(30000),
  kind: z
    .enum([
      "text",
      "heading",
      "instruction",
      "question",
      "option",
      "answer",
      "unknown",
      "discarded",
    ])
    .default("text"),
  source: sourceSchema,
  fontSize: z.number().optional(),
  fontFamily: z.string().max(200).optional(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  alignment: z.enum(["left", "center", "right"]).optional(),
  column: z.number().int().min(0).max(2).optional(),
});
export type SourceBlock = z.infer<typeof blockSchema>;
const optionSchema = z.object({
  label: z.string().max(20),
  text: z.string().max(3000),
});
const cellSchema = z.object({
  text: z.string().max(10000).default(""),
  rowspan: z.number().int().min(1).max(30).default(1),
  colspan: z.number().int().min(1).max(30).default(1),
  hidden: z.boolean().default(false),
  align: z.enum(["left", "center", "right"]).default("left"),
  bold: z.boolean().default(false),
  image: z.string().max(2000).default(""),
});
export const layoutSchema = z.object({
  type: z
    .enum(["questions", "inline", "table", "flowchart", "diagram"])
    .default("questions"),
  text: z.string().max(50000).default(""),
  rows: z.array(z.array(cellSchema).max(30)).max(100).default([]),
  nodes: z
    .array(z.object({ id: z.string(), text: z.string().max(10000) }))
    .max(100)
    .default([]),
  edges: z
    .array(z.object({ from: z.string(), to: z.string() }))
    .max(200)
    .default([]),
  direction: z.enum(["vertical", "horizontal"]).default("vertical"),
  image: z.string().max(2000).default(""),
  inputs: z
    .array(
      z.object({
        number: z.number().int().min(1).max(200),
        box: boxSchema,
        mode: z.enum(["text", "select"]).default("text"),
      }),
    )
    .max(100)
    .default([]),
});
export type Layout = z.infer<typeof layoutSchema>;
export const groupSchema = z.object({
  id: z.string(),
  kind: z.enum(questionKinds),
  blockIds: z.array(z.string()).max(10000).optional(),
  instructionBlockIds: z.array(z.string()).max(500).optional(),
  range: z.tuple([z.number().int().min(1), z.number().int().min(1)]).optional(),
  confidence: z.enum(["high", "medium", "low"]).optional(),
  confidenceScore: z.number().min(0).max(1).optional(),
  instructions: z.string().max(10000).default(""),
  options: z.array(optionSchema).max(100).default([]),
  restriction: restrictionSchema.default({ orderMatters: false, text: "" }),
  layout: layoutSchema.default({
    type: "questions",
    text: "",
    rows: [],
    nodes: [],
    edges: [],
    direction: "vertical",
    image: "",
    inputs: [],
  }),
  reviewed: z.boolean().default(false),
  source: sourceSchema.optional(),
});
export type Group = z.infer<typeof groupSchema>;
export const questionSchema = z.object({
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).optional(),
  points: z.number().min(0).max(100).optional(),
  id: z.string(),
  blockIds: z.array(z.string()).max(500).optional(),
  number: z.number().int().min(1).max(200),
  groupId: z.string(),
  prompt: z.string().max(20000).default(""),
  answers: z.array(z.string().max(1000)).max(30).default([]),
  options: z.array(optionSchema).max(100).default([]),
  explanation: z.string().max(10000).default(""),
  source: sourceSchema.optional(),
  review: z.boolean().default(false),
  confidence: z.enum(["high", "medium", "low"]).optional(),
  confidenceScore: z.number().min(0).max(1).optional(),
});
export type AuthorQuestion = z.infer<typeof questionSchema>;
export const sectionSchema = z.object({
  confidence: z.enum(["high", "medium", "low"]).optional(),
  confidenceScore: z.number().min(0).max(1).optional(),
  formatting: z
    .array(
      z.object({
        start: z.number().int().min(0),
        end: z.number().int().min(0),
        bold: z.boolean(),
        italic: z.boolean(),
      }),
    )
    .optional(),
  transcript: z.string().max(200000).optional(),
  durationMinutes: z.number().int().min(1).max(180).nullable().optional(),
  id: z.string(),
  title: z.string().max(500),
  content: z.string().max(200000).default(""),
  instructions: z.string().max(10000).default(""),
  audioUrl: z.string().max(2000).default(""),
  audioStart: z.number().min(0).default(0),
  audioEnd: z.number().min(0).nullable().default(null),
  audioDuration: z.number().min(0).nullable().default(null),
  groups: z.array(groupSchema).max(100).default([]),
  questions: z.array(questionSchema).max(200).default([]),
  source: sourceSchema.optional(),
});
export type AuthorSection = z.infer<typeof sectionSchema>;
export const documentSchema = z.object({
  instructions: z.string().max(20000).optional(),
  ready: z.boolean().optional(),
  slug: z.string().max(500).optional(),
  version: z.literal(1),
  title: z.string().max(500),
  module: z.enum(["academic", "general", "listening"]),
  source: z.string().max(2000).default(""),
  collection: z.string().max(200).default(""),
  durationMinutes: z.number().int().min(1).max(180),
  expectedQuestions: z.number().int().min(1).max(200).default(40),
  sections: z.array(sectionSchema).max(20),
  blocks: z.array(blockSchema).max(20000).default([]),
  importJobId: z.string().optional(),
  reviewed: z.boolean().default(false),
});
export type AuthorDocument = z.infer<typeof documentSchema>;
export type ImportWarning = {
  code: string;
  message: string;
  critical: boolean;
  question?: number;
  groupId?: string;
};
export function newId() {
  return globalThis.crypto.randomUUID();
}
export function blankGroup(kind: Group["kind"] = "short_answer"): Group {
  return groupSchema.parse({ id: newId(), kind, reviewed: true });
}
export function blankDocument(
  module: AuthorDocument["module"],
): AuthorDocument {
  return documentSchema.parse({
    version: 1,
    title: "Untitled IELTS test",
    module,
    durationMinutes: module === "listening" ? 30 : 60,
    sections: Array.from(
      { length: module === "listening" ? 4 : 3 },
      (_, i) => ({
        id: newId(),
        title: `${module === "listening" ? "Section" : "Passage"} ${i + 1}`,
        groups: [blankGroup()],
      }),
    ),
  });
}
export const kindToDatabase: Record<Group["kind"], string> = Object.fromEntries(
  questionKinds.map((kind) => [
    kind,
    kind.startsWith("multiple_choice")
      ? "MULTIPLE_CHOICE"
      : kind === "matching_paragraphs"
        ? "MATCHING_INFORMATION"
        : kind === "flowchart_completion"
          ? "FLOW_CHART_COMPLETION"
          : kind.toUpperCase(),
  ]),
) as Record<Group["kind"], string>;
export function databaseToKind(type: string): Group["kind"] {
  return (
    questionKinds.find((kind) => kindToDatabase[kind] === type) ??
    "short_answer"
  );
}
export function safeAssetUrl(url: string) {
  return (
    !url ||
    /^\/uploads\/[a-zA-Z0-9/_.-]+$/.test(url) ||
    /^https:\/\/[^\s<>"']+$/.test(url)
  );
}
