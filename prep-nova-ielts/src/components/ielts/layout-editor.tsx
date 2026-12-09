"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { newId, type Layout } from "@/lib/ielts/model";
const cell = () => ({
  text: "",
  rowspan: 1,
  colspan: 1,
  hidden: false,
  align: "left" as const,
  bold: false,
  image: "",
});
export function LayoutEditor({
  layout,
  onChange,
}: {
  layout: Layout;
  onChange: (layout: Layout) => void;
}) {
  const [selected, setSelected] = useState<[number, number]>([0, 0]);
  const [inputIndex, setInputIndex] = useState(0);
  const [mobile, setMobile] = useState(false);
  const patch = (value: Partial<Layout>) => onChange({ ...layout, ...value });
  function updateCell(value: Partial<Layout["rows"][number][number]>) {
    const rows = structuredClone(layout.rows);
    if (rows[selected[0]]?.[selected[1]]) {
      Object.assign(rows[selected[0]][selected[1]], value);
      patch({ rows });
    }
  }
  const current = layout.rows[selected[0]]?.[selected[1]];
  async function upload(file?: File) {
    if (!file) return;
    const form = new FormData();
    form.set("file", file);
    const response = await fetch("/api/admin/writing/upload", {
      method: "POST",
      body: form,
    });
    const body = await response.json();
    if (!response.ok) {
      window.alert(body.error);
      return;
    }
    patch({ image: body.url });
  }
  return (
    <div className="space-y-3 rounded-lg bg-slate-50 p-3">
      <label className="grid gap-1 text-sm">
        Layout
        <select
          className="rounded border bg-white p-2"
          value={layout.type}
          onChange={(e) => patch({ type: e.target.value as Layout["type"] })}
        >
          {["questions", "inline", "table", "flowchart", "diagram"].map(
            (type) => (
              <option key={type}>{type}</option>
            ),
          )}
        </select>
      </label>
      <p className="text-xs text-slate-600">
        Insert a blank with [[12]] or [[12:20]] for question 12 with a
        20-character input width. Accepted answers are edited in the question
        below.
      </p>
      {layout.type === "inline" && (
        <textarea
          aria-label="Continuous completion text"
          className="min-h-40 w-full rounded border p-2"
          value={layout.text}
          onChange={(e) => patch({ text: e.target.value })}
        />
      )}
      {layout.type === "table" && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                patch({
                  rows: [
                    ...layout.rows,
                    Array.from({ length: layout.rows[0]?.length || 2 }, cell),
                  ],
                })
              }
            >
              Add row
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                patch({
                  rows: layout.rows.length
                    ? layout.rows.map((row) => [...row, cell()])
                    : [[cell(), cell()]],
                })
              }
            >
              Add column
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (confirm("Remove selected row?"))
                  patch({
                    rows: layout.rows.filter((_, i) => i !== selected[0]),
                  });
              }}
            >
              Remove row
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (confirm("Remove selected column?"))
                  patch({
                    rows: layout.rows.map((row) =>
                      row.filter((_, i) => i !== selected[1]),
                    ),
                  });
              }}
            >
              Remove column
            </Button>
          </div>
          <div className="overflow-auto">
            <table className="w-full border-collapse">
              <tbody>
                {layout.rows.map((row, ri) => (
                  <tr key={ri}>
                    {row.map(
                      (c, ci) =>
                        !c.hidden && (
                          <td
                            key={ci}
                            rowSpan={c.rowspan}
                            colSpan={c.colspan}
                            className={`border p-1 ${selected[0] === ri && selected[1] === ci ? "bg-blue-100" : ""}`}
                          >
                            <textarea
                              aria-label={`Row ${ri + 1} column ${ci + 1}`}
                              className="min-w-24 w-full border bg-white p-2 text-sm"
                              value={c.text}
                              onFocus={() => setSelected([ri, ci])}
                              onChange={(e) => {
                                const rows = structuredClone(layout.rows);
                                rows[ri][ci].text = e.target.value;
                                patch({ rows });
                              }}
                            />
                          </td>
                        ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {current && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span>
                Cell {selected[0] + 1}:{selected[1] + 1}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const rows = structuredClone(layout.rows);
                  const [r, c] = selected;
                  const next = rows[r][c + current.colspan];
                  if (
                    !next ||
                    next.hidden ||
                    current.rowspan > 1 ||
                    next.rowspan > 1
                  )
                    return;
                  rows[r][c].text += ` ${next.text}`;
                  next.text = "";
                  rows[r][c].colspan += next.colspan;
                  next.hidden = true;
                  patch({ rows });
                }}
              >
                Merge right
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const rows = structuredClone(layout.rows);
                  const [r, c] = selected;
                  const next = rows[r + current.rowspan]?.[c];
                  if (!next || next.hidden || next.colspan !== current.colspan)
                    return;
                  rows[r][c].text += `\n${next.text}`;
                  next.text = "";
                  rows[r][c].rowspan += next.rowspan;
                  next.hidden = true;
                  patch({ rows });
                }}
              >
                Merge down
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const rows = structuredClone(layout.rows);
                  const [r, c] = selected;
                  for (let y = r; y < r + current.rowspan; y++)
                    for (let x = c; x < c + current.colspan; x++)
                      if (rows[y]?.[x])
                        rows[y][x] = {
                          ...rows[y][x],
                          hidden: false,
                          colspan: 1,
                          rowspan: 1,
                        };
                  patch({ rows });
                }}
              >
                Split cell
              </Button>
              <label>
                Blank number{" "}
                <input
                  type="number"
                  min="1"
                  className="w-16 border p-1"
                  onChange={(e) => {
                    if (Number(e.target.value))
                      updateCell({ text: `[[${Number(e.target.value)}]]` });
                  }}
                />
              </label>
              <select
                aria-label="Cell alignment"
                value={current.align}
                onChange={(e) =>
                  updateCell({
                    align: e.target.value as "left" | "center" | "right",
                  })
                }
              >
                {["left", "center", "right"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <label>
                <input
                  type="checkbox"
                  checked={current.bold}
                  onChange={(e) => updateCell({ bold: e.target.checked })}
                />{" "}
                Bold
              </label>
              <input
                aria-label="Cell image URL"
                placeholder="Cell image URL"
                className="border p-1"
                value={current.image}
                onChange={(e) => updateCell({ image: e.target.value })}
              />
            </div>
          )}
        </>
      )}
      {layout.type === "flowchart" && (
        <>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                patch({
                  nodes: [...layout.nodes, { id: newId(), text: "New stage" }],
                })
              }
            >
              Add box
            </Button>
            <select
              aria-label="Flowchart direction"
              value={layout.direction}
              onChange={(e) =>
                patch({ direction: e.target.value as Layout["direction"] })
              }
            >
              <option>vertical</option>
              <option>horizontal</option>
            </select>
          </div>
          {layout.nodes.map((node, i) => (
            <div key={node.id} className="rounded border p-2">
              <label className="grid gap-1">
                Stage {i + 1}
                <textarea
                  className="border p-2"
                  value={node.text}
                  onChange={(e) =>
                    patch({
                      nodes: layout.nodes.map((n) =>
                        n.id === node.id ? { ...n, text: e.target.value } : n,
                      ),
                    })
                  }
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!i}
                  onClick={() => {
                    const nodes = [...layout.nodes];
                    [nodes[i - 1], nodes[i]] = [nodes[i], nodes[i - 1]];
                    patch({ nodes });
                  }}
                >
                  Move up
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (confirm("Remove this box?"))
                      patch({
                        nodes: layout.nodes.filter((n) => n.id !== node.id),
                        edges: layout.edges.filter(
                          (e) => e.from !== node.id && e.to !== node.id,
                        ),
                      });
                  }}
                >
                  Remove
                </Button>
                {layout.nodes
                  .filter((n) => n.id !== node.id)
                  .map((n) => (
                    <label key={n.id} className="text-xs">
                      <input
                        type="checkbox"
                        checked={layout.edges.some(
                          (e) => e.from === node.id && e.to === n.id,
                        )}
                        onChange={(e) =>
                          patch({
                            edges: e.target.checked
                              ? [...layout.edges, { from: node.id, to: n.id }]
                              : layout.edges.filter(
                                  (edge) =>
                                    !(
                                      edge.from === node.id && edge.to === n.id
                                    ),
                                ),
                          })
                        }
                      />{" "}
                      → Stage {layout.nodes.indexOf(n) + 1}
                    </label>
                  ))}
              </div>
            </div>
          ))}
        </>
      )}
      {layout.type === "diagram" && (
        <>
          <label className="grid gap-1 text-sm">
            Diagram image
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void upload(e.target.files?.[0])}
            />
            <input
              className="border p-2"
              placeholder="Uploaded or HTTPS image URL"
              value={layout.image}
              onChange={(e) => patch({ image: e.target.value })}
            />
          </label>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setMobile(!mobile)}
          >
            {mobile ? "Desktop layout" : "Mobile layout"}
          </Button>
          <p className="text-xs">
            Click the background to add an input. Drag a numbered box to move
            it. Set width and height below to resize.
          </p>
          <div className="max-w-full overflow-auto">
            <div
              className="relative"
              style={{ width: mobile ? 375 : "100%", minWidth: 320 }}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                patch({
                  inputs: [
                    ...layout.inputs,
                    {
                      number: 1,
                      mode: "text",
                      box: {
                        x: Math.min(
                          80,
                          ((e.clientX - rect.left) / rect.width) * 100,
                        ),
                        y: Math.min(
                          90,
                          ((e.clientY - rect.top) / rect.height) * 100,
                        ),
                        width: 20,
                        height: 8,
                      },
                    },
                  ],
                });
                setInputIndex(layout.inputs.length);
              }}
            >
              {layout.image ? (
                <img
                  src={layout.image}
                  alt="Diagram editor background"
                  className="w-full"
                  draggable={false}
                />
              ) : (
                <div className="aspect-[4/3] bg-slate-200" />
              )}
              {layout.inputs.map((item, i) => (
                <button
                  key={i}
                  type="button"
                  className={`absolute touch-none border-2 bg-white/80 text-xs ${inputIndex === i ? "border-blue-600" : "border-slate-400"}`}
                  style={{
                    left: `${item.box.x}%`,
                    top: `${item.box.y}%`,
                    width: `${item.box.width}%`,
                    height: `${item.box.height}%`,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setInputIndex(i);
                  }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setInputIndex(i);
                  }}
                  onPointerMove={(e) => {
                    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                    const rect =
                      e.currentTarget.parentElement!.getBoundingClientRect();
                    patch({
                      inputs: layout.inputs.map((v, n) =>
                        n === i
                          ? {
                              ...v,
                              box: {
                                ...v.box,
                                x: Math.max(
                                  0,
                                  Math.min(
                                    100 - v.box.width,
                                    ((e.clientX - rect.left) / rect.width) *
                                      100 -
                                      v.box.width / 2,
                                  ),
                                ),
                                y: Math.max(
                                  0,
                                  Math.min(
                                    100 - v.box.height,
                                    ((e.clientY - rect.top) / rect.height) *
                                      100 -
                                      v.box.height / 2,
                                  ),
                                ),
                              },
                            }
                          : v,
                      ),
                    });
                  }}
                >
                  Q{item.number}
                </button>
              ))}
            </div>
          </div>
          {layout.inputs[inputIndex] && (
            <div className="flex flex-wrap gap-2">
              {["number", "x", "y", "width", "height"].map((key) => (
                <label key={key} className="grid text-xs">
                  {key}
                  <input
                    className="w-20 border p-1"
                    type="number"
                    min={
                      key === "number" || key === "width" || key === "height"
                        ? 1
                        : 0
                    }
                    max={key === "number" ? 200 : 100}
                    value={
                      key === "number"
                        ? layout.inputs[inputIndex].number
                        : layout.inputs[inputIndex].box[
                            key as keyof Layout["inputs"][number]["box"]
                          ]
                    }
                    onChange={(e) =>
                      patch({
                        inputs: layout.inputs.map((v, i) =>
                          i === inputIndex
                            ? key === "number"
                              ? { ...v, number: Number(e.target.value) }
                              : {
                                  ...v,
                                  box: {
                                    ...v.box,
                                    [key]: Number(e.target.value),
                                  },
                                }
                            : v,
                        ),
                      })
                    }
                  />
                </label>
              ))}
              <select
                aria-label="Diagram input mode"
                value={layout.inputs[inputIndex].mode}
                onChange={(e) =>
                  patch({
                    inputs: layout.inputs.map((v, i) =>
                      i === inputIndex
                        ? { ...v, mode: e.target.value as "text" | "select" }
                        : v,
                    ),
                  })
                }
              >
                <option value="text">Text input</option>
                <option value="select">Select label</option>
              </select>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (confirm("Delete this input?"))
                    patch({
                      inputs: layout.inputs.filter((_, i) => i !== inputIndex),
                    });
                }}
              >
                Delete input
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
