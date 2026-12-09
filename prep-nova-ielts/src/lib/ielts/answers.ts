import type { Restriction } from "./model";

const numbers: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
};
export function detectRestriction(text: string): Restriction {
  const result: Restriction = { text: "", orderMatters: false };
  const choices = text.match(
    /choose\s+(one|two|three|four|five|\d+)\s+(?:letters?|answers?)/i,
  );
  if (choices)
    return {
      ...result,
      choices: numbers[choices[1].toLowerCase()] ?? Number(choices[1]),
      text: choices[0],
    };
  const words = text.match(
    /(?:NO MORE THAN\s+)?(ONE|TWO|THREE|FOUR|FIVE|\d+)\s+WORDS?(?:\s+(?:AND\/?OR|AND|OR)\s+(?:A |ONE )?NUMBER)?(?:\s+ONLY)?/i,
  );
  if (words)
    return {
      ...result,
      maxWords: numbers[words[1].toLowerCase()] ?? Number(words[1]),
      maxNumbers: /number/i.test(words[0]) ? 1 : 0,
      text: words[0],
    };
  return result;
}
export function normalizeIeltsAnswer(value: string) {
  return value
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("en");
}
export function meetsRestriction(value: string, restriction?: Restriction) {
  if (!restriction) return true;
  const tokens = value.trim().split(/\s+/).filter(Boolean);
  const numeric = tokens.filter((token) =>
    /^[+-]?[\d,.]+(?:%|st|nd|rd|th)?$/.test(token),
  ).length;
  if (restriction.maxWords !== undefined) {
    if (restriction.maxNumbers) {
      if (
        tokens.length - numeric > restriction.maxWords ||
        numeric > restriction.maxNumbers
      )
        return false;
    } else if (tokens.length > restriction.maxWords || numeric > 0)
      return false;
  }
  if (
    restriction.choices !== undefined &&
    value.split(/[,;]/).filter((item) => item.trim()).length !==
      restriction.choices
  )
    return false;
  return true;
}
export function checkIeltsAnswer(
  value: string | null | undefined,
  accepted: string[],
  restriction?: Restriction,
) {
  if (!value?.trim() || !meetsRestriction(value, restriction)) return false;
  const normalize = (answer: string) =>
    restriction?.choices && !restriction.orderMatters
      ? answer.split(/[,;]/).map(normalizeIeltsAnswer).sort().join(",")
      : normalizeIeltsAnswer(answer);
  if (restriction?.choices) {
    const choices = value.split(/[,;]/).map(normalizeIeltsAnswer);
    if (new Set(choices).size !== choices.length) return false;
  }
  return accepted.some((answer) => normalize(answer) === normalize(value));
}
