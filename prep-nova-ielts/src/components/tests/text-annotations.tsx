"use client";

import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

/**
 * CD IELTS-style highlights and notes over React-rendered text.
 *
 * As in the computer-delivered test: select text, right-click, choose
 * Highlight or Notes; right-click highlighted text to Clear it or Clear all;
 * click noted text to read or edit its note. Ranges are stored as text offsets
 * inside a container and painted with the CSS Custom Highlight API, so the
 * DOM React renders (inputs, drag targets) is never modified.
 */
export type TextAnnotation = {
  id: string;
  start: number;
  end: number;
  text: string;
  /** Present when the annotation was made with Notes. */
  note?: string;
};

const SKIP = "select, option, textarea, script, style, [data-no-highlight]";

function textNodes(container: HTMLElement) {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest(SKIP)
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    nodes.push(node as Text);
  }
  return nodes;
}

const joined = (nodes: Text[]) => nodes.map((node) => node.data).join("");

/** Offset of a DOM boundary point in the container's annotatable text. */
function offsetOf(nodes: Text[], node: Node, offset: number) {
  const point = document.createRange();
  point.setStart(node, offset);
  const probe = document.createRange();
  let total = 0;
  for (const text of nodes) {
    if (text === node) return total + offset;
    probe.selectNodeContents(text);
    // This text node starts at or after the point: everything before counts.
    if (probe.compareBoundaryPoints(Range.START_TO_START, point) >= 0) {
      return total;
    }
    total += text.data.length;
  }
  return total;
}

function rangeAt(nodes: Text[], start: number, end: number) {
  const range = document.createRange();
  let total = 0;
  let started = false;
  for (const text of nodes) {
    const next = total + text.data.length;
    if (!started && start < next) {
      range.setStart(text, start - total);
      started = true;
    }
    if (started && end <= next) {
      range.setEnd(text, end - total);
      return range;
    }
    total = next;
  }
  return null;
}

/** Where an annotation sits now: its offsets, or its text nearest to them. */
function locate(text: string, item: TextAnnotation) {
  if (text.slice(item.start, item.end) === item.text) {
    return [item.start, item.end] as const;
  }
  let best = -1;
  for (
    let at = text.indexOf(item.text);
    at !== -1;
    at = text.indexOf(item.text, at + 1)
  ) {
    if (
      best === -1 ||
      Math.abs(at - item.start) < Math.abs(best - item.start)
    ) {
      best = at;
    }
  }
  return best === -1 ? null : ([best, best + item.text.length] as const);
}

export function annotationsSupported() {
  return (
    typeof CSS !== "undefined" &&
    "highlights" in CSS &&
    typeof Highlight !== "undefined"
  );
}

type Selected = { start: number; end: number; text: string; rect: DOMRect };

/** The current selection as offsets in `container`, or null when elsewhere. */
function selectionIn(container: HTMLElement | null): Selected | null {
  const selection = window.getSelection();
  if (
    !container ||
    !selection ||
    selection.rangeCount === 0 ||
    selection.isCollapsed
  ) {
    return null;
  }
  const range = selection.getRangeAt(0);
  if (!container.contains(range.commonAncestorContainer)) return null;
  const nodes = textNodes(container);
  const text = joined(nodes);
  let start = offsetOf(nodes, range.startContainer, range.startOffset);
  let end = offsetOf(nodes, range.endContainer, range.endOffset);
  while (start < end && /\s/.test(text[start] ?? "")) start += 1;
  while (end > start && /\s/.test(text[end - 1] ?? "")) end -= 1;
  // Snap to whole words, but never across text nodes: neighbouring
  // elements ("Part 2", "Answer…") join without a space.
  const edges = new Set<number>();
  let at = 0;
  for (const node of nodes) {
    edges.add(at);
    at += node.data.length;
    edges.add(at);
  }
  const word = /[\p{L}\p{N}'’-]/u;
  const letter = /[\p{L}\p{N}]/u;
  while (
    start > 0 &&
    !edges.has(start) &&
    word.test(text[start - 1] ?? "") &&
    letter.test(text[start] ?? "")
  ) {
    start -= 1;
  }
  while (
    end < text.length &&
    !edges.has(end) &&
    word.test(text[end] ?? "") &&
    letter.test(text[end - 1] ?? "")
  ) {
    end += 1;
  }
  if (end <= start) return null;
  return {
    start,
    end,
    text: text.slice(start, end),
    rect: range.getBoundingClientRect(),
  };
}

/** Text offset under a screen point, or null outside `container`. */
function offsetAtPoint(container: HTMLElement, x: number, y: number) {
  type CaretDoc = Document & {
    caretPositionFromPoint?: (
      x: number,
      y: number,
    ) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const doc = document as CaretDoc;
  let node: Node | null = null;
  let offset = 0;
  const position = doc.caretPositionFromPoint?.(x, y);
  if (position) {
    node = position.offsetNode;
    offset = position.offset;
  } else {
    const range = doc.caretRangeFromPoint?.(x, y);
    if (range) {
      node = range.startContainer;
      offset = range.startOffset;
    }
  }
  if (!node || !container.contains(node)) return null;
  return offsetOf(textNodes(container), node, offset);
}

/** Every layer's ranges, painted together under two CSS highlight names. */
const layers = new Map<string, { plain: Range[]; noted: Range[] }>();

function repaint() {
  if (!annotationsSupported()) return;
  const plain: Range[] = [];
  const noted: Range[] = [];
  for (const layer of layers.values()) {
    plain.push(...layer.plain);
    noted.push(...layer.noted);
  }
  CSS.highlights.set("prepnova-highlight", new Highlight(...plain));
  CSS.highlights.set("prepnova-note", new Highlight(...noted));
}

function sameRanges(a: Range[], b: Range[]) {
  return (
    a.length === b.length &&
    a.every(
      (range, index) =>
        range.startContainer === b[index].startContainer &&
        range.startOffset === b[index].startOffset &&
        range.endContainer === b[index].endContainer &&
        range.endOffset === b[index].endOffset,
    )
  );
}

function resolve(container: HTMLElement, items: TextAnnotation[]) {
  const nodes = textNodes(container);
  const text = joined(nodes);
  return items.flatMap((item) => {
    const at = locate(text, item);
    const range = at ? rangeAt(nodes, at[0], at[1]) : null;
    return at && range ? [{ item, start: at[0], end: at[1], range }] : [];
  });
}

function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

type Menu = {
  x: number;
  y: number;
  selected: Selected | null;
  hits: TextAnnotation[];
};

type NoteEditor = { id: string; x: number; y: number };

export function AnnotationLayer({
  layerId,
  containerRef,
  items,
  onChange,
}: {
  layerId: string;
  containerRef: RefObject<HTMLElement | null>;
  items: TextAnnotation[];
  onChange: (next: TextAnnotation[]) => void;
}) {
  const [menu, setMenu] = useState<Menu | null>(null);
  const [editor, setEditor] = useState<NoteEditor | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef(items);

  useLayoutEffect(() => {
    itemsRef.current = items;
  });

  // React may replace text nodes on any render, so paint after every one.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || !annotationsSupported()) return;
    // This runs on every render (the exam timer ticks each second), so skip
    // the text walk and the page-wide highlight repaint when nothing moved.
    const placed = items.length ? resolve(container, items) : [];
    const next = {
      plain: placed
        .filter((p) => p.item.note === undefined)
        .map((p) => p.range),
      noted: placed
        .filter((p) => p.item.note !== undefined)
        .map((p) => p.range),
    };
    const previous = layers.get(layerId);
    if (
      previous &&
      sameRanges(previous.plain, next.plain) &&
      sameRanges(previous.noted, next.noted)
    )
      return;
    layers.set(layerId, next);
    repaint();
  });

  useEffect(
    () => () => {
      layers.delete(layerId);
      repaint();
    },
    [layerId],
  );

  const hitsAt = useCallback(
    (x: number, y: number) => {
      const container = containerRef.current;
      if (!container) return [];
      const offset = offsetAtPoint(container, x, y);
      if (offset === null) return [];
      return resolve(container, itemsRef.current)
        .filter((p) => p.start <= offset && offset < p.end)
        .map((p) => p.item);
    },
    [containerRef],
  );

  useEffect(() => {
    if (!annotationsSupported()) return;
    const coarse = window.matchMedia("(pointer: coarse)");
    // Listen on the document: the container may mount after this layer
    // (Reading shows its passage once the attempt loads).
    const inside = (event: Event) => {
      const container = containerRef.current;
      return container &&
        event.target instanceof Node &&
        container.contains(event.target)
        ? container
        : null;
    };

    const onContextMenu = (event: MouseEvent) => {
      const container = inside(event);
      if (!container) return;
      const selected = selectionIn(container);
      const hits = selected
        ? itemsRef.current.filter(
            (item) => item.start < selected.end && item.end > selected.start,
          )
        : hitsAt(event.clientX, event.clientY);
      if (!selected && !hits.length) return;
      event.preventDefault();
      setEditor(null);
      setMenu({ x: event.clientX, y: event.clientY, selected, hits });
    };
    const onClick = (event: MouseEvent) => {
      if (!inside(event)) return;
      if (!window.getSelection()?.isCollapsed) return;
      const noted = hitsAt(event.clientX, event.clientY).find(
        (item) => item.note !== undefined,
      );
      if (noted)
        setEditor({ id: noted.id, x: event.clientX, y: event.clientY });
    };
    // Touch screens have no right-click: offer the menu when a selection ends.
    const onTouchEnd = (event: TouchEvent) => {
      const container = inside(event);
      if (!container || !coarse.matches) return;
      window.setTimeout(() => {
        const selected = selectionIn(container);
        if (!selected) return;
        setMenu({
          x: selected.rect.left + selected.rect.width / 2,
          y: selected.rect.bottom + 8,
          selected,
          hits: itemsRef.current.filter(
            (item) => item.start < selected.end && item.end > selected.start,
          ),
        });
      }, 350);
    };
    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("click", onClick);
    document.addEventListener("touchend", onTouchEnd);
    return () => {
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("click", onClick);
      document.removeEventListener("touchend", onTouchEnd);
    };
  }, [containerRef, hitsAt]);

  useEffect(() => {
    if (!menu && !editor) return;
    const close = (event: Event) => {
      const target = event.target as Node | null;
      if (target && menuRef.current?.contains(target)) return;
      if (target && editorRef.current?.contains(target)) return;
      setMenu(null);
      if (event.type !== "scroll") setEditor(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(null);
        setEditor(null);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("scroll", close, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("scroll", close, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu, editor]);

  useEffect(() => {
    menuRef.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
  }, [menu]);

  function add(selected: Selected, note?: string) {
    const container = containerRef.current;
    if (!container) return null;
    const source = joined(textNodes(container));
    const overlapping = items.filter(
      (item) => item.start <= selected.end && item.end >= selected.start,
    );
    const start = Math.min(selected.start, ...overlapping.map((i) => i.start));
    const end = Math.max(selected.end, ...overlapping.map((i) => i.end));
    const notes = overlapping
      .map((item) => item.note)
      .filter((value): value is string => value !== undefined);
    const merged: TextAnnotation = {
      id: newId(),
      start,
      end,
      text: source.slice(start, end),
      ...(note !== undefined || notes.length
        ? { note: [...notes, note ?? ""].filter(Boolean).join("\n") }
        : {}),
    };
    onChange(
      [...items.filter((item) => !overlapping.includes(item)), merged].sort(
        (a, b) => a.start - b.start,
      ),
    );
    window.getSelection()?.removeAllRanges();
    return merged;
  }

  function choose(action: "highlight" | "notes" | "clear" | "clear-all") {
    if (!menu) return;
    if (action === "highlight" && menu.selected) add(menu.selected);
    if (action === "notes") {
      const target = menu.selected
        ? add(menu.selected, "")
        : (menu.hits[0] ?? null);
      if (target && !menu.selected && target.note === undefined) {
        onChange(
          items.map((item) =>
            item.id === target.id ? { ...item, note: "" } : item,
          ),
        );
      }
      if (target) setEditor({ id: target.id, x: menu.x, y: menu.y });
    }
    if (action === "clear") {
      onChange(items.filter((item) => !menu.hits.includes(item)));
      window.getSelection()?.removeAllRanges();
    }
    if (action === "clear-all") {
      onChange([]);
      window.getSelection()?.removeAllRanges();
    }
    setMenu(null);
  }

  const editing = editor ? items.find((item) => item.id === editor.id) : null;
  const place = (x: number, y: number, width: number, height: number) => ({
    left: Math.max(8, Math.min(x, window.innerWidth - width - 8)),
    top: Math.max(8, Math.min(y, window.innerHeight - height - 8)),
  });
  const itemClass =
    "flex w-full items-center rounded px-3 py-1.5 text-left text-sm text-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground focus:outline-none";

  return (
    <>
      {menu ? (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Text options"
          className="fixed z-[60] min-w-36 rounded-md border border-border bg-surface p-1 shadow-lg"
          style={place(menu.x, menu.y, 150, 130)}
          onMouseDown={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
            event.preventDefault();
            const entries = [
              ...(menuRef.current?.querySelectorAll<HTMLElement>(
                "[role=menuitem]",
              ) ?? []),
            ];
            const index = entries.indexOf(
              document.activeElement as HTMLElement,
            );
            const next =
              (index + (event.key === "ArrowDown" ? 1 : -1) + entries.length) %
              entries.length;
            entries[next]?.focus();
          }}
        >
          {menu.selected ? (
            <>
              <button
                type="button"
                role="menuitem"
                className={itemClass}
                onClick={() => choose("highlight")}
              >
                Highlight
              </button>
              <button
                type="button"
                role="menuitem"
                className={itemClass}
                onClick={() => choose("notes")}
              >
                Notes
              </button>
            </>
          ) : menu.hits.length ? (
            <button
              type="button"
              role="menuitem"
              className={itemClass}
              onClick={() => choose("notes")}
            >
              Notes
            </button>
          ) : null}
          {menu.hits.length ? (
            <button
              type="button"
              role="menuitem"
              className={itemClass}
              onClick={() => choose("clear")}
            >
              Clear
            </button>
          ) : null}
          {items.length ? (
            <button
              type="button"
              role="menuitem"
              className={itemClass}
              onClick={() => choose("clear-all")}
            >
              Clear all
            </button>
          ) : null}
        </div>
      ) : null}
      {editor && editing ? (
        <div
          ref={editorRef}
          role="dialog"
          aria-label="Notes"
          className="fixed z-[60] w-72 rounded-lg border border-border bg-surface shadow-xl"
          style={place(editor.x, editor.y + 12, 288, 190)}
        >
          <div className="flex items-center justify-between border-b border-border px-3 py-2">
            <p className="text-sm font-bold text-foreground">Notes</p>
            <button
              type="button"
              aria-label="Close notes"
              className="grid h-7 w-7 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={() => setEditor(null)}
            >
              ×
            </button>
          </div>
          <p className="truncate px-3 pt-2 text-xs italic text-muted-foreground">
            “{editing.text}”
          </p>
          <textarea
            autoFocus
            value={editing.note ?? ""}
            onChange={(event) =>
              onChange(
                items.map((item) =>
                  item.id === editing.id
                    ? { ...item, note: event.target.value.slice(0, 2000) }
                    : item,
                ),
              )
            }
            aria-label={`Note for: ${editing.text.slice(0, 60)}`}
            placeholder="Type your note"
            className="m-3 mt-2 block h-24 w-[calc(100%-1.5rem)] resize-none rounded-md border border-input bg-background px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      ) : null}
    </>
  );
}

/** Parse stored annotations, dropping anything malformed. */
export function parseAnnotationList(value: unknown): TextAnnotation[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is TextAnnotation =>
        Boolean(item) &&
        typeof item.id === "string" &&
        typeof item.text === "string" &&
        Number.isInteger(item.start) &&
        Number.isInteger(item.end) &&
        item.start >= 0 &&
        item.end > item.start &&
        (item.note === undefined || typeof item.note === "string"),
    )
    .slice(0, 300)
    .map((item) => ({
      id: item.id.slice(0, 80),
      start: item.start,
      end: item.end,
      text: item.text.slice(0, 5000),
      ...(item.note !== undefined ? { note: item.note.slice(0, 2000) } : {}),
    }));
}

/** Parse `{ [key]: TextAnnotation[] }` maps from storage. */
export function parseAnnotationMap(value: unknown) {
  const map: Record<string, TextAnnotation[]> = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return map;
  for (const [key, list] of Object.entries(value)) {
    map[key] = parseAnnotationList(list);
  }
  return map;
}
