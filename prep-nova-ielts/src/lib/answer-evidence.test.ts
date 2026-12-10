import assert from "node:assert/strict";
import test from "node:test";
import {
  extractQuotes,
  findNormalized,
  isUsefulExplanation,
  locateEvidence,
  parseAudioTimestamp,
  parseParagraphIndex,
  splitParagraphs,
  stripAudioTimestamp,
} from "./answer-evidence";

test("parses audio timestamps and strips them for display", () => {
  const explanation = "audio 3:02 — The receptionist says: “We can sleep 38 at any one time.”";
  assert.equal(parseAudioTimestamp(explanation), 182);
  assert.equal(parseAudioTimestamp("No timestamp here"), null);
  assert.equal(
    stripAudioTimestamp(explanation),
    "The receptionist says: “We can sleep 38 at any one time.”",
  );
});

test("treats placeholder explanations as absent", () => {
  assert.equal(
    isUsefulExplanation("The answer can be verified from the relevant paragraph in the passage."),
    false,
  );
  assert.equal(isUsefulExplanation(null), false);
  assert.equal(isUsefulExplanation("Paragraph 2 says the ore was washed over copper sheets."), true);
});

test("extracts quoted fragments and splits them on ellipses", () => {
  assert.deepEqual(
    extractQuotes("audio 6:33 — \"Well, not exactly\" … “mainly about collecting food … lighting a fire”"),
    ["Well, not exactly", "mainly about collecting food", "lighting a fire"],
  );
  assert.deepEqual(extractQuotes("accepted: “0778 96245”."), ["0778 96245"]);
});

test("reads paragraph references as letters or numbers", () => {
  assert.equal(parseParagraphIndex("Paragraph C explains the visual memory."), 2);
  assert.equal(parseParagraphIndex("Paragraph 2 notes the Standard Company."), 1);
  assert.equal(parseParagraphIndex("the relevant paragraph in the passage"), null);
});

test("finds text regardless of case, curly quotes and spacing", () => {
  const text = "She said: ‘It’s   out of use just now,’ and left.";
  const range = findNormalized(text, "it's out of use");
  assert.ok(range);
  assert.equal(text.slice(range.start, range.end), "It’s   out of use");
});

test("locates a quoted line in a transcript", () => {
  const text = "Caller: Hello.\nReceptionist: We've got eight rooms altogether and we can sleep 38 at any one time.";
  const evidence = locateEvidence({
    text,
    explanation: "audio 3:02 — \"We've got eight rooms altogether and we can sleep 38 at any one time.\"",
    prompt: "The centre has enough accommodation for",
    correctAnswers: ["38 people."],
  });
  assert.equal(evidence.source, "quote");
  assert.match(text.slice(evidence.ranges[0].start, evidence.ranges[0].end), /^We've got eight rooms/);
});

test("uses the referenced paragraph and the best sentence inside it", () => {
  const text =
    "Bodie sits in a valley.\n\nThe Standard Company used electricity. Workers washed ore over copper sheets.";
  const evidence = locateEvidence({
    text,
    explanation: "Paragraph 2 says workers washed ore over copper sheets.",
    prompt: "In the first stage, ore was washed over ____ sheets.",
    correctAnswers: ["copper"],
  });
  assert.equal(evidence.source, "paragraph");
  const [paragraph, sentence] = evidence.ranges;
  assert.equal(paragraph.start, splitParagraphs(text)[1].start);
  assert.equal(text.slice(sentence.start, sentence.end), "Workers washed ore over copper sheets.");
});

test("falls back to the sentence that best matches the question", () => {
  const text =
    "Campus libraries have changed. They now hold digital archives as well as printed books. Workshops are popular.";
  const evidence = locateEvidence({
    text,
    explanation: "The answer can be verified from the relevant paragraph in the passage.",
    prompt: "Campus libraries now offer digital archives as well as printed collections.",
    correctAnswers: ["TRUE"],
  });
  assert.equal(evidence.source, "match");
  assert.equal(
    text.slice(evidence.ranges[0].start, evidence.ranges[0].end),
    "They now hold digital archives as well as printed books.",
  );
});
