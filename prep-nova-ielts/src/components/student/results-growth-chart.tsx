"use client";

import { useState } from "react";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import type {
  DashboardTrendPoint,
  DashboardTrendSeries,
  DashboardTrendSkill,
} from "@/lib/dashboard-analytics";

const width = 720;
const height = 260;
const pad = { left: 40, right: 24, top: 34, bottom: 36 };

const skillColors: Record<DashboardTrendSkill, string> = {
  overall: "#4f46e5",
  listening: "#1268f3",
  reading: "#12a864",
  writing: "#8056ff",
  speaking: "#ff8a3d",
};

export function ResultsGrowthChart({
  series,
  targetBand,
}: {
  series: DashboardTrendSeries[];
  targetBand: number | null;
}) {
  // Band 0 means the activity was not really attempted: it is not growth.
  const available = series
    .map((item) => ({
      ...item,
      points: item.points.filter((point) => point.band > 0),
    }))
    .filter(
      (item) =>
        item.points.length &&
        (SPEAKING_ENABLED || item.skill !== "speaking"),
    );
  const defaultSkill =
    available.find((item) => item.skill === "overall" && item.points.length > 1)
      ?.skill ??
    [...available].sort((a, b) => b.points.length - a.points.length)[0]
      ?.skill ??
    "overall";
  const [skill, setSkill] = useState<DashboardTrendSkill>(defaultSkill);
  const [activeId, setActiveId] = useState<string | null>(null);
  const selected =
    available.find((item) => item.skill === skill) ?? available[0] ?? null;

  return (
    <section
      aria-labelledby="results-growth-title"
      className="glass-panel rounded-3xl border p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="results-growth-title" className="text-lg font-bold">
            Band growth
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Your comparable scored results, oldest to newest.
          </p>
        </div>
        {available.length > 1 ? (
          <div
            className="flex flex-wrap gap-1 rounded-xl bg-muted p-1"
            role="group"
            aria-label="Growth skill"
          >
            {available.map((item) => (
              <button
                key={item.skill}
                type="button"
                aria-pressed={selected?.skill === item.skill}
                onClick={() => {
                  setSkill(item.skill);
                  setActiveId(null);
                }}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  selected?.skill === item.skill
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: skillColors[item.skill] }}
                  aria-hidden="true"
                />
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {selected ? (
        <>
          <GrowthStats points={selected.points} targetBand={targetBand} />
          <GrowthPlot
            key={selected.skill}
            points={selected.points}
            color={skillColors[selected.skill]}
            label={selected.label}
            targetBand={targetBand}
            activeId={activeId}
            onActive={setActiveId}
          />
          {selected.points.length === 1 ? (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Complete another {selected.label.toLowerCase()} activity to see
              your growth line.
            </p>
          ) : null}
        </>
      ) : (
        <div className="mt-5 grid min-h-[200px] place-items-center rounded-2xl border border-dashed border-border p-6 text-center">
          <div>
            <p className="text-sm font-bold">No scored results yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Your growth chart starts after your first scored activity.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

function GrowthStats({
  points,
  targetBand,
}: {
  points: DashboardTrendPoint[];
  targetBand: number | null;
}) {
  const latest = points.at(-1)!.band;
  const change = points.length > 1 ? latest - points[0].band : null;
  const best = Math.max(...points.map((point) => point.band));
  const gap = targetBand == null ? null : targetBand - latest;
  const stats = [
    { label: "Latest", value: latest.toFixed(1), tone: "text-foreground" },
    {
      label: "Since first",
      value:
        change == null
          ? "—"
          : `${change > 0 ? "+" : ""}${change.toFixed(1)}`,
      tone:
        change == null || change === 0
          ? "text-foreground"
          : change > 0
            ? "text-success"
            : "text-destructive",
    },
    { label: "Best", value: best.toFixed(1), tone: "text-foreground" },
    {
      label: "To target",
      value:
        gap == null ? "—" : gap <= 0 ? "Reached" : `+${gap.toFixed(1)}`,
      tone: gap != null && gap <= 0 ? "text-success" : "text-foreground",
    },
  ];
  return (
    <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {stats.map((stat) => (
        <div key={stat.label} className="rounded-2xl bg-muted/50 px-4 py-3">
          <dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            {stat.label}
          </dt>
          <dd className={`mt-1 text-xl font-bold tabular-nums ${stat.tone}`}>
            {stat.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function GrowthPlot({
  points,
  color,
  label,
  targetBand,
  activeId,
  onActive,
}: {
  points: DashboardTrendPoint[];
  color: string;
  label: string;
  targetBand: number | null;
  activeId: string | null;
  onActive: (id: string | null) => void;
}) {
  const values = points.map((point) => point.band);
  const domain = [...values, ...(targetBand == null ? [] : [targetBand])];
  const min = Math.max(0, Math.floor(Math.min(...domain) - 1));
  const max = Math.min(9, Math.ceil(Math.max(...domain) + 0.5));
  const ticks: number[] = [];
  for (let tick = min; tick <= max; tick += 1) ticks.push(tick);
  const plotWidth = width - pad.left - pad.right;
  const plotHeight = height - pad.top - pad.bottom;
  const x = (index: number) =>
    points.length === 1
      ? pad.left + plotWidth / 2
      : pad.left + 18 + (index / (points.length - 1)) * (plotWidth - 36);
  const y = (band: number) =>
    pad.top + ((max - band) / Math.max(max - min, 1)) * plotHeight;
  const coords = points.map((point, index) => ({
    x: x(index),
    y: y(point.band),
  }));
  const line = coords
    .map((c, index) => `${index ? "L" : "M"} ${c.x} ${c.y}`)
    .join(" ");
  const area =
    coords.length > 1
      ? `${line} L ${coords.at(-1)!.x} ${pad.top + plotHeight} L ${coords[0].x} ${pad.top + plotHeight} Z`
      : "";
  const active = points.find((point) => point.id === activeId) ?? null;
  const gradientId = `growth-fill-${label.toLowerCase()}`;

  return (
    <div className="mt-4">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[480px] select-none"
          role="img"
          aria-label={`${label} band growth: ${points
            .map((point) => `${formatDay(point.date)} ${point.band.toFixed(1)}`)
            .join(", ")}`}
          onMouseLeave={() => onActive(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.22" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>

          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="currentColor"
                className="text-border"
                strokeDasharray={tick === min ? undefined : "3 5"}
              />
              <text
                x={pad.left - 10}
                y={y(tick) + 4}
                textAnchor="end"
                className="fill-muted-foreground text-[11px]"
              >
                {tick}
              </text>
            </g>
          ))}

          {targetBand != null ? (
            <g>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(targetBand)}
                y2={y(targetBand)}
                stroke="#f59e0b"
                strokeWidth="1.5"
                strokeDasharray="7 5"
              />
              <text
                x={width - pad.right}
                y={y(targetBand) - 6}
                textAnchor="end"
                className="text-[11px] font-semibold"
                fill="#d97706"
              >
                Target {targetBand.toFixed(1)}
              </text>
            </g>
          ) : null}

          {area ? <path d={area} fill={`url(#${gradientId})`} /> : null}
          {coords.length > 1 ? (
            <path
              d={line}
              fill="none"
              stroke={color}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {points.map((point, index) => {
            const c = coords[index];
            const isActive = point.id === activeId;
            const sameDayAsPrevious =
              index > 0 &&
              formatDay(points[index - 1].date) === formatDay(point.date);
            return (
              <g key={point.id}>
                <text
                  x={c.x}
                  y={c.y - 13}
                  textAnchor="middle"
                  className="fill-foreground text-[12px] font-bold"
                >
                  {point.band.toFixed(1)}
                </text>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isActive ? 7 : 5.5}
                  fill="white"
                  stroke={color}
                  strokeWidth="3"
                  tabIndex={0}
                  role="button"
                  aria-label={`${point.title}, band ${point.band.toFixed(1)}, ${formatDay(point.date)}`}
                  className="cursor-pointer outline-none"
                  onMouseEnter={() => onActive(point.id)}
                  onFocus={() => onActive(point.id)}
                  onBlur={() => onActive(null)}
                  onClick={() => onActive(point.id)}
                />
                {sameDayAsPrevious ? null : (
                  <text
                    x={c.x}
                    y={height - 12}
                    textAnchor="middle"
                    className="fill-muted-foreground text-[11px]"
                  >
                    {formatDay(point.date)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <p
        className="mt-1 min-h-5 truncate text-center text-xs text-muted-foreground"
        aria-live="polite"
      >
        {active
          ? `${active.title} · ${formatDay(active.date)} · Band ${active.band.toFixed(1)}`
          : points.length > 1
            ? "Hover or tap a point to see the activity."
            : ""}
      </p>
    </div>
  );
}

function formatDay(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}
