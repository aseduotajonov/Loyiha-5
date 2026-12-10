/**
 * A small, safe Markdown subset for articles. Article bodies are parsed into plain data and
 * rendered as React elements, so no HTML from the database ever reaches the page.
 *
 * Supported: `## Heading`, `### Subheading`, paragraphs (blank line between), `- item` or
 * `* item`, `1. item`, `> quote`, `![alt](url)` on its own line, and inline `**bold**`,
 * `*italic*` and `[text](https://link)`.
 */

export type ArticleInline =
  | { type: "text"; text: string }
  | { type: "strong"; text: string }
  | { type: "em"; text: string }
  | { type: "link"; text: string; href: string };

export type ArticleBlock =
  | { type: "heading"; level: 2 | 3; content: ArticleInline[] }
  | { type: "paragraph"; content: ArticleInline[] }
  | { type: "quote"; content: ArticleInline[] }
  | { type: "list"; ordered: boolean; items: ArticleInline[][] }
  | { type: "image"; alt: string; src: string };

const WORDS_PER_MINUTE = 200;

export function estimateReadingMinutes(body: string) {
  const words = body
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/[#>*_`[\]()-]/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

export function isSafeArticleUrl(value: string) {
  return (
    /^https?:\/\//i.test(value) ||
    (value.startsWith("/") && !value.startsWith("//"))
  );
}

export function parseArticleBody(body: string): ArticleBlock[] {
  const blocks: ArticleBlock[] = [];
  const lines = body.replace(/\r\n?/g, "\n").split("\n");
  let paragraph: string[] = [];
  let quote: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  function flush() {
    if (paragraph.length) {
      blocks.push({
        type: "paragraph",
        content: parseInline(paragraph.join(" ")),
      });
      paragraph = [];
    }
    if (quote.length) {
      blocks.push({ type: "quote", content: parseInline(quote.join(" ")) });
      quote = [];
    }
    if (list) {
      blocks.push({
        type: "list",
        ordered: list.ordered,
        items: list.items.map((item) => parseInline(item)),
      });
      list = null;
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flush();
      continue;
    }

    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({
        type: "heading",
        level: heading[1].length === 2 ? 2 : 3,
        content: parseInline(heading[2]),
      });
      continue;
    }

    const image = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(line);
    if (image) {
      flush();
      if (isSafeArticleUrl(image[2])) {
        blocks.push({ type: "image", alt: image[1], src: image[2] });
      }
      continue;
    }

    const quoteLine = /^>\s?(.*)$/.exec(line);
    if (quoteLine) {
      if (paragraph.length || list) flush();
      quote.push(quoteLine[1]);
      continue;
    }

    const bullet = /^[-*]\s+(.+)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.+)$/.exec(line);
    if (bullet || numbered) {
      const ordered = Boolean(numbered);
      if (
        paragraph.length ||
        quote.length ||
        (list && list.ordered !== ordered)
      )
        flush();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? numbered)![1]);
      continue;
    }

    if (quote.length || list) flush();
    paragraph.push(line);
  }

  flush();
  return blocks;
}

const INLINE_PATTERN = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g;

export function parseInline(text: string): ArticleInline[] {
  const parts: ArticleInline[] = [];
  let cursor = 0;

  for (const match of text.matchAll(INLINE_PATTERN)) {
    const token = match[0];
    const index = match.index ?? 0;
    if (index > cursor)
      parts.push({ type: "text", text: text.slice(cursor, index) });

    if (token.startsWith("**")) {
      parts.push({ type: "strong", text: token.slice(2, -2) });
    } else if (token.startsWith("*")) {
      parts.push({ type: "em", text: token.slice(1, -1) });
    } else {
      const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token)!;
      parts.push(
        isSafeArticleUrl(link[2])
          ? { type: "link", text: link[1], href: link[2] }
          : { type: "text", text: link[1] },
      );
    }
    cursor = index + token.length;
  }

  if (cursor < text.length)
    parts.push({ type: "text", text: text.slice(cursor) });
  return parts;
}
