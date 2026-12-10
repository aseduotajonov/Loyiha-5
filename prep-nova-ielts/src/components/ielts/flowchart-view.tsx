"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Layout } from "@/lib/ielts/model";
export function FlowchartView({
  layout,
  renderText,
}: {
  layout: Layout;
  renderText: (text: string) => ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const marker = useId().replaceAll(":", "");
  const [drawing, setDrawing] = useState({
    width: 1,
    height: 1,
    paths: [] as string[],
  });
  useEffect(() => {
    const container = root.current;
    if (!container) return;
    const measure = () => {
      const bounds = container.getBoundingClientRect();
      const boxes = new Map(
        Array.from(container.querySelectorAll<HTMLElement>("[data-stage]")).map(
          (node) => [node.dataset.stage, node.getBoundingClientRect()],
        ),
      );
      const paths = layout.edges.flatMap((edge, i) => {
        const from = boxes.get(edge.from);
        const to = boxes.get(edge.to);
        if (!from || !to) return [];
        if (layout.direction === "vertical") {
          const x1 = from.left - bounds.left + from.width / 2,
            y1 = from.bottom - bounds.top,
            x2 = to.left - bounds.left + to.width / 2,
            y2 = to.top - bounds.top;
          const routeX =
            Math.max(from.right, to.right) - bounds.left + 12 + (i % 3) * 6;
          return [
            Math.abs(y2 - y1) < 65 && y2 > y1
              ? `M ${x1} ${y1} L ${x2} ${y2}`
              : `M ${x1} ${y1} v 12 H ${routeX} V ${y2 - 12} H ${x2} V ${y2}`,
          ];
        }
        const x1 = from.right - bounds.left,
          y1 = from.top - bounds.top + from.height / 2,
          x2 = to.left - bounds.left,
          y2 = to.top - bounds.top + to.height / 2;
        const routeY =
          Math.max(from.bottom, to.bottom) - bounds.top + 12 + (i % 3) * 6;
        return [
          Math.abs(x2 - x1) < 65 && x2 > x1
            ? `M ${x1} ${y1} L ${x2} ${y2}`
            : `M ${x1} ${y1} h 12 V ${routeY} H ${x2 - 12} V ${y2} H ${x2}`,
        ];
      });
      setDrawing({
        width: container.offsetWidth,
        height: container.offsetHeight,
        paths,
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    container
      .querySelectorAll("[data-stage]")
      .forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [layout]);
  return (
    <div className="max-w-full overflow-auto">
      <div
        ref={root}
        className={`relative flex gap-12 p-4 pb-12 pr-12 ${layout.direction === "vertical" ? "flex-col" : "w-max min-w-full flex-row"}`}
      >
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 text-[color:var(--cd-muted,#64748b)]"
          width={drawing.width}
          height={drawing.height}
        >
          <defs>
            <marker
              id={marker}
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >
              <path d="M0,0 L8,4 L0,8 Z" fill="currentColor" />
            </marker>
          </defs>
          {drawing.paths.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              markerEnd={`url(#${marker})`}
            />
          ))}
        </svg>
        {layout.nodes.map((node) => (
          <div
            key={node.id}
            data-stage={node.id}
            className={`relative border border-[color:var(--cd-ink,#94a3b8)] bg-[var(--cd-bg,#f8fafc)] p-3 leading-8 whitespace-pre-wrap ${layout.direction === "horizontal" ? "w-64 shrink-0" : "w-full"}`}
          >
            {renderText(node.text)}
          </div>
        ))}
      </div>
    </div>
  );
}
