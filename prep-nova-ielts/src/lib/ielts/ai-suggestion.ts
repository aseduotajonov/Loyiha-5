import type { AuthorDocument, Group } from "./model";

export function groupSourceExcerpt(document: AuthorDocument, group: Group) {
  const ids = new Set(group.blockIds ?? []);
  return document.blocks
    .filter(
      (block) =>
        ids.has(block.id) &&
        block.kind !== "discarded" &&
        block.kind !== "answer" &&
        !block.source.fileId.endsWith(":key"),
    )
    .slice(0, 60)
    .map(
      (block) =>
        `[page ${block.source.page}, block ${block.id}] ${block.text.slice(0, 500)}`,
    )
    .join("\n")
    .slice(0, 8000);
}
