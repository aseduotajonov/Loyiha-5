/**
 * Locates the evidence for an answer inside a reading passage or a listening
 * transcript, so the review screen can show *where* an answer comes from.
 *
 * Imported explanations carry three useful signals:
 *   - an audio timestamp ("audio 3:02 — …")
 *   - quoted words from the recording or passage (“…”)
 *   - a paragraph reference ("Paragraph C explains …")
 * When none of these exist we fall back to the sentence that best matches the
 * question and its correct answer, and label it as a likely location.
 */

export type EvidenceRange = {
  start: number;
  end: number;
  kind: "quote" | "paragraph" | "match";
};

export type EvidenceSource = "quote" | "paragraph" | "match";

export type LocatedEvidence = {
  ranges: EvidenceRange[];
  source: EvidenceSource | null;
};

const GENERIC_EXPLANATIONS = [
  /^the answer is stated directly in the relevant part of the audio\.?$/i,
  /^the answer can be verified from the relevant paragraph in the passage\.?$/i,
];

const STOP_WORDS = new Set(
  (
    "the a an and or but of to in on at for with from by as is are was were be been being it its " +
    "this that these those there their they them he she his her we our you your i my me not no " +
    "which who whom what when where why how than then so such can could would should will may " +
    "might must do does did has have had into about over under also only very more most some any " +
    "all each other one two three blank complete question answer following passage speaker says"
  ).split(" "),
);

/** Placeholder explanations add nothing for the learner; treat them as absent. */
export function isUsefulExplanation(explanation: string | null | undefined) {
  const text = explanation?.trim();
  if (!text || text.length < 12) return false;
  return !GENERIC_EXPLANATIONS.some((pattern) => pattern.test(text));
}

/** "audio 3:02 — …" → 182 */
export function parseAudioTimestamp(explanation: string | null | undefined) {
  const match = explanation?.match(/\baudio\s+(\d{1,2}):([0-5]\d)\b/i);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Text without the leading "audio 3:02 —" marker, for display. */
export function stripAudioTimestamp(explanation: string) {
  return explanation.replace(/^\s*audio\s+\d{1,2}:[0-5]\d\s*[—–-]?\s*/i, "").trim();
}

export function formatClock(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

/** Quoted fragments, split on ellipses, long enough to be worth searching for. */
export function extractQuotes(explanation: string | null | undefined) {
  if (!explanation) return [];
  const quotes: string[] = [];
  const pattern = /“([^”]+)”|"([^"]+)"|‘([^’]{12,})’/g;
  for (const match of explanation.matchAll(pattern)) {
    const body = match[1] ?? match[2] ?? match[3] ?? "";
    for (const fragment of body.split(/\s*(?:…|\.\.\.)\s*/)) {
      const cleaned = fragment.replace(/^[\s,.;:!?'"-]+|[\s,;:'"-]+$/g, "");
      if (cleaned.length >= 8 && /\s/.test(cleaned)) quotes.push(cleaned);
    }
  }
  return quotes;
}

/** "Paragraph C" → index 2, "Paragraph 4" → index 3. */
export function parseParagraphIndex(explanation: string | null | undefined) {
  const match = explanation?.match(/\b[Pp]aragraphs?\s+([A-L]|\d{1,2})\b/);
  if (!match) return null;
  const value = match[1];
  return /\d/.test(value) ? Number(value) - 1 : value.charCodeAt(0) - 65;
}

export function splitParagraphs(content: string) {
  const paragraphs: { start: number; end: number }[] = [];
  const pattern = /[^\n]+(?:\n(?!\s*\n)[^\n]*)*/g;
  for (const match of content.matchAll(pattern)) {
    if (!match[0].trim()) continue;
    paragraphs.push({ start: match.index, end: match.index + match[0].length });
  }
  return paragraphs;
}

export function splitSentences(content: string, from = 0, to = content.length) {
  const sentences: { start: number; end: number }[] = [];
  const slice = content.slice(from, to);
  const pattern = /[^.!?\n]+(?:[.!?]+["”’']?|(?=\n)|$)/g;
  for (const match of slice.matchAll(pattern)) {
    const leading = match[0].length - match[0].trimStart().length;
    const text = match[0].trim();
    if (text.length < 3) continue;
    const start = from + match.index + leading;
    sentences.push({ start, end: start + text.length });
  }
  return sentences;
}

/**
 * Case-, quote- and whitespace-insensitive search that returns offsets in the
 * original text.
 */
export function findNormalized(text: string, needle: string, fromIndex = 0) {
  const normalizedNeedle = normalize(needle);
  if (!normalizedNeedle) return null;
  const map: number[] = [];
  let normalizedText = "";
  let lastWasSpace = false;
  for (let index = fromIndex; index < text.length; index += 1) {
    const char = normalizeChar(text[index]);
    if (/\s/.test(char)) {
      if (lastWasSpace || !normalizedText) continue;
      normalizedText += " ";
      lastWasSpace = true;
    } else {
      normalizedText += char;
      lastWasSpace = false;
    }
    map.push(index);
  }
  const position = normalizedText.indexOf(normalizedNeedle);
  if (position < 0) return null;
  const start = map[position];
  const end = map[position + normalizedNeedle.length - 1] + 1;
  return { start, end };
}

export function locateEvidence(input: {
  text: string;
  explanation?: string | null;
  prompt: string;
  correctAnswers: string[];
}): LocatedEvidence {
  const { text, explanation, prompt, correctAnswers } = input;
  if (!text.trim()) return { ranges: [], source: null };

  const quoteRanges = extractQuotes(explanation)
    .map((quote) => findNormalized(text, quote))
    .filter((range): range is { start: number; end: number } => Boolean(range))
    .map((range) => ({ ...range, kind: "quote" as const }));
  if (quoteRanges.length) return { ranges: mergeRanges(quoteRanges), source: "quote" };

  const paragraphIndex = parseParagraphIndex(explanation);
  const paragraph =
    paragraphIndex !== null ? splitParagraphs(text)[paragraphIndex] : undefined;
  if (paragraph) {
    const best = bestSentence(text, prompt, correctAnswers, paragraph.start, paragraph.end);
    return {
      ranges: [
        { ...paragraph, kind: "paragraph" },
        ...(best ? [{ ...best, kind: "match" as const }] : []),
      ],
      source: "paragraph",
    };
  }

  const best = bestSentence(text, prompt, correctAnswers);
  return best ? { ranges: [{ ...best, kind: "match" }], source: "match" } : { ranges: [], source: null };
}

function bestSentence(
  text: string,
  prompt: string,
  correctAnswers: string[],
  from = 0,
  to = text.length,
) {
  const promptTerms = keywords(prompt);
  const answerTerms = correctAnswers.flatMap(keywords);
  const answerPhrases = correctAnswers
    .map((answer) => normalize(answer))
    .filter((answer) => answer.length >= 2);
  let best: { start: number; end: number; score: number } | null = null;

  for (const sentence of splitSentences(text, from, to)) {
    const normalized = normalize(text.slice(sentence.start, sentence.end));
    const words = new Set(keywords(normalized));
    let score = 0;
    for (const term of promptTerms) if (words.has(term)) score += 1;
    for (const term of answerTerms) if (words.has(term)) score += 2;
    if (answerPhrases.some((phrase) => containsPhrase(normalized, phrase))) score += 3;
    if (!best || score > best.score) best = { ...sentence, score };
  }

  return best && best.score >= 3 ? { start: best.start, end: best.end } : null;
}

function containsPhrase(haystack: string, phrase: string) {
  if (/^[a-z0-9]+$/.test(phrase)) {
    return new RegExp(`(^|[^a-z0-9])${phrase}($|[^a-z0-9])`).test(haystack);
  }
  return haystack.includes(phrase);
}

function keywords(text: string) {
  return normalize(text)
    .split(/[^a-z0-9%]+/)
    .map(stem)
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word));
}

function stem(word: string) {
  return word.length > 4 ? word.replace(/(ing|ed|es|s)$/, "") : word;
}

function mergeRanges(ranges: EvidenceRange[]) {
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const merged: EvidenceRange[] = [];
  for (const range of sorted) {
    const last = merged.at(-1);
    if (last && range.start <= last.end) last.end = Math.max(last.end, range.end);
    else merged.push({ ...range });
  }
  return merged;
}

function normalizeChar(char: string) {
  if (/[“”„"]/.test(char)) return '"';
  if (/[‘’‚']/.test(char)) return "'";
  if (/[—–]/.test(char)) return "-";
  return char.toLowerCase();
}

function normalize(text: string) {
  return Array.from(text, normalizeChar).join("").replace(/\s+/g, " ").trim();
}
