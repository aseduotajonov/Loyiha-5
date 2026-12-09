"use client";
/* eslint-disable @next/next/no-img-element */
import { FlowchartView } from "./flowchart-view";
import { Fragment } from "react";
import type { Group } from "@/lib/ielts/model";
export type PublicQuestion = {
  id: string;
  number: number;
  groupId: string;
  prompt: string;
  options: { label: string; text: string }[];
};
export function GroupRenderer({
  group,
  questions,
  values,
  onChange,
  onFocus,
}: {
  group: Group;
  questions: PublicQuestion[];
  values: Record<string, string>;
  onChange: (id: string, value: string) => void;
  onFocus?: (id: string) => void;
}) {
  const members = questions.filter((q) => q.groupId === group.id);
  function input(number: number, width = 14, selection = false) {
    const q = members.find((q) => q.number === number);
    if (!q)
      return <span className="text-red-700">[Missing question {number}]</span>;
    const options = q.options.length ? q.options : group.options;
    const common = {
      "aria-label": `Answer for question ${number}`,
      value: values[q.id] ?? "",
      onFocus: () => onFocus?.(q.id),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        onChange(q.id, e.target.value),
      className:
        "inline-block max-w-full rounded border border-slate-400 bg-white px-2 py-1 text-sm text-slate-900 focus:ring-2 focus:ring-primary",
      style: { width: `${width}ch` },
    };
    return (
      <label className="inline-flex max-w-full items-center gap-1">
        <span className="text-xs font-bold">{number}</span>
        {selection && options.length ? (
          <select {...common}>
            <option value="">Select</option>
            {options.map((o) => (
              <option key={o.label} value={o.label}>
                {o.label}
              </option>
            ))}
          </select>
        ) : (
          <input {...common} autoComplete="off" />
        )}
      </label>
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
                Math.min(40, Math.max(4, Number(match[2]) || 14)),
              )
            : part}
        </Fragment>
      );
    });
  }
  const layout = group.layout;
  const isLabelOnlyOptions =
    group.options.length > 0 &&
    group.options.every((o) => o.text === `Label ${o.label}`);
  return (
    <section
      className="min-w-0 space-y-4 rounded-xl border border-border bg-white p-4"
      aria-label={`${group.kind.replaceAll("_", " ")} question group`}
    >
      <p className="whitespace-pre-wrap font-medium">{group.instructions}</p>
      {group.restriction.text && (
        <p className="text-sm font-semibold">{group.restriction.text}</p>
      )}
      {layout.type !== "diagram" && layout.image && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-2">
          <img
            src={layout.image}
            alt="Question map or diagram"
            className="mx-auto block max-h-[520px] w-auto max-w-full rounded"
          />
        </div>
      )}
      {group.options.length > 0 && !isLabelOnlyOptions && (
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {group.options.map((o) => (
            <li key={o.label}>
              <strong>{o.label}</strong> {o.text}
            </li>
          ))}
        </ul>
      )}
      {layout.type === "inline" && (
        <div className="whitespace-pre-wrap leading-loose">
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
                          className="min-w-24 whitespace-pre-wrap border border-slate-300 p-3"
                          style={{
                            textAlign: cell.align,
                            fontWeight: cell.bold ? 700 : 400,
                          }}
                        >
                          {text(cell.text)}
                          {cell.image && (
                            <img
                              src={cell.image}
                              alt="Table illustration"
                              className="max-h-48 max-w-full"
                            />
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
                className="absolute flex items-center overflow-hidden [&_input]:w-full [&_label]:w-full [&_select]:w-full"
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
      {layout.type === "questions" &&
        members.map((q) => {
          const options = q.options.length ? q.options : group.options;
          const choices =
            group.kind === "true_false_not_given"
              ? ["TRUE", "FALSE", "NOT GIVEN"]
              : group.kind === "yes_no_not_given"
                ? ["YES", "NO", "NOT GIVEN"]
                : null;
          return (
            <fieldset
              key={q.id}
              className="space-y-2 rounded border border-border p-3"
              onFocus={() => onFocus?.(q.id)}
            >
              <legend className="px-1 font-medium">
                {q.number}. {q.prompt}
              </legend>
              {choices ? (
                <select
                  aria-label={`Answer for question ${q.number}`}
                  className="rounded border p-2"
                  value={values[q.id] ?? ""}
                  onChange={(e) => onChange(q.id, e.target.value)}
                >
                  <option value="">Select</option>
                  {choices.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              ) : options.length ? (
                <div
                  className={
                    isLabelOnlyOptions && !q.options.length
                      ? "flex flex-wrap gap-2"
                      : undefined
                  }
                >
                  {options.map((o) => {
                    const multiple = group.kind === "multiple_choice_multiple";
                    const selected = (values[q.id] ?? "")
                      .split(",")
                      .filter(Boolean);
                    const compactLabelOnly =
                      isLabelOnlyOptions && !q.options.length && !multiple;
                    return (
                      <label
                        className={
                          compactLabelOnly
                            ? "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-sm hover:bg-slate-50"
                            : "flex items-start gap-2 py-1"
                        }
                        key={o.label}
                      >
                        <input
                          type={multiple ? "checkbox" : "radio"}
                          name={q.id}
                          checked={
                            multiple
                              ? selected.includes(o.label)
                              : values[q.id] === o.label
                          }
                          onChange={(e) =>
                            onChange(
                              q.id,
                              multiple
                                ? (e.target.checked
                                    ? [...selected, o.label]
                                    : selected.filter((v) => v !== o.label)
                                  ).join(",")
                                : o.label,
                            )
                          }
                          className={compactLabelOnly ? "" : "mt-1"}
                        />
                        <span>
                          {compactLabelOnly ? o.label : `${o.label}. ${o.text}`}
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                input(q.number)
              )}
            </fieldset>
          );
        })}
    </section>
  );
}
