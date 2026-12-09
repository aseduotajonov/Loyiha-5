import { checkIeltsAnswer } from "./answers";
import { parseAnswerKey } from "./parser";
import { safeAssetUrl, type AuthorDocument, type ImportWarning } from "./model";

export function blankNumbers(text: string) {
  return [...text.matchAll(/\[\[(\d+)(?::\d+)?\]\]/g)].map((match) =>
    Number(match[1]),
  );
}
export function validateDocument(doc: AuthorDocument): ImportWarning[] {
  const warnings: ImportWarning[] = [];
  const add = (
    code: string,
    message: string,
    question?: number,
    groupId?: string,
    critical = true,
  ) => warnings.push({ code, message, critical, question, groupId });
  if (doc.title.trim().length < 3) add("title", "Enter a test title.");
  const expectedSections = doc.module === "listening" ? 4 : 3;
  if (doc.sections.length !== expectedSections)
    add(
      "sections",
      `Expected ${expectedSections} sections; found ${doc.sections.length}.`,
    );
  const questions = doc.sections.flatMap((section) => section.questions);
  if (questions.length !== doc.expectedQuestions)
    add(
      "count",
      `Expected ${doc.expectedQuestions} questions; found ${questions.length}.`,
    );
  const ids = questions.map((q) => q.id);
  if (new Set(ids).size !== ids.length)
    add(
      "ids",
      "Question identifiers must be unique. Duplicate using the editor control.",
    );
  const groupIds = doc.sections.flatMap((s) => s.groups.map((g) => g.id));
  if (new Set(groupIds).size !== groupIds.length)
    add("group_ids", "Group identifiers must be unique.");
  if (new Set(doc.sections.map((s) => s.id)).size !== doc.sections.length)
    add("section_ids", "Section identifiers must be unique.");
  const numbers = questions.map((q) => q.number);
  for (const number of parseAnswerKey(
    doc.blocks.filter((block) => block.kind === "answer"),
    true,
  ).keys())
    if (!numbers.includes(number))
      add(
        "answer_key_mismatch",
        `Answer key contains question ${number}, but no imported question matches it.`,
        number,
      );
  for (let n = 1; n <= doc.expectedQuestions; n++)
    if (!numbers.includes(n))
      add("missing_number", `Question ${n} is missing.`, n);
  for (const q of questions)
    if (numbers.filter((n) => n === q.number).length > 1)
      add(
        "duplicate_number",
        `Question ${q.number} occurs more than once.`,
        q.number,
      );
  if (doc.importJobId && !doc.reviewed)
    add(
      "source_review",
      "Confirm that all source pages and unassigned blocks have been reviewed.",
    );
  if (doc.importJobId && doc.blocks.some((block) => block.kind === "unknown"))
    add(
      "unknown_blocks",
      "Classify or discard unknown PDF blocks before publishing.",
    );
  for (const section of doc.sections) {
    if (doc.module !== "listening" && !section.content.trim())
      add("passage", `${section.title}: passage content is missing.`);
    if (doc.module === "listening" && !section.audioUrl)
      add("audio", `${section.title}: attach audio.`);
    if (!safeAssetUrl(section.audioUrl))
      add("audio_url", "Audio must use an uploaded file or HTTPS URL.");
    if (section.audioEnd !== null && section.audioEnd <= section.audioStart)
      add("audio_time", `${section.title}: audio end must be after start.`);
    for (const q of section.questions) {
      const group = section.groups.find((g) => g.id === q.groupId);
      if (!group) {
        add("group", `Question ${q.number} has no group.`, q.number);
        continue;
      }
      if (!q.prompt.trim() && group.layout.type === "questions")
        add("prompt", `Question ${q.number} has no prompt.`, q.number);
      if (!q.answers.some((a) => a.trim()))
        add("answer", `Question ${q.number} has no accepted answer.`, q.number);
      if (q.answers.some((a) => !checkIeltsAnswer(a, [a], group.restriction)))
        add(
          "restriction",
          `Question ${q.number}: an accepted answer violates the restriction.`,
          q.number,
        );
      if (q.review)
        add("uncertain", `Question ${q.number} needs review.`, q.number);
      const fixedAnswers =
        group.kind === "true_false_not_given"
          ? ["TRUE", "FALSE", "NOT GIVEN"]
          : group.kind === "yes_no_not_given"
            ? ["YES", "NO", "NOT GIVEN"]
            : null;
      if (
        fixedAnswers &&
        q.answers.some(
          (answer) => !fixedAnswers.includes(answer.trim().toUpperCase()),
        )
      )
        add(
          "fixed_answer",
          `Question ${q.number}: answer must be ${fixedAnswers.join(", ")}.`,
          q.number,
        );
      const options = q.options.length ? q.options : group.options;
      if (
        new Set(options.map((o) => o.label.toLowerCase())).size !==
          options.length ||
        options.some((o) => !o.label.trim() || !o.text.trim())
      )
        add(
          "option_labels",
          `Question ${q.number}: option labels must be unique and option text cannot be blank.`,
          q.number,
        );
      if (/multiple_choice|matching/.test(group.kind) && options.length < 2)
        add(
          "options",
          `Question ${q.number}: provide at least two options.`,
          q.number,
        );
      if (
        options.length &&
        q.answers.some((answer) =>
          answer
            .split(/[,;]/)
            .some(
              (label) =>
                !options.some(
                  (o) => o.label.toLowerCase() === label.trim().toLowerCase(),
                ),
            ),
        )
      )
        add(
          "answer_option",
          `Question ${q.number}: answer does not match an option label.`,
          q.number,
        );
      if (
        group.kind === "multiple_choice_multiple" &&
        !group.restriction.choices
      )
        add(
          "choices",
          `Question ${q.number}: set the number of choices.`,
          q.number,
        );
    }
    for (const group of section.groups) {
      const layout = group.layout;
      const members = section.questions.filter((q) => q.groupId === group.id);
      if (group.range) {
        const [first, last] = group.range;
        for (let number = first; number <= last; number++)
          if (!members.some((question) => question.number === number))
            add(
              "group_range_missing",
              `Questions ${first}–${last}: question ${number} was not detected. Check the source and add it if needed.`,
              number,
              group.id,
            );
        for (const question of members)
          if (question.number < first || question.number > last)
            add(
              "group_range_extra",
              `Question ${question.number} falls outside the detected range ${first}–${last}.`,
              question.number,
              group.id,
            );
      }
      if (group.confidence === "low")
        add(
          "low_confidence_group",
          "The group structure or visual placement is uncertain. Compare it with the PDF.",
          undefined,
          group.id,
          false,
        );
      if (!group.reviewed)
        add(
          "group_review",
          "Confirm the question type and layout against the source.",
          undefined,
          group.id,
        );
      if (
        /NO MORE THAN|WORD.*ONLY|choose\s+(two|three)/i.test(
          group.instructions,
        ) &&
        !group.restriction.text
      )
        add(
          "restriction_detection",
          "Instructions contain an unconfigured answer restriction.",
          undefined,
          group.id,
        );
      const references =
        layout.type === "diagram"
          ? layout.inputs.map((i) => i.number)
          : layout.type === "table"
            ? layout.rows.flatMap((row) =>
                row
                  .filter((c) => !c.hidden)
                  .flatMap((c) => blankNumbers(c.text)),
              )
            : layout.type === "flowchart"
              ? layout.nodes.flatMap((n) => blankNumbers(n.text))
              : blankNumbers(layout.text);
      if (layout.type === "table") {
        const occupied = new Set<string>();
        layout.rows.forEach((row, ri) =>
          row.forEach((cell, ci) => {
            if (cell.hidden) return;
            for (let r = ri; r < ri + cell.rowspan; r++)
              for (let c = ci; c < ci + cell.colspan; c++) {
                const key = `${r}:${c}`;
                if (!layout.rows[r]?.[c] || occupied.has(key))
                  add(
                    "table_span",
                    "Table cells overlap or extend beyond the table. Split or repair the merged cell.",
                    undefined,
                    group.id,
                  );
                occupied.add(key);
              }
          }),
        );
      }
      if (layout.type !== "questions") {
        for (const q of members)
          if (references.filter((n) => n === q.number).length !== 1)
            add(
              "input",
              `Question ${q.number} must have exactly one interactive blank in its layout.`,
              q.number,
              group.id,
            );
        for (const n of references)
          if (!members.some((q) => q.number === n))
            add(
              "orphan_input",
              `Layout input ${n} has no question in this group.`,
              n,
              group.id,
            );
      }
      if (
        group.kind === "table_completion" &&
        (layout.type !== "table" || !layout.rows.length)
      )
        add(
          "table",
          "Table completion requires a semantic table.",
          undefined,
          group.id,
        );
      if (
        group.kind === "flowchart_completion" &&
        (layout.type !== "flowchart" || !layout.nodes.length)
      )
        add(
          "flowchart",
          "Flowchart completion requires boxes and connectors.",
          undefined,
          group.id,
        );
      if (
        /map_labelling|plan_labelling|diagram_labelling/.test(group.kind) &&
        (layout.type !== "diagram" || !layout.image)
      )
        add(
          "diagram",
          "Attach a diagram and place its inputs.",
          undefined,
          group.id,
        );
      if (
        !safeAssetUrl(layout.image) ||
        layout.rows.some((row) => row.some((cell) => !safeAssetUrl(cell.image)))
      )
        add(
          "image_url",
          "Images must use an uploaded file or HTTPS URL.",
          undefined,
          group.id,
        );
      for (const input of layout.inputs)
        if (
          input.box.x + input.box.width > 100.1 ||
          input.box.y + input.box.height > 100.1
        )
          add(
            "coordinates",
            "A diagram input extends outside the image.",
            input.number,
            group.id,
          );
      for (const edge of layout.edges)
        if (
          !layout.nodes.some((n) => n.id === edge.from) ||
          !layout.nodes.some((n) => n.id === edge.to)
        )
          add(
            "edge",
            "A connector references a missing flowchart box.",
            undefined,
            group.id,
          );
    }
  }
  return warnings;
}

// Deliberately whitelist fields: authoring snapshots and source PDFs contain answers.
export function publicGroups(
  groups: AuthorDocument["sections"][number]["groups"],
) {
  return groups.map(
    ({ id, kind, instructions, options, restriction, layout }) => ({
      id,
      kind,
      instructions,
      options,
      restriction,
      layout,
      reviewed: true,
    }),
  );
}
