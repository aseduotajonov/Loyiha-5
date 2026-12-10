import assert from "node:assert/strict";
import test from "node:test";
import {
  estimateReadingMinutes,
  parseArticleBody,
  parseInline,
} from "./article-format";

test("parses headings, paragraphs, lists and quotes", () => {
  const blocks = parseArticleBody(
    [
      "## Plan your time",
      "Spend about 20 minutes",
      "on each passage.",
      "",
      "- Skim first",
      "- Then scan",
      "1. Read the questions",
      "> Accuracy beats speed.",
    ].join("\n"),
  );

  assert.deepEqual(
    blocks.map((block) => block.type),
    ["heading", "paragraph", "list", "list", "quote"],
  );
  assert.deepEqual(blocks[1], {
    type: "paragraph",
    content: [
      { type: "text", text: "Spend about 20 minutes on each passage." },
    ],
  });
  assert.equal(blocks[2].type === "list" && blocks[2].ordered, false);
  assert.equal(blocks[3].type === "list" && blocks[3].ordered, true);
});

test("keeps only safe links and images", () => {
  assert.ok(
    parseInline("see [this](javascript:alert(1)) now").every(
      (part) => part.type === "text",
    ),
  );
  assert.deepEqual(
    parseInline("**Tip:** read [the guide](https://ielts.org/)"),
    [
      { type: "strong", text: "Tip:" },
      { type: "text", text: " read " },
      { type: "link", text: "the guide", href: "https://ielts.org/" },
    ],
  );
  const unsafeImage = parseArticleBody("![x](javascript:alert(1))");
  assert.ok(
    unsafeImage.every(
      (block) =>
        block.type === "paragraph" &&
        block.content.every((part) => part.type === "text"),
    ),
  );
  assert.deepEqual(parseArticleBody("![chart](/uploads/articles/a.png)"), [
    { type: "image", alt: "chart", src: "/uploads/articles/a.png" },
  ]);
  assert.equal(parseArticleBody("![x](//evil.example/a.png)").length, 0);
});

test("estimates reading time at 200 words per minute", () => {
  assert.equal(estimateReadingMinutes("word ".repeat(10)), 1);
  assert.equal(estimateReadingMinutes("word ".repeat(401)), 3);
});
