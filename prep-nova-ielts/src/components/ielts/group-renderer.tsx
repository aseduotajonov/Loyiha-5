"use client";
/* eslint-disable @next/next/no-img-element */
import { FlowchartView } from "./flowchart-view";
import { Fragment, useState, type DragEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Group } from "@/lib/ielts/model";
export type PublicQuestion = {
  id: string;
  number: number;
  groupId: string;
  prompt: string;
  options: { label: string; text: string }[];
};
type Option = { label: string; text: string };

const DRAG_TYPE = "application/x-prepnova-answer";

const CHOICE_DEFINITIONS = {
  true_false_not_given: [
    ["TRUE", "if the statement agrees with the information"],
    ["FALSE", "if the statement contradicts the information"],
    ["NOT GIVEN", "if there is no information on this"],
  ],
  yes_no_not_given: [
    ["YES", "if the statement agrees with the claims of the writer"],
    ["NO", "if the statement contradicts the claims of the writer"],
    [
      "NOT GIVEN",
      "if it is impossible to say what the writer thinks about this",
    ],
  ],
} as const;

/**
 * Renders one imported question group the way the computer-delivered IELTS
 * test does: a "Questions X–Y" heading, instructions with the key limits in
 * bold, and an answer control that fits the task (gaps with the question
 * number inside, drag-and-drop lists, TRUE/FALSE/NOT GIVEN choices, a single
 * "Choose TWO" block, a letter grid for maps).
 */
export function GroupRenderer({
  group,
  questions,
  values,
  onChange,
  onFocus,
  currentId,
}: {
  group: Group;
  questions: PublicQuestion[];
  values: Record<string, string>;
  onChange: (id: string, value: string) => void;
  onFocus?: (id: string) => void;
  /** The runner's current question: highlighted, and found by `data-qid` to scroll to. */
  currentId?: string;
}) {
  const [zoomed, setZoomed] = useState<string | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const [activeSlot, setActiveSlot] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  const members = questions.filter((q) => q.groupId === group.id);
  const layout = group.layout;
  const numbers = members.map((q) => q.number);
  const range =
    group.range ??
    (numbers.length ? [Math.min(...numbers), Math.max(...numbers)] : undefined);
  const choiceKind =
    group.kind === "true_false_not_given"
      ? ["TRUE", "FALSE", "NOT GIVEN"]
      : group.kind === "yes_no_not_given"
        ? ["YES", "NO", "NOT GIVEN"]
        : null;
  const isMultipleChoice = group.kind.startsWith("multiple_choice");
  const multiple = group.kind === "multiple_choice_multiple";
  // "Paragraph A" / "Label A" options carry no text of their own: answer with letters.
  const labelOnly =
    group.options.length > 0 && group.options.every(isLabelOnlyOption);
  // Imports occasionally pick up passage fragments as "options"; real lists use letters or numerals.
  const validList =
    group.options.length > 0 &&
    group.options.every((o) =>
      /^(?:[a-z]|[ivxlc]{1,6}|\d{1,2})$/i.test(o.label.trim()),
    );
  const dragList = validList && !labelOnly && !choiceKind && !isMultipleChoice;
  const reusable =
    /more than once/i.test(group.instructions) ||
    group.options.length < members.length;
  const cleaned = cleanInstructions(group.instructions, Boolean(choiceKind));
  // Imports sometimes cut the first question in two: "Which TWO features does Lou" / "mention?".
  const instructionLines = cleaned.text.split("\n");
  const lastLine = instructionLines[instructionLines.length - 1] ?? "";
  const promptHead =
    members[0] &&
    /^[a-z]/.test(members[0].prompt.trim()) &&
    lastLine &&
    !/[.?!:)]$/.test(lastLine) &&
    !/^(?:choose|write|complete|answer|match|label|look|list|do the)\b/i.test(
      lastLine,
    )
      ? lastLine
      : "";
  const instructions = {
    ...cleaned,
    text: promptHead ? instructionLines.slice(0, -1).join("\n") : cleaned.text,
  };
  const promptOf = (q: PublicQuestion) =>
    promptHead && q.id === members[0]?.id
      ? `${promptHead} ${q.prompt.trim()}`
      : q.prompt;
  const listTitle =
    instructions.listTitle ??
    (group.kind === "matching_headings"
      ? "List of Headings"
      : group.kind === "matching_sentence_endings"
        ? "List of Endings"
        : layout.type === "questions"
          ? "List of Options"
          : "List of Words");
  const restriction = group.restriction.text.trim();
  const showRestriction =
    Boolean(restriction) &&
    !dragList &&
    !multiple &&
    !instructions.text.toLowerCase().includes(restriction.toLowerCase());
  const used = new Set(members.map((q) => values[q.id]).filter(Boolean));

  function place(questionId: string, label: string, from?: string) {
    if (!reusable) {
      for (const member of members) {
        if (member.id !== questionId && values[member.id] === label) {
          onChange(member.id, "");
        }
      }
    }
    if (from && from !== questionId) onChange(from, "");
    onChange(questionId, label);
    setArmed(null);
    setActiveSlot(null);
    onFocus?.(questionId);
  }

  function startDrag(event: DragEvent, label: string, from?: string) {
    event.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ label, from }));
    event.dataTransfer.setData("text/plain", label);
    event.dataTransfer.effectAllowed = "move";
  }

  function readDrag(event: DragEvent) {
    try {
      const data = JSON.parse(event.dataTransfer.getData(DRAG_TYPE)) as {
        label?: string;
        from?: string;
      };
      return typeof data.label === "string" ? data : null;
    } catch {
      return null;
    }
  }

  function chooseOption(label: string) {
    if (activeSlot) place(activeSlot, label);
    else setArmed((current) => (current === label ? null : label));
  }

  function chooseSlot(questionId: string) {
    onFocus?.(questionId);
    if (armed) place(questionId, armed);
    else
      setActiveSlot((current) => (current === questionId ? null : questionId));
  }

  function slot(q: PublicQuestion, variant: "inline" | "block") {
    const value = values[q.id] ?? "";
    const option = group.options.find((o) => o.label === value);
    const highlighted = dropTarget === q.id || activeSlot === q.id;
    const waiting = Boolean(armed) && !value;
    return (
      <span
        data-qid={q.id}
        className={
          variant === "inline"
            ? "mx-0.5 inline-flex max-w-full items-center align-middle"
            : "flex w-full max-w-xl items-stretch"
        }
      >
        <button
          type="button"
          draggable={Boolean(value)}
          onDragStart={(event) => value && startDrag(event, value, q.id)}
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setDropTarget(q.id);
          }}
          onDragLeave={() =>
            setDropTarget((current) => (current === q.id ? null : current))
          }
          onDrop={(event) => {
            event.preventDefault();
            setDropTarget(null);
            const data = readDrag(event);
            if (data?.label) place(q.id, data.label, data.from);
          }}
          onClick={() => chooseSlot(q.id)}
          onKeyDown={(event) => {
            if (
              (event.key === "Delete" || event.key === "Backspace") &&
              value
            ) {
              event.preventDefault();
              onChange(q.id, "");
            }
          }}
          aria-label={`Question ${q.number}: ${
            option ? `${option.label} ${option.text}` : "no answer yet"
          }`}
          aria-pressed={activeSlot === q.id}
          className={`min-h-9 min-w-0 rounded-md border-2 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            variant === "inline"
              ? "min-w-[7rem] px-2 py-0.5"
              : "flex-1 px-3 py-1.5"
          } ${
            value
              ? "cursor-grab border-primary/50 bg-primary-subtle text-foreground active:cursor-grabbing"
              : "border-dashed border-slate-400 bg-white text-muted-foreground"
          } ${highlighted ? "border-primary! ring-2 ring-primary/25" : ""} ${
            waiting ? "border-primary/60 bg-primary-subtle/40" : ""
          }`}
        >
          {value ? (
            variant === "inline" ? (
              <span className="font-semibold">{option?.text ?? value}</span>
            ) : (
              <span className="flex gap-2.5">
                <strong className="shrink-0">{value}</strong>
                {option && !isLabelOnlyOption(option) ? (
                  <span className="min-w-0">{option.text}</span>
                ) : null}
              </span>
            )
          ) : variant === "inline" ? (
            <strong className="block text-center text-slate-500">
              {q.number}
            </strong>
          ) : (
            <span className="text-xs">
              {waiting ? "Place here" : "Drop answer here"}
            </span>
          )}
        </button>
        {value ? (
          <button
            type="button"
            onClick={() => onChange(q.id, "")}
            aria-label={`Clear answer for question ${q.number}`}
            className="ml-1 grid w-7 shrink-0 place-items-center rounded-md text-base leading-none text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            ×
          </button>
        ) : null}
      </span>
    );
  }

  function input(number: number, width = 14, selection = false) {
    const q = members.find((q) => q.number === number);
    if (!q)
      return (
        <span className="text-red-700 dark:text-red-400">
          [Missing question {number}]
        </span>
      );
    if (dragList && !selection) return slot(q, "inline");
    const options = q.options.length ? q.options : group.options;
    const value = values[q.id] ?? "";
    const common = {
      "aria-label": `Answer for question ${number}`,
      "data-qid": q.id,
      value,
      onFocus: () => onFocus?.(q.id),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        onChange(q.id, e.target.value),
      className: `mx-0.5 inline-block h-8 max-w-full rounded-md border border-slate-400! bg-card! px-2 align-middle text-sm text-foreground placeholder:font-bold placeholder:text-muted-foreground dark:border-input! focus:border-primary! focus:outline-none focus:ring-2 focus:ring-primary/30 ${
        value ? "text-left" : "text-center"
      } ${q.id === currentId ? "border-primary! ring-2 ring-primary/20" : ""}`,
      style: { width: `${width}ch` },
    };
    return selection && options.length ? (
      <select {...common}>
        <option value="">{number}</option>
        {options.map((o) => (
          <option key={o.label} value={o.label}>
            {o.label}
          </option>
        ))}
      </select>
    ) : (
      <input
        {...common}
        placeholder={String(number)}
        autoComplete="off"
        spellCheck={false}
      />
    );
  }

  function text(value: string) {
    return value.split(/(\[\[\d+(?::\d+)?\]\])/g).map((part, i) => {
      const match = part.match(/^\[\[(\d+)(?::(\d+))?\]\]$/);
      return (
        <Fragment key={i}>
          {match
            ? input(
                Number(match[1]),
                Math.min(40, Math.max(6, Number(match[2]) || 14)),
              )
            : part}
        </Fragment>
      );
    });
  }

  function choicePills(q: PublicQuestion, choices: string[]) {
    const value = values[q.id] ?? "";
    return (
      <div
        className="flex flex-wrap gap-2 pl-9"
        role="radiogroup"
        aria-label={`Question ${q.number}`}
      >
        {choices.map((choice) => (
          <label
            key={choice}
            className={`min-w-11 cursor-pointer rounded-lg border px-3.5 py-1.5 text-center text-sm font-semibold transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
              value === choice
                ? "border-primary bg-primary text-primary-foreground"
                : "border-slate-300 bg-white text-foreground hover:border-primary/50 hover:bg-primary-subtle"
            }`}
          >
            <input
              type="radio"
              name={q.id}
              value={choice}
              aria-label={`Question ${q.number}: ${choice}`}
              checked={value === choice}
              onChange={() => onChange(q.id, choice)}
              onClick={() => value === choice && onChange(q.id, "")}
              className="sr-only"
            />
            {choice}
          </label>
        ))}
      </div>
    );
  }

  function optionCards(
    name: string,
    options: Option[],
    selected: string[],
    onToggle: (label: string, checked: boolean) => void,
    checkbox: boolean,
    limitReached = false,
  ) {
    return (
      <div className="grid gap-2 pl-9">
        {options.map((o) => {
          const checked = selected.includes(o.label);
          const blocked = checkbox && limitReached && !checked;
          return (
            <label
              key={o.label}
              className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 text-sm transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
                checked
                  ? "border-primary bg-primary-subtle"
                  : blocked
                    ? "cursor-not-allowed border-border bg-muted/40 opacity-60"
                    : "cursor-pointer border-slate-300 bg-white hover:border-primary/50"
              }`}
            >
              <input
                type={checkbox ? "checkbox" : "radio"}
                name={name}
                checked={checked}
                disabled={blocked}
                onChange={(e) => onToggle(o.label, e.target.checked)}
                onClick={() => !checkbox && checked && onToggle(o.label, false)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
              />
              <span className="text-foreground">
                <strong className="mr-2">{o.label}</strong>
                {o.text}
              </span>
            </label>
          );
        })}
      </div>
    );
  }

  function questionLegend(number: ReactNode, prompt: string) {
    return (
      <legend className="flex gap-3 text-[0.95rem] leading-6 text-foreground">
        <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-md bg-primary-subtle px-1.5 text-xs font-bold text-primary">
          {number}
        </span>
        <span className="min-w-0">{cleanPrompt(prompt)}</span>
      </legend>
    );
  }

  const mapGrid =
    labelOnly && Boolean(layout.image) && layout.type === "questions";
  // A map or picture sits beside its questions when there is room, so it stays in view while answering.
  const sideImage = layout.type !== "diagram" ? layout.image : undefined;
  const isCurrent = (...ids: string[]) =>
    Boolean(currentId) && ids.includes(currentId!);

  const answers = (
    <>
      {dragList && (
        // Stays at the top of the questions pane, so the last questions can still be answered by dragging.
        <div
          className="sticky top-0 z-10 rounded-lg border border-border bg-white shadow-sm"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const data = readDrag(event);
            if (data?.from) onChange(data.from, "");
          }}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border bg-muted/40 px-3 py-2">
            <p className="text-sm font-bold text-foreground">{listTitle}</p>
            <p className="text-xs text-muted-foreground">
              Drag an answer into a box, or tap an answer and then a box.
            </p>
          </div>
          <ul
            className={`grid max-h-[40vh] gap-2 overflow-y-auto p-3 text-sm leading-6 ${
              layout.type === "questions" && group.kind !== "matching_features"
                ? ""
                : "sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]"
            }`}
          >
            {group.options.map((o) => {
              const isUsed = !reusable && used.has(o.label);
              return (
                <li key={o.label}>
                  <button
                    type="button"
                    draggable
                    onDragStart={(event) => startDrag(event, o.label)}
                    onClick={() => chooseOption(o.label)}
                    aria-pressed={armed === o.label}
                    className={`flex w-full cursor-grab items-start gap-2.5 rounded-md border px-3 py-1.5 text-left transition active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      armed === o.label
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : isUsed
                          ? "border-border bg-muted/40 text-muted-foreground"
                          : "border-slate-300 bg-white text-foreground hover:border-primary/50 hover:shadow-sm"
                    }`}
                  >
                    <strong className="w-7 shrink-0">{o.label}</strong>
                    <span className="min-w-0">{o.text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {layout.type === "inline" && (
        <div className="whitespace-pre-wrap leading-[2.25]">
          {text(layout.text)}
        </div>
      )}
      {layout.type === "table" && (
        <div className="max-w-full overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <tbody>
              {layout.rows.map((row, ri) => (
                <tr key={ri}>
                  {row.map(
                    (cell, ci) =>
                      !cell.hidden && (
                        <td
                          key={ci}
                          colSpan={cell.colspan}
                          rowSpan={cell.rowspan}
                          className="min-w-24 whitespace-pre-wrap border border-slate-300 p-3 leading-8"
                          style={{
                            textAlign: cell.align,
                            fontWeight: cell.bold ? 700 : 400,
                          }}
                        >
                          {text(cell.text)}
                          {cell.image && (
                            <button
                              type="button"
                              onClick={() => setZoomed(cell.image!)}
                              className="block cursor-zoom-in rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              aria-label="Enlarge the table illustration"
                            >
                              <img
                                src={cell.image}
                                alt="Table illustration"
                                className="max-h-48 max-w-full"
                              />
                            </button>
                          )}
                        </td>
                      ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {layout.type === "flowchart" && (
        <FlowchartView layout={layout} renderText={text} />
      )}
      {layout.type === "diagram" && (
        <div className="overflow-x-auto">
          <div className="relative min-w-[360px]">
            {layout.image ? (
              <img
                src={layout.image}
                alt="Question map or diagram"
                className="block h-auto w-full"
              />
            ) : (
              <div className="aspect-[4/3] bg-slate-100 p-4">
                Diagram image required
              </div>
            )}
            {layout.inputs.map((box, i) => (
              <div
                key={i}
                className="absolute flex items-center overflow-hidden [&_input]:w-full! [&_select]:w-full! [&>span]:w-full"
                style={{
                  left: `${box.box.x}%`,
                  top: `${box.box.y}%`,
                  width: `${box.box.width}%`,
                  height: `${box.box.height}%`,
                }}
              >
                {input(box.number, 12, box.mode === "select")}
              </div>
            ))}
          </div>
        </div>
      )}
      {layout.type === "questions" && mapGrid && (
        <div className="max-w-full overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="border border-slate-300 bg-muted/50 p-2 text-left font-semibold">
                  <span className="sr-only">Question</span>
                </th>
                {group.options.map((o) => (
                  <th
                    key={o.label}
                    className="w-10 border border-slate-300 bg-muted/50 p-2 text-center font-bold"
                  >
                    {o.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {members.map((q) => (
                <tr
                  key={q.id}
                  data-qid={q.id}
                  onFocus={() => onFocus?.(q.id)}
                  className={
                    isCurrent(q.id) ? "bg-primary-subtle/50" : undefined
                  }
                >
                  <th className="border border-slate-300 p-2 text-left font-normal">
                    <span className="mr-2 font-bold">{q.number}</span>
                    {cleanPrompt(promptOf(q))}
                  </th>
                  {group.options.map((o) => (
                    <td
                      key={o.label}
                      className="border border-slate-300 p-0 text-center"
                    >
                      <label className="grid h-10 cursor-pointer place-items-center hover:bg-primary-subtle">
                        <input
                          type="radio"
                          name={q.id}
                          checked={values[q.id] === o.label}
                          onChange={() => onChange(q.id, o.label)}
                          onClick={() =>
                            values[q.id] === o.label && onChange(q.id, "")
                          }
                          aria-label={`Question ${q.number}: ${o.label}`}
                          className="h-4 w-4 accent-primary"
                        />
                      </label>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {layout.type === "questions" && !mapGrid && multiple && (
        <ol className="divide-y divide-border/70">
          {samePromptBlocks(members).map((block) => {
            const first = block[0];
            const last = block[block.length - 1];
            const options = first.options.length
              ? first.options
              : validList
                ? group.options
                : [];
            const selected = (values[first.id] ?? "")
              .split(",")
              .filter(Boolean);
            const limit =
              group.restriction.choices ??
              (block.length > 1 ? block.length : wordNumber(promptOf(first)));
            return (
              <li
                key={first.id}
                data-qid={block.map((q) => q.id).join(" ")}
                className={`-mx-2 rounded-lg px-2 py-4 transition-colors ${
                  isCurrent(...block.map((q) => q.id))
                    ? "bg-primary-subtle/40"
                    : ""
                }`}
                onFocus={() => onFocus?.(first.id)}
              >
                <fieldset className="min-w-0 space-y-3">
                  {questionLegend(
                    first === last
                      ? first.number
                      : `${first.number}–${last.number}`,
                    promptOf(first),
                  )}
                  {limit ? (
                    <p
                      className="pl-9 text-xs font-semibold text-muted-foreground"
                      aria-live="polite"
                    >
                      {selected.length} of {limit} selected
                    </p>
                  ) : null}
                  {optionCards(
                    first.id,
                    options,
                    selected,
                    (label, checked) => {
                      const next = checked
                        ? [...selected, label]
                        : selected.filter((v) => v !== label);
                      const ordered = options
                        .map((o) => o.label)
                        .filter((l) => next.includes(l))
                        .join(",");
                      for (const q of block) onChange(q.id, ordered);
                    },
                    true,
                    Boolean(limit) && selected.length >= (limit ?? 0),
                  )}
                </fieldset>
              </li>
            );
          })}
        </ol>
      )}
      {layout.type === "questions" && !mapGrid && !multiple && (
        <ol className="divide-y divide-border/70">
          {members.map((q) => {
            const value = values[q.id] ?? "";
            const options = q.options.length
              ? q.options
              : validList && !labelOnly
                ? group.options
                : [];
            return (
              <li
                key={q.id}
                data-qid={q.id}
                className={`-mx-2 rounded-lg px-2 transition-colors ${
                  dragList && !q.options.length ? "py-2.5" : "py-4"
                } ${isCurrent(q.id) ? "bg-primary-subtle/40" : ""}`}
                onFocus={() => onFocus?.(q.id)}
              >
                {dragList && !q.options.length && !choiceKind ? (
                  // Prompt and drop box on one row: a whole group fits under the answer list.
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <p className="flex min-w-[12rem] flex-1 gap-3 text-[0.95rem] leading-6 text-foreground">
                      <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-md bg-primary-subtle px-1.5 text-xs font-bold text-primary">
                        {q.number}
                      </span>
                      <span className="min-w-0">
                        {cleanPrompt(promptOf(q))}
                      </span>
                    </p>
                    <div className="w-full pl-9 sm:w-80 sm:pl-0">
                      {slot(q, "block")}
                    </div>
                  </div>
                ) : (
                  <fieldset className="min-w-0 space-y-3">
                    {questionLegend(q.number, promptOf(q))}
                    {choiceKind ? (
                      choicePills(q, choiceKind)
                    ) : labelOnly && !q.options.length ? (
                      choicePills(
                        q,
                        group.options.map((o) => o.label),
                      )
                    ) : dragList && !q.options.length ? (
                      <div className="pl-9">{slot(q, "block")}</div>
                    ) : options.length ? (
                      optionCards(
                        q.id,
                        options,
                        value ? [value] : [],
                        (label, checked) =>
                          onChange(q.id, checked ? label : ""),
                        false,
                      )
                    ) : (
                      <div className="pl-9">{input(q.number, 26)}</div>
                    )}
                  </fieldset>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );

  return (
    <section
      className="min-w-0 space-y-5 rounded-xl border border-border bg-white p-4 sm:p-5"
      aria-label={`${group.kind.replaceAll("_", " ")} question group`}
    >
      <header className="space-y-3">
        {range ? (
          <h3 className="text-base font-bold text-foreground">
            {range[0] === range[1]
              ? `Question ${range[0]}`
              : `Questions ${range[0]}–${range[1]}`}
          </h3>
        ) : null}
        {instructions.text || showRestriction || choiceKind ? (
          <div className="space-y-2 rounded-lg border-l-4 border-primary/40 bg-muted/50 px-3.5 py-3 text-sm leading-6 text-foreground/85">
            {instructions.text.split("\n").map((line, i) => (
              <p key={i}>{emphasize(line)}</p>
            ))}
            {showRestriction ? <p>{emphasize(restriction)}</p> : null}
            {choiceKind ? (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 pt-1">
                {CHOICE_DEFINITIONS[
                  group.kind as keyof typeof CHOICE_DEFINITIONS
                ].map(([term, meaning]) => (
                  <Fragment key={term}>
                    <dt className="font-bold text-foreground">{term}</dt>
                    <dd>{meaning}</dd>
                  </Fragment>
                ))}
              </dl>
            ) : null}
          </div>
        ) : null}
      </header>
      {sideImage ? (
        <div className="@container">
          <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] @3xl:items-start">
            <figure className="relative rounded-lg border border-slate-200 bg-slate-50 p-2 @3xl:sticky @3xl:top-2">
              <button
                type="button"
                onClick={() => setZoomed(sideImage)}
                className="block w-full cursor-zoom-in rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Enlarge the map or diagram"
              >
                <img
                  src={sideImage}
                  alt="Question map or diagram"
                  className="mx-auto block max-h-[60vh] w-auto max-w-full rounded @3xl:max-h-[75vh]"
                />
              </button>
              <figcaption className="mt-1.5 text-center text-xs text-muted-foreground">
                Click the picture to enlarge it
              </figcaption>
            </figure>
            <div className="min-w-0 space-y-5">{answers}</div>
          </div>
        </div>
      ) : (
        answers
      )}
      {zoomed && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Enlarged picture"
              className="fixed inset-0 z-[100] grid cursor-zoom-out place-items-center bg-black/80 p-4"
              onClick={() => setZoomed(null)}
              onKeyDown={(event) => event.key === "Escape" && setZoomed(null)}
            >
              <img
                src={zoomed}
                alt="Enlarged map or diagram"
                className="max-h-full max-w-full rounded bg-white object-contain"
              />
              <button
                type="button"
                autoFocus
                onClick={() => setZoomed(null)}
                className="absolute right-4 top-4 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Close ✕
              </button>
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}

/** Brings the current question into view in a grouped questions pane (footer, Next and Previous jumps). */
export function scrollToQuestion(
  root: HTMLElement | null,
  questionId: string | undefined,
) {
  if (!root || !questionId) return;
  const target = Array.from(
    root.querySelectorAll<HTMLElement>("[data-qid]"),
  ).find((el) => (el.dataset.qid ?? "").split(" ").includes(questionId));
  if (!target || target.contains(document.activeElement)) return;
  target.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function isLabelOnlyOption(option: Option) {
  const text = option.text.trim();
  return (
    !text ||
    text === option.label ||
    text === `Label ${option.label}` ||
    text === `Paragraph ${option.label}`
  );
}

/** Consecutive questions that share a prompt are one "Choose TWO" task. */
function samePromptBlocks(members: PublicQuestion[]) {
  const blocks: PublicQuestion[][] = [];
  for (const q of members) {
    const previous = blocks[blocks.length - 1];
    if (previous && cleanPrompt(previous[0].prompt) === cleanPrompt(q.prompt)) {
      previous.push(q);
    } else {
      blocks.push([q]);
    }
  }
  return blocks;
}

function cleanPrompt(prompt: string) {
  return prompt.replace(/\s*\((?:select|choose)\s+\d+\)\s*$/i, "").trim();
}

function wordNumber(text: string) {
  const match = text.match(/\b(TWO|THREE|FOUR|FIVE)\b/);
  return match
    ? { TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 }[
        match[1] as "TWO" | "THREE" | "FOUR" | "FIVE"
      ]
    : undefined;
}

/**
 * Imported instructions come from paper tests: drop what does not apply on
 * screen (the "Questions X–Y" line shown as the heading, answer-sheet
 * directions, watermarks) and re-join lines broken by the PDF layout.
 */
export function cleanInstructions(raw: string, hasChoiceTable: boolean) {
  let listTitle: string | undefined;
  const lines: string[] = [];
  for (const original of raw.split("\n")) {
    let line = original
      .replace(
        /^(?:(?:SECTION|PART)\s+\d+\s*)?Questions?\s+\d+(?:\s*(?:[–—-]|and|to)\s*\d+)?\s*/i,
        "",
      )
      .replace(/\b(?:Zalo\s*\d[\d\s]*|FB\.co[mn]\/\S+)/gi, "")
      .replace(
        /\s*Write (?:your|the) (?:answers?|(?:correct )?letters?|numbers?) in box(?:es)?[^.]*?on your answer sheet\.?/gi,
        "",
      )
      .replace(
        /,?\s*in box(?:es)?\s+\d+(?:\s*[–—-]\s*\d+)?\s+on your answer sheet/gi,
        "",
      )
      .replace(/\s+([.,?])/g, "$1")
      .trim();
    if (/^(?:SECTION|PART)\s+\d+$/i.test(line)) line = "";
    if (/^\(?(?:type the letter|drag (?:a|the) word)/i.test(line)) line = "";
    const title = line.match(/^List of [A-Za-z ]{2,30}$/);
    if (title) {
      listTitle = title[0];
      line = "";
    }
    if (line) lines.push(line);
  }
  let text = lines
    .join("\n")
    .replace(/([^.:?!\n])\n(?=[a-z(])/g, "$1 ")
    .trim();
  if (hasChoiceTable) {
    // The TRUE / FALSE / NOT GIVEN meanings are shown once, as a table, below.
    // Papers word them in many ways ("Write TRUE if…", one per line, "In boxes
    // 1–6 on your answer sheet, write:"): keep only the task question before them.
    const question = text.match(/^[\s\S]*?\bagree with\b[\s\S]*?\?/i);
    text = (
      question
        ? question[0]
        : text.replace(
            /[,;]?\s*(?:(?:[Ww]rite|[Cc]hoose)\s+)?\b(?:TRUE|YES)\b(?=[\s\S]*\bNOT\s+GIVEN\b)[\s\S]*$/,
            "",
          )
    )
      .replace(/\s*\n\s*/g, " ")
      .trim();
  }
  return { text, listTitle };
}

const EMPHASIS =
  /(\b[A-Z]{2,}(?:\/[A-Z]{2,})?(?:\s+(?:A\s+)?[A-Z]{2,}(?:\/[A-Z]{2,})?)*\b)/g;

/** CD IELTS sets word limits and answer keywords (NO MORE THAN TWO WORDS, TRUE, NOT GIVEN) in bold. */
export function emphasize(text: string): ReactNode {
  return text.split(EMPHASIS).map((part, i) =>
    i % 2 ? (
      <strong key={i} className="font-bold text-foreground">
        {part}
      </strong>
    ) : (
      part
    ),
  );
}
