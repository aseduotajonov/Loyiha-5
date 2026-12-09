import {
  newId,
  type AuthorDocument,
  type AuthorQuestion,
  type Group,
} from "./model";
function remapLayout(group: Group, numbers: Map<number, number>) {
  const replace = (text: string) =>
    text.replace(
      /\[\[(\d+)(:\d+)?\]\]/g,
      (_, number, width) =>
        `[[${numbers.get(Number(number)) ?? number}${width ?? ""}]]`,
    );
  group.layout.text = replace(group.layout.text);
  group.layout.rows.forEach((row) =>
    row.forEach((cell) => {
      cell.text = replace(cell.text);
    }),
  );
  group.layout.nodes.forEach((node) => {
    node.text = replace(node.text);
  });
  group.layout.inputs.forEach((input) => {
    input.number = numbers.get(input.number) ?? input.number;
  });
}
export function duplicateGroup(
  group: Group,
  questions: AuthorQuestion[],
  nextNumber: number,
) {
  const copy = structuredClone(group);
  copy.id = newId();
  const numbers = new Map<number, number>();
  const copies = questions
    .filter((q) => q.groupId === group.id)
    .map((q) => {
      const number = nextNumber++;
      numbers.set(q.number, number);
      return { ...structuredClone(q), id: newId(), number, groupId: copy.id };
    });
  remapLayout(copy, numbers);
  if (copy.range && copies.length)
    copy.range = [
      Math.min(...copies.map((question) => question.number)),
      Math.max(...copies.map((question) => question.number)),
    ];
  return { group: copy, questions: copies };
}
export function renumberDocument(document: AuthorDocument) {
  const copy = structuredClone(document);
  let number = 1;
  for (const section of copy.sections)
    for (const group of section.groups) {
      const mapping = new Map<number, number>();
      for (const question of section.questions.filter(
        (q) => q.groupId === group.id,
      )) {
        mapping.set(question.number, number);
        question.number = number++;
      }
      remapLayout(group, mapping);
      if (group.range && mapping.size)
        group.range = [
          Math.min(...mapping.values()),
          Math.max(...mapping.values()),
        ];
    }
  return copy;
}
