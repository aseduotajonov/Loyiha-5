import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import {
  cleanInstructions,
  GroupRenderer,
} from "../../components/ielts/group-renderer";
import {
  blankDocument,
  blankGroup,
  documentSchema,
  questionKinds,
  type SourceBlock,
} from "./model";
import {
  classifyQuestion,
  detectQuestionRange,
  parseAnswerKey,
  parseIeltsBlocks,
  removePageFurniture,
} from "./parser";
import {
  checkIeltsAnswer,
  detectRestriction,
  meetsRestriction,
} from "./answers";
import { blankNumbers, publicGroups, validateDocument } from "./validation";
import { needsOcr } from "./pdf-client";
import { fromLegacy, revisionDocument } from "./legacy";
import { validatePdfBytes, safePdfName } from "./pdf-upload";
import { studentScoring } from "./student";
import { duplicateGroup, renumberDocument } from "./editing";
import { estimateGeneralReadingBand } from "./bands";
import { groupSourceExcerpt } from "./ai-suggestion";
import {
  importFailureMessage,
  importStorageFailureMessage,
} from "./import-errors";
const block = (text: string, page = 1, y = 20): SourceBlock => ({
  id: crypto.randomUUID(),
  text,
  kind: "text",
  source: {
    fileId: "fixture",
    page,
    box: { x: 10, y, width: 75, height: 3 },
    method: "text",
    confidence: "high",
  },
});
test("retains Unicode PDF symbols and identifies save failures without blaming the PDF", () => {
  const symbols = "Incorrect ✗; correct ✓; direction →; 中文";
  const doc = parseIeltsBlocks([block("READING PASSAGE 1"), block(symbols)], {
    title: "Unicode regression",
    module: "academic",
  });
  assert.equal(documentSchema.parse(doc).blocks[1].text, symbols);
  const message = importFailureMessage(
    new Error("Database unavailable"),
    "saving",
  );
  assert.match(message, /Saving the extracted draft failed/);
  assert.match(message, /Database unavailable/);
  assert.doesNotMatch(message, /encrypted|damaged|unsupported/);
  assert.match(
    importStorageFailureMessage(
      new Error(
        "character with byte sequence in encoding UTF8 has no equivalent in encoding WIN1251",
      ),
    ),
    /UTF-8/,
  );
  const invalid = documentSchema.safeParse({ ...doc, title: "x".repeat(501) });
  assert.equal(invalid.success, false);
  if (!invalid.success) {
    const detail = importFailureMessage(invalid.error, "structuring");
    assert.match(detail, /title:/);
    assert.ok(detail.length <= 500);
  }
});
const prompts = [
  "Choose the correct letter",
  "Choose TWO letters",
  "TRUE / FALSE / NOT GIVEN",
  "YES / NO / NOT GIVEN",
  "Choose headings",
  "Which paragraph contains information",
  "Match researchers",
  "Match paragraphs",
  "Match sentence endings",
  "Complete the sentences",
  "Complete the summary",
  "Complete the notes",
  "Complete the table",
  "Complete the form",
  "Complete the flowchart",
  "Label the diagram",
  "Label the map",
  "Label the plan",
  "Answer the questions",
];
test("classifies all 19 supported question types", () => {
  prompts.forEach((prompt, i) =>
    assert.equal(classifyQuestion(prompt), questionKinds[i], prompt),
  );
  assert.equal(classifyQuestion("Unfamiliar content"), null);
});
test("detects question ranges with PDF dash variants", () => {
  for (const dash of ["-", "–", "—"])
    assert.deepEqual(detectQuestionRange(`Questions 12${dash}17`), [12, 17]);
});
test("separates passages, groups, options and answer keys", () => {
  const doc = parseIeltsBlocks(
    [
      block("READING PASSAGE 1"),
      block(
        "A synthetic passage about the construction of a public library. It opened for visitors in spring.",
      ),
      block("Questions 1–2"),
      block("Choose the correct letter"),
      block("1 What was constructed?"),
      block("A A library"),
      block("B A station"),
      block("2 When did it open?"),
      block("A Spring"),
      block("B Winter"),
      block("Answer key"),
      block("1 A"),
      block("2 A"),
    ],
    { title: "Synthetic test", module: "academic" },
  );
  assert.equal(doc.sections.length, 1);
  assert.match(doc.sections[0].content, /synthetic passage/);
  assert.doesNotMatch(doc.sections[0].content, /constructed\?/);
  assert.equal(doc.sections[0].questions.length, 2);
  assert.deepEqual(doc.sections[0].questions[0].answers, ["A"]);
  assert.equal(doc.sections[0].questions[0].options.length, 2);
});
test("preserves inline blanks and table column boundaries", () => {
  const doc = parseIeltsBlocks(
    [
      block("READING PASSAGE 1"),
      block("Example text"),
      block("Questions 1–2"),
      block("Complete the table"),
      block("Place\tYear"),
      block("1 Library ___\t1999"),
      block("2 Museum ___\t2004"),
    ],
    { title: "Table", module: "academic" },
  );
  assert.equal(doc.sections[0].groups[0].layout.type, "table");
  assert.equal(doc.sections[0].groups[0].layout.rows[0].length, 2);
  assert.deepEqual(blankNumbers("Before [[12]] after [[13:20]]"), [12, 13]);
});
test("keeps a cross-page summary together and creates one question per numbered gap", () => {
  const doc = parseIeltsBlocks(
    [
      block("READING PASSAGE 1"),
      block("A The synthetic passage starts here."),
      block("Questions 21–22"),
      block("Complete the summary using ONE WORD ONLY."),
      block("The experiment began in 21 ____", 1, 50),
      block("and later produced 22 ____.", 2, 20),
    ],
    { title: "Summary fixture", module: "academic" },
  );
  const group = doc.sections[0].groups[0];
  assert.deepEqual(
    doc.sections[0].questions.map((q) => q.number),
    [21, 22],
  );
  assert.equal(group.kind, "summary_completion");
  assert.equal(group.layout.type, "inline");
  assert.match(group.layout.text, /\[\[21\]\][\s\S]*\[\[22\]\]/);
  assert.equal(group.restriction.maxWords, 1);
  assert.equal(group.range?.[0], 21);
  assert.ok((group.confidenceScore ?? 0) > 0.5);
  assert.ok(group.instructionBlockIds?.length);
  assert.ok(
    doc.sections[0].questions.every((question) => question.blockIds?.length),
  );
});
test("keeps matching heading candidates shared and flags a missing range number", () => {
  const doc = parseIeltsBlocks(
    [
      block("READING PASSAGE 1"),
      block("A First paragraph."),
      block("B Second paragraph."),
      block("Questions 1–3"),
      block("Choose the correct heading for each paragraph."),
      block("i Early discoveries"),
      block("ii Later changes"),
      block("1 Paragraph A"),
      block("3 Paragraph C", 2),
    ],
    { title: "Matching fixture", module: "academic" },
  );
  const group = doc.sections[0].groups[0];
  assert.equal(group.kind, "matching_headings");
  assert.deepEqual(
    group.options.map((option) => option.label),
    ["i", "ii"],
  );
  assert.match(doc.sections[0].content, /A First paragraph/);
  assert.ok(
    validateDocument(doc).some(
      (warning) =>
        warning.code === "group_range_missing" && warning.question === 2,
    ),
  );
});
test("detects standalone gap numbers without treating a year as a question", () => {
  const doc = parseIeltsBlocks(
    [
      block("LISTENING SECTION 1"),
      block("Questions 14–15"),
      block("Complete the form below."),
      block("Year of visit: 2019"),
      block("14"),
      block("Address: ______"),
      block("15 _____"),
    ],
    { title: "Form fixture", module: "listening" },
  );
  const section = doc.sections[0];
  assert.deepEqual(
    section.questions.map((question) => question.number),
    [14, 15],
  );
  assert.equal(section.groups[0].kind, "form_completion");
  assert.ok((section.questions[0].confidenceScore ?? 0) > 0.5);
  assert.match(section.groups[0].layout.text, /\[\[14\]\]/);
  assert.match(section.groups[0].layout.text, /\[\[15\]\]/);
});
test("AI fallback receives only linked group text, never unrelated pages or the answer key", () => {
  const doc = parseIeltsBlocks(
    [
      block("READING PASSAGE 1"),
      block("Passage content that should remain outside the AI excerpt."),
      block("Questions 1–1"),
      block("Complete the notes below."),
      block("1 Library ____"),
      block("READING PASSAGE 2", 2),
      block("Unrelated passage text.", 2),
    ],
    { title: "Scoped AI fixture", module: "academic" },
    [block("1 secret answer", 1)],
  );
  const excerpt = groupSourceExcerpt(doc, doc.sections[0].groups[0]);
  assert.match(excerpt, /Complete the notes below/);
  assert.doesNotMatch(
    excerpt,
    /Passage content|Unrelated passage|secret answer/,
  );
  assert.ok(excerpt.length <= 8000);
});
test("selectively requests OCR only for pages without useful text", () => {
  assert.equal(needsOcr([block("12")]), true);
  assert.equal(
    needsOcr([
      block(
        "This page contains enough selectable text for reliable deterministic extraction.",
      ),
    ]),
    false,
  );
});
test("removes repeated furniture without dropping passage headings", () => {
  const blocks = removePageFurniture([
    block("Publisher footer 1", 1, 95),
    block("Publisher footer 2", 2, 95),
    block("READING PASSAGE 1", 1, 3),
    block("READING PASSAGE 2", 2, 3),
  ]);
  assert.equal(blocks[0].kind, "discarded");
  assert.equal(blocks[2].kind, "text");
  assert.equal(
    removePageFurniture([
      { ...block("Publisher footer 1", 1, 95), kind: "heading" },
    ])[0].kind,
    "heading",
  );
});
test("explicit answer key matching and admin supplied alternatives", () => {
  const key = parseAnswerKey(
    [block("12 colour OR color"), block("13 1975")],
    true,
  );
  assert.deepEqual(key.get(12), ["colour", "color"]);
  assert.equal(checkIeltsAnswer(" Color ", key.get(12)!), true);
  assert.equal(checkIeltsAnswer("colours", key.get(12)!), false);
});
test("structured word, number and choice restrictions", () => {
  assert.equal(
    checkIeltsAnswer(
      "  Library ",
      ["library"],
      detectRestriction("ONE WORD ONLY"),
    ),
    true,
  );
  assert.equal(
    meetsRestriction(
      "the old library",
      detectRestriction("NO MORE THAN TWO WORDS"),
    ),
    false,
  );
  assert.equal(
    meetsRestriction("room 12", detectRestriction("ONE WORD AND/OR A NUMBER")),
    true,
  );
  assert.equal(
    meetsRestriction("12", detectRestriction("ONE WORD AND/OR A NUMBER")),
    true,
  );
  assert.equal(
    meetsRestriction("12 13", detectRestriction("ONE WORD AND/OR A NUMBER")),
    false,
  );
  assert.equal(
    checkIeltsAnswer("B,A", ["A,B"], detectRestriction("Choose TWO letters")),
    true,
  );
  assert.equal(
    checkIeltsAnswer("A,A", ["A,A"], detectRestriction("Choose TWO letters")),
    false,
  );
  assert.equal(
    checkIeltsAnswer("B,A", ["A,B"], {
      ...detectRestriction("Choose TWO letters"),
      orderMatters: true,
    }),
    false,
  );
});
test("publication catches missing and duplicate numbering, absent keys and unreviewed layouts", () => {
  const doc = blankDocument("academic");
  const group = doc.sections[0].groups[0];
  doc.sections[0].questions = [1, 1].map((number) => ({
    id: crypto.randomUUID(),
    number,
    groupId: group.id,
    prompt: "Question",
    answers: [],
    options: [],
    explanation: "",
    review: false,
  }));
  const codes = validateDocument(doc).map((w) => w.code);
  for (const code of ["missing_number", "duplicate_number", "answer", "count"])
    assert.ok(codes.includes(code));
  assert.ok(
    documentSchema.safeParse(doc).success,
    "incomplete draft must remain saveable",
  );
});
test("semantic tables, inline inputs, images and percentage coordinates render without HTML injection", () => {
  const group = blankGroup("table_completion");
  group.layout.type = "table";
  group.layout.rows = [
    [
      {
        text: "<script>bad</script> [[1]]",
        rowspan: 2,
        colspan: 2,
        hidden: false,
        align: "left",
        bold: true,
        image: "",
      },
    ],
  ];
  const html = renderToStaticMarkup(
    <GroupRenderer
      group={group}
      questions={[
        { id: "q", number: 1, groupId: group.id, prompt: "", options: [] },
      ]}
      values={{}}
      onChange={() => {}}
    />,
  );
  assert.match(html, /<table/);
  assert.match(html, /colSpan="2"/i);
  assert.match(html, /<input/);
  assert.doesNotMatch(html, /<script>/);
  group.layout.type = "diagram";
  group.layout.image = "/uploads/diagram.png";
  group.layout.inputs = [
    { number: 1, mode: "text", box: { x: 10, y: 20, width: 25, height: 8 } },
  ];
  const diagram = renderToStaticMarkup(
    <GroupRenderer
      group={group}
      questions={[
        { id: "q", number: 1, groupId: group.id, prompt: "", options: [] },
      ]}
      values={{}}
      onChange={() => {}}
    />,
  );
  assert.match(diagram, /left:10%/);
  assert.match(diagram, /width:25%/);
});
test("instructions drop paper-only lines and keep the on-screen task", () => {
  const { text, listTitle } = cleanInstructions(
    "Questions 7-13 Zalo 0847705973\nComplete the notes below.\nChoose ONE WORD ONLY from the passage for each answer.\nWrite your answers in boxes 7-13 on your answer sheet.\nList of Words",
    false,
  );
  assert.equal(
    text,
    "Complete the notes below.\nChoose ONE WORD ONLY from the passage for each answer.",
  );
  assert.equal(listTitle, "List of Words");
  const tfng = cleanInstructions(
    "Do the following statements agree with the claims of the writer? Write YES, NO or NOT GIVEN .",
    true,
  );
  assert.equal(
    tfng.text,
    "Do the following statements agree with the claims of the writer?",
  );
  assert.equal(
    cleanInstructions(
      "Match each statement with the correct person, A-E.\nWrite the correct letter, A-E, in boxes 20-23 on your answer sheet.",
      false,
    ).text,
    "Match each statement with the correct person, A-E.\nWrite the correct letter, A-E.",
  );
});
test("word limits are bold, TRUE/FALSE/NOT GIVEN shows its definitions", () => {
  const group = blankGroup("note_completion");
  group.layout.type = "inline";
  group.layout.text = "Address: 24 [[1]] Road";
  group.instructions =
    "Complete the notes below.\nWrite NO MORE THAN TWO WORDS AND/OR A NUMBER for each answer.";
  const html = renderToStaticMarkup(
    <GroupRenderer
      group={group}
      questions={[{ id: "q1", number: 1, groupId: group.id, prompt: "", options: [] }]}
      values={{}}
      onChange={() => {}}
    />,
  );
  assert.match(html, /<strong[^>]*>NO MORE THAN TWO WORDS AND\/OR A NUMBER<\/strong>/);
  assert.match(html, /placeholder="1"/);
  const tfng = blankGroup("true_false_not_given");
  const tfngHtml = renderToStaticMarkup(
    <GroupRenderer
      group={tfng}
      questions={[{ id: "q1", number: 1, groupId: tfng.id, prompt: "Cats sleep.", options: [] }]}
      values={{}}
      onChange={() => {}}
    />,
  );
  assert.match(tfngHtml, /<dt[^>]*>NOT GIVEN<\/dt>/);
  assert.equal((tfngHtml.match(/type="radio"/g) ?? []).length, 3);
});
test("a shared 'Choose TWO' prompt renders once and matching uses drop boxes", () => {
  const mcm = blankGroup("multiple_choice_multiple");
  mcm.restriction = { text: "Choose TWO letters", choices: 2, orderMatters: false };
  mcm.options = ["A", "B", "C", "D", "E"].map((label) => ({ label, text: `Option ${label}` }));
  const prompt = "Which TWO facilities are open? (select 2)";
  const html = renderToStaticMarkup(
    <GroupRenderer
      group={mcm}
      questions={[9, 10].map((number) => ({
        id: `q${number}`,
        number,
        groupId: mcm.id,
        prompt,
        options: [],
      }))}
      values={{ q9: "B,E", q10: "B,E" }}
      onChange={() => {}}
    />,
  );
  assert.equal((html.match(/type="checkbox"/g) ?? []).length, 5);
  assert.equal((html.match(/Which TWO facilities are open\?/g) ?? []).length, 1);
  assert.doesNotMatch(html, /select 2/);
  assert.match(html, /2 of 2 selected/);
  assert.equal((html.match(/disabled=""/g) ?? []).length, 3);
  const headings = blankGroup("matching_headings");
  headings.options = [
    { label: "i", text: "A costly mistake" },
    { label: "ii", text: "Early warnings" },
  ];
  const headingsHtml = renderToStaticMarkup(
    <GroupRenderer
      group={headings}
      questions={[1, 2].map((number) => ({
        id: `h${number}`,
        number,
        groupId: headings.id,
        prompt: `Paragraph ${"AB"[number - 1]}`,
        options: [],
      }))}
      values={{ h1: "ii" }}
      onChange={() => {}}
    />,
  );
  assert.match(headingsHtml, /List of Headings/);
  assert.match(headingsHtml, /draggable="true"/);
  assert.match(headingsHtml, /Question 1: ii Early warnings/);
  assert.doesNotMatch(headingsHtml, /<select/);
});
test("a question cut into the instructions by the import is joined back", () => {
  const group = blankGroup("multiple_choice_multiple");
  group.instructions =
    "Choose TWO letters, A–E.\nWhich TWO features of the lighthouse does Lou";
  group.restriction = { text: "Choose TWO letters", choices: 2, orderMatters: false };
  group.options = ["A", "B", "C"].map((label) => ({ label, text: `Option ${label}` }));
  const html = renderToStaticMarkup(
    <GroupRenderer
      group={group}
      questions={[5, 6].map((number) => ({
        id: `q${number}`,
        number,
        groupId: group.id,
        prompt: "mention? (select 2)",
        options: [],
      }))}
      values={{}}
      onChange={() => {}}
    />,
  );
  assert.match(html, /<legend[\s\S]*Which <strong[^>]*>TWO<\/strong> features|Which TWO features of the lighthouse does Lou mention\?/);
  assert.doesNotMatch(html, /<p>Which/);
});
test("student serialization never includes answers or extraction metadata", () => {
  const group = blankGroup();
  group.source = block("Secret source").source;
  assert.equal("source" in publicGroups([group])[0], false);
  const metadata = studentScoring({
    number: 1,
    groupId: "g",
    accepted: ["SECRET"],
    source: { text: "SECRET" },
    options: [],
  });
  assert.doesNotMatch(JSON.stringify(metadata), /SECRET|accepted/);
});
test("legacy test adapters keep original content and revision copying preserves original IDs", () => {
  const doc = fromLegacy(
    {
      id: "legacy",
      title: "Legacy",
      description: null,
      durationMinutes: 60,
      status: "PUBLISHED",
      sections: [
        {
          id: "s",
          title: "Passage",
          instructions: "Answer",
          order: 1,
          readingPassages: [{ title: "Title", content: "Original passage" }],
          questions: [
            {
              id: "q",
              order: 1,
              prompt: "Original question",
              questionType: "SHORT_ANSWER",
              correctAnswer: "colour|color",
              explanation: null,
              options: [],
            },
          ],
        },
      ],
    },
    "academic",
  );
  assert.deepEqual(doc.sections[0].questions[0].answers, ["colour", "color"]);
  const revision = revisionDocument(doc);
  assert.notEqual(revision.sections[0].questions[0].id, "q");
  assert.equal(doc.sections[0].questions[0].id, "q");
});
test("upload signatures, sizes and safe filenames", () => {
  assert.throws(() =>
    validatePdfBytes(
      Buffer.from("<html>bad</html>"),
      "test.pdf",
      "application/pdf",
    ),
  );
  assert.throws(() =>
    validatePdfBytes(
      Buffer.from("%PDF-1.4 truncated"),
      "test.pdf",
      "application/pdf",
    ),
  );
  validatePdfBytes(
    Buffer.from("%PDF-1.4\n%%EOF"),
    "test.pdf",
    "application/pdf",
  );
  assert.doesNotMatch(safePdfName("../../file<script>.pdf"), /[/<>]/);
});
test("duplicating and renumbering groups updates interactive blanks", () => {
  const doc = blankDocument("academic");
  const section = doc.sections[0];
  const group = section.groups[0];
  group.layout.type = "inline";
  group.layout.text = "A [[12:8]] example";
  section.questions = [
    {
      id: "q",
      number: 12,
      groupId: group.id,
      prompt: "",
      answers: ["word"],
      options: [],
      explanation: "",
      review: false,
    },
  ];
  const duplicate = duplicateGroup(group, section.questions, 20);
  assert.equal(duplicate.group.layout.text, "A [[20:8]] example");
  assert.equal(duplicate.questions[0].number, 20);
  const renumbered = renumberDocument(doc);
  assert.equal(
    renumbered.sections[0].groups[0].layout.text,
    "A [[1:8]] example",
  );
  assert.equal(doc.sections[0].questions[0].number, 12);
});
test("General Training band estimates use the separate published thresholds", () => {
  assert.equal(estimateGeneralReadingBand(40), 9);
  assert.equal(estimateGeneralReadingBand(34), 7);
  assert.equal(estimateGeneralReadingBand(30), 6);
  assert.equal(estimateGeneralReadingBand(23), 5);
  assert.equal(estimateGeneralReadingBand(15), 4);
  assert.equal(estimateGeneralReadingBand(5), null);
});
