import { detectRestriction } from "./answers";
import {
  blankGroup,
  documentSchema,
  newId,
  sectionSchema,
  type AuthorDocument,
  type AuthorQuestion,
  type AuthorSection,
  type Group,
  type SourceBlock,
} from "./model";

export function detectQuestionRange(text: string) {
  const match = text.match(/Questions?\s+(\d{1,3})\s*[-–—]\s*(\d{1,3})/i);
  if (!match) return null;
  const start = Number(match[1]),
    end = Number(match[2]);
  return start > 0 && end >= start && end - start < 50
    ? ([start, end] as const)
    : null;
}

export function classifyQuestion(text: string): Group["kind"] | null {
  const patterns: [RegExp, Group["kind"]][] = [
    [/\bTRUE\b[\s\S]*\bFALSE\b[\s\S]*\bNOT GIVEN\b/i, "true_false_not_given"],
    [/\bYES\b[\s\S]*\bNO\b[\s\S]*\bNOT GIVEN\b/i, "yes_no_not_given"],
    [/\bheadings?\b/i, "matching_headings"],
    [
      /sentence endings?|endings? of the sentences/i,
      "matching_sentence_endings",
    ],
    [
      /which paragraph.*(contain|information)|match.*information.*paragraph/i,
      "matching_information",
    ],
    [/match.*paragraph/i, "matching_paragraphs"],
    [
      /match.*(features|people|person|researchers|names)|which (person|researcher)/i,
      "matching_features",
    ],
    [/flow[ -]?chart/i, "flowchart_completion"],
    [/\bmap\b.*(label|below)|label.*\bmap\b/i, "map_labelling"],
    [/\bplan\b.*(label|below)|label.*\bplan\b/i, "plan_labelling"],
    [/diagram.*(label|below)|label.*diagram/i, "diagram_labelling"],
    [/complete.*table|table.*completion/i, "table_completion"],
    [/complete.*form|form.*completion/i, "form_completion"],
    [/complete.*notes?|notes?.*completion/i, "note_completion"],
    [/complete.*summary|summary.*completion/i, "summary_completion"],
    [/complete.*sentences?|sentence completion/i, "sentence_completion"],
    [
      /choose\s+(two|three|four|five|\d+)\s+(letters|answers)/i,
      "multiple_choice_multiple",
    ],
    [
      /choose.*(correct letter|correct answer)|multiple.choice/i,
      "multiple_choice_single",
    ],
    [/answer.*questions|short answers/i, "short_answer"],
  ];
  return patterns.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

export function removePageFurniture(blocks: SourceBlock[]) {
  const pages = new Set(blocks.map((block) => block.source.page)).size;
  const occurrences = new Map<string, Set<number>>();
  for (const block of blocks) {
    if (block.source.box.y >= 7 && block.source.box.y <= 93) continue;
    const key = block.text.trim().replace(/\d+/g, "#");
    const set = occurrences.get(key) ?? new Set<number>();
    set.add(block.source.page);
    occurrences.set(key, set);
  }
  return blocks.map((block) => {
    const edge = block.source.box.y < 7 || block.source.box.y > 93;
    const repeated =
      edge &&
      pages > 1 &&
      (occurrences.get(block.text.trim().replace(/\d+/g, "#"))?.size ?? 0) >=
        Math.max(2, Math.ceil(pages * 0.6));
    const furniture =
      (/^\d+$/.test(block.text.trim()) && block.source.box.y > 90) ||
      (repeated && !/passage|section|questions/i.test(block.text));
    // Retain the text and location for review if this heuristic is wrong.
    return furniture && block.kind === "text"
      ? { ...block, kind: "discarded" as const }
      : { ...block };
  });
}

export function parseAnswerKey(blocks: SourceBlock[], explicit = false) {
  const answers = new Map<number, string[]>();
  let active = explicit;
  for (const block of blocks) {
    if (block.kind === "discarded") continue;
    if (block.kind === "answer") active = true;
    if (/^(answer\s*key|answers|solutions)\b/i.test(block.text.trim())) {
      active = true;
      continue;
    }
    if (!active) continue;
    for (const line of block.text.split(/\n/)) {
      const match = line.trim().match(/^(\d{1,3})\s*[.)\-:]?\s+(.+)$/);
      if (match)
        answers.set(
          Number(match[1]),
          match[2].split(/\s*\|\s*|\s+OR\s+/i).map((answer) => answer.trim()),
        );
    }
  }
  return answers;
}

const instructionStart =
  /^(choose|write|complete|match|label|answer|use|select|look at|which paragraph|do the following|you should|no more than|one word|two words|three words|true\s*[,/]\s*false|yes\s*[,/]\s*no)\b/i;
const completionKinds =
  /summary_completion|note_completion|form_completion|sentence_completion/;
const matchingKinds = /matching_/;
const blankPattern = /\b(\d{1,3})\s*(?:_{2,}|\.{3,}|…+|[-–—]{3,})/g;

function numberedQuestions(text: string, range: readonly [number, number]) {
  const standalone = text.match(/^(\d{1,3})$/);
  if (standalone) {
    const number = Number(standalone[1]);
    return number >= range[0] && number <= range[1] ? [number] : [];
  }
  const inline = [...text.matchAll(blankPattern)]
    .map((match) => Number(match[1]))
    .filter((number) => number >= range[0] && number <= range[1]);
  if (inline.length) return [...new Set(inline)];
  const start = text.match(/^(\d{1,3})(?:[.)]\s*|\s+)(.*)$/);
  if (!start) return [];
  const number = Number(start[1]);
  return number >= range[0] && number <= range[1] ? [number] : [];
}

function toBlank(text: string, range: readonly [number, number]) {
  if (/^\d{1,3}$/.test(text.trim())) {
    const number = Number(text.trim());
    if (number >= range[0] && number <= range[1]) return `[[${number}]]`;
  }
  let result = text.replace(blankPattern, (match, value: string) => {
    const number = Number(value);
    return number >= range[0] && number <= range[1] ? `[[${number}]]` : match;
  });
  const start = result.match(/^(\d{1,3})(?:[.)]\s*|\s+)(.*)$/);
  if (start) {
    const number = Number(start[1]);
    if (
      number >= range[0] &&
      number <= range[1] &&
      !result.includes(`[[${number}]]`)
    ) {
      const rest = start[2];
      const replaced = rest.replace(
        /_{2,}|\.{3,}|…+|[-–—]{3,}/,
        `[[${number}]]`,
      );
      result = replaced === rest ? `${rest} [[${number}]]` : replaced;
    }
  }
  return result;
}

function parseGroup(
  section: AuthorSection,
  group: Group,
  blocks: SourceBlock[],
) {
  const range = group.range;
  if (!range) return;
  const content: SourceBlock[] = [];
  const questions = new Map<number, AuthorQuestion>();
  let current: AuthorQuestion | undefined;
  let lastOption: { label: string; text: string } | undefined;
  let seenQuestion = false;
  const introductory = blocks
    .slice(0, 12)
    .map((block) => block.text)
    .join("\n");
  const inferred = classifyQuestion(`${group.instructions}\n${introductory}`);
  if (inferred) group.kind = inferred;
  group.confidence = inferred ? "medium" : "low";
  group.confidenceScore = inferred ? 0.72 : 0.3;
  const sharedOptions =
    matchingKinds.test(group.kind) ||
    (group.kind === "summary_completion" &&
      /list of words|word list|following words/i.test(introductory));
  for (const block of blocks) {
    const text = block.text.trim();
    if (!text) continue;
    (group.blockIds ??= []).push(block.id);
    if (
      block.kind === "instruction" ||
      (instructionStart.test(text) && !seenQuestion)
    ) {
      group.instructions += `\n${block.text}`;
      (group.instructionBlockIds ??= []).push(block.id);
      block.kind = "instruction";
      lastOption = undefined;
      continue;
    }
    const option = text.match(/^([A-Z]|[ivxlcdm]+)[.)]?\s+(.+)$/);
    if (
      option &&
      (sharedOptions || current || /letters/i.test(group.instructions))
    ) {
      const target =
        sharedOptions || !current ? group.options : current.options;
      const item = { label: option[1], text: option[2] };
      target.push(item);
      if (!sharedOptions && current) (current.blockIds ??= []).push(block.id);
      lastOption = item;
      block.kind = "option";
      continue;
    }
    const numbers = numberedQuestions(text, range);
    if (numbers.length) {
      seenQuestion = true;
      lastOption = undefined;
      for (const number of numbers) {
        let question = questions.get(number);
        if (!question) {
          const prompt =
            numbers.length > 1
              ? text
              : /^\d{1,3}$/.test(text)
                ? ""
                : text.replace(/^\d{1,3}(?:[.)]\s*|\s+)/, "");
          question = {
            id: newId(),
            blockIds: [block.id],
            number,
            groupId: group.id,
            prompt,
            answers: [],
            options: [],
            explanation: "",
            source: block.source,
            review: !inferred || block.source.confidence === "low",
            confidence:
              !inferred || block.source.confidence === "low" ? "low" : "medium",
            confidenceScore: !inferred
              ? 0.35
              : block.source.confidence === "low"
                ? 0.45
                : 0.8,
          };
          questions.set(number, question);
          section.questions.push(question);
        } else {
          (question.blockIds ??= []).push(block.id);
          question.review = true;
          question.confidence = "low";
          question.confidenceScore = 0.25;
        }
        current = question;
      }
      block.kind = "question";
      content.push(block);
      continue;
    }
    if (
      lastOption &&
      current &&
      !instructionStart.test(text) &&
      (block.source.box.x > (current.source?.box.x ?? 0) + 2 ||
        /^[a-z(]/.test(text))
    ) {
      lastOption.text += ` ${text}`;
      (current.blockIds ??= []).push(block.id);
      block.kind = "option";
      continue;
    }
    lastOption = undefined;
    if (instructionStart.test(text) && !/\?$/.test(text)) {
      group.instructions += `\n${block.text}`;
      (group.instructionBlockIds ??= []).push(block.id);
      block.kind = "instruction";
    } else if (
      current &&
      !completionKinds.test(group.kind) &&
      group.kind !== "table_completion" &&
      group.kind !== "flowchart_completion"
    ) {
      current.prompt += `\n${block.text}`;
      (current.blockIds ??= []).push(block.id);
      content.push(block);
    } else {
      content.push(block);
    }
  }
  group.restriction = detectRestriction(group.instructions);
  if (completionKinds.test(group.kind)) {
    group.layout.type = "inline";
    group.layout.text = content
      .map((block) => toBlank(block.text, range))
      .join("\n");
  } else if (group.kind === "table_completion") {
    group.layout.type = "table";
    group.layout.rows = content.map((block) =>
      block.text.split(/\t| {3,}/).map((text) => ({
        text: toBlank(text, range),
        rowspan: 1,
        colspan: 1,
        hidden: false,
        align: "left" as const,
        bold: !!block.bold,
        image: "",
      })),
    );
  } else if (group.kind === "flowchart_completion") {
    group.layout.type = "flowchart";
    group.layout.nodes = content.map((block) => ({
      id: newId(),
      text: toBlank(block.text, range),
    }));
    group.layout.edges = group.layout.nodes.slice(1).map((node, index) => ({
      from: group.layout.nodes[index].id,
      to: node.id,
    }));
  } else if (/labelling/.test(group.kind)) {
    group.layout.type = "diagram";
    group.layout.inputs = [...questions.values()].map((question) => ({
      number: question.number,
      mode: "text" as const,
      box: {
        x: 10,
        y: 10 + (question.number - range[0]) * 8,
        width: 20,
        height: 6,
      },
    }));
    group.confidence = "low";
    group.confidenceScore = 0.4;
  }
  for (const block of content)
    if (block.kind === "text") {
      if (!inferred) block.kind = "unknown";
      if (block.source.confidence === "low" || !inferred)
        group.confidence = "low";
      if (block.source.confidence === "low")
        group.confidenceScore = Math.min(group.confidenceScore ?? 1, 0.45);
    }
}

export function parseIeltsBlocks(
  input: SourceBlock[],
  metadata: {
    title: string;
    module: AuthorDocument["module"];
    source?: string;
    collection?: string;
    importJobId?: string;
  },
  answerBlocks: SourceBlock[] = [],
): AuthorDocument {
  const blocks = removePageFurniture(input);
  const doc = documentSchema.parse({
    version: 1,
    ...metadata,
    durationMinutes: metadata.module === "listening" ? 30 : 60,
    sections: [],
    blocks: [],
  });
  let section: AuthorSection | null = null;
  let group: Group | null = null;
  let groupBlocks: SourceBlock[] = [];
  let inAnswers = false;
  const preface: string[] = [];
  const flushGroup = () => {
    if (section && group) parseGroup(section, group, groupBlocks);
    group = null;
    groupBlocks = [];
  };
  const flushSection = () => {
    flushGroup();
    if (section) doc.sections.push(section);
    section = null;
  };
  const sectionPattern =
    metadata.module === "listening"
      ? /^(?:(?:LISTENING\s+)?SECTION|PART)\s+([1-4])\b/i
      : /^READING\s+PASSAGE\s+([1-3])\b/i;
  for (const block of blocks) {
    const text = block.text.trim();
    if (!text || block.kind === "discarded") continue;
    if (/^(answer\s*key|answers|solutions)\b/i.test(text)) {
      flushSection();
      inAnswers = true;
    }
    if (inAnswers) {
      block.kind = "answer";
      continue;
    }
    if (text.match(sectionPattern)) {
      flushSection();
      section = sectionSchema.parse({
        id: newId(),
        title: text,
        source: block.source,
        confidence: block.source.confidence,
        confidenceScore:
          block.source.confidence === "high"
            ? 0.95
            : block.source.confidence === "medium"
              ? 0.7
              : 0.4,
      });
      block.kind = "heading";
      continue;
    }
    const range = detectQuestionRange(text);
    if (range) {
      if (!section)
        section = sectionSchema.parse({
          id: newId(),
          title:
            metadata.module === "listening" ? "Section 1" : "Reading Passage 1",
          confidence: "low",
          confidenceScore: 0.25,
        });
      flushGroup();
      group = {
        ...blankGroup(),
        blockIds: [block.id],
        instructionBlockIds: [block.id],
        range: [range[0], range[1]],
        instructions: text,
        source: block.source,
        reviewed: false,
        confidence: "low",
        confidenceScore: 0.3,
      };
      section.groups.push(group);
      block.kind = "instruction";
      continue;
    }
    if (group) {
      groupBlocks.push(block);
      continue;
    }
    if (!section) {
      preface.push(block.text);
      continue;
    }
    if (metadata.module !== "listening") {
      if (
        !section.content &&
        block.bold &&
        text.length < 150 &&
        !/[.!?]$/.test(text)
      ) {
        section.title = `${section.title} — ${text}`;
        block.kind = "heading";
      } else {
        const start = section.content.length + (section.content ? 2 : 0);
        section.content += `${section.content ? "\n\n" : ""}${block.text}`;
        if (block.bold || block.italic)
          (section.formatting ??= []).push({
            start,
            end: section.content.length,
            bold: !!block.bold,
            italic: !!block.italic,
          });
      }
    } else {
      section.instructions += `${section.instructions ? "\n" : ""}${block.text}`;
    }
  }
  flushSection();
  if (preface.length) doc.instructions = preface.join("\n");
  const answers = new Map([
    ...parseAnswerKey(blocks),
    ...parseAnswerKey(answerBlocks, true),
  ]);
  for (const section of doc.sections)
    for (const question of section.questions)
      question.answers = answers.get(question.number) ?? [];
  doc.blocks = [
    ...blocks,
    ...answerBlocks.map((block) => ({ ...block, kind: "answer" as const })),
  ];
  return doc;
}
