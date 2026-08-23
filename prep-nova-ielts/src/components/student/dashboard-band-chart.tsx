"use client";

import { useMemo, useState } from "react";
import { PrepNovaIcon } from "@/components/prepnova/prepnova-assets";
import type {
  DashboardTrendSeries,
  DashboardTrendSkill,
} from "@/lib/dashboard-analytics";

const chartWidth = 720;
const chartHeight = 292;
const plot = { left: 54, right: 20, top: 24, bottom: 48 };

export function DashboardBandChart({
  series,
  targetBand,
  variant = "full",
}: {
  series: DashboardTrendSeries[];
  targetBand: number | null;
  variant?: "full" | "compact";
}) {
  const defaultSkill = series.find(
    (item) => item.skill === "overall" && item.points.length,
  )
    ? "overall"
    : (series.find((item) => item.points.length)?.skill ?? "overall");
  const [selectedSkill, setSelectedSkill] =
    useState<DashboardTrendSkill>(defaultSkill);
  const [activePoint, setActivePoint] = useState<number | null>(null);
  const selected =
    series.find((item) => item.skill === selectedSkill) ?? series[0];
  const geometry = useMemo(
    () =>
      buildGeometry(
        selected.points.map((point) => point.band),
        targetBand,
      ),
    [selected.points, targetBand],
  );
  const active =
    activePoint == null ? null : (selected.points[activePoint] ?? null);

  if (variant === "compact") {
    return <CompactBandChart series={series} targetBand={targetBand} />;
  }

  function changeSkill(value: DashboardTrendSkill) {
    setSelectedSkill(value);
    setActivePoint(null);
  }

  return (
    <section aria-labelledby="band-progress-title" className="grid gap-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-primary">Validated trend</p>
          <h2
            id="band-progress-title"
            className="mt-1 text-2xl font-semibold tracking-tight"
          >
            IELTS Band Progress
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Only the latest comparable assessment type is connected as a trend.
          </p>
        </div>
        <label className="grid gap-1.5 text-xs font-semibold text-muted-foreground sm:hidden">
          Progress view
          <select
            value={selectedSkill}
            onChange={(event) =>
              changeSkill(event.target.value as DashboardTrendSkill)
            }
            className="min-h-11 rounded-lg border border-input px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {series.map((item) => (
              <option key={item.skill} value={item.skill}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div
        className="hidden flex-wrap gap-2 sm:flex"
        role="group"
        aria-label="Progress skill"
      >
        {series.map((item) => (
          <button
            key={item.skill}
            type="button"
            aria-pressed={selectedSkill === item.skill}
            onClick={() => changeSkill(item.skill)}
            className={`min-h-10 rounded-lg px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              selectedSkill === item.skill
                ? "bg-primary text-white"
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-surface-elevated p-3 sm:p-4">
        {selected.points.length ? (
          <>
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="h-auto min-h-[250px] w-full"
              role="img"
              aria-label={`${selected.label} IELTS band progress`}
              aria-describedby="band-chart-svg-description"
            >
              <desc id="band-chart-svg-description">{selected.summary}</desc>

              {geometry.ticks.map((tick) => {
                const y = geometry.y(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={plot.left}
                      x2={chartWidth - plot.right}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      className="text-border"
                      strokeWidth="1"
                    />
                    <text
                      x={plot.left - 12}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-muted-foreground text-[11px]"
                    >
                      {tick.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {targetBand != null &&
              targetBand >= geometry.min &&
              targetBand <= geometry.max ? (
                <g>
                  <line
                    x1={plot.left}
                    x2={chartWidth - plot.right}
                    y1={geometry.y(targetBand)}
                    y2={geometry.y(targetBand)}
                    stroke="currentColor"
                    className="text-warning"
                    strokeWidth="2"
                    strokeDasharray="7 6"
                  />
                  <text
                    x={chartWidth - plot.right}
                    y={geometry.y(targetBand) - 8}
                    textAnchor="end"
                    className="fill-warning text-[11px] font-semibold"
                  >
                    Target {targetBand.toFixed(1)}
                  </text>
                </g>
              ) : null}

              {selected.points.length >= 2 ? (
                <path
                  d={geometry.path}
                  fill="none"
                  stroke="currentColor"
                  className="text-primary"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}

              {selected.points.map((point, index) => {
                const coordinate = geometry.coordinates[index];
                const showDate =
                  selected.points.length <= 5 ||
                  index === 0 ||
                  index === selected.points.length - 1 ||
                  index % 2 === 0;
                return (
                  <g key={point.id}>
                    <circle
                      cx={coordinate.x}
                      cy={coordinate.y}
                      r="7"
                      fill="white"
                      stroke="currentColor"
                      strokeWidth="3"
                      className="cursor-pointer text-primary outline-none focus-visible:text-warning"
                      tabIndex={0}
                      role="button"
                      aria-label={`${point.title}, Band ${point.band.toFixed(1)}, ${formatChartDate(point.date)}, ${methodLabel(point.evaluationMethod)}`}
                      onFocus={() => setActivePoint(index)}
                      onMouseEnter={() => setActivePoint(index)}
                      onClick={() => setActivePoint(index)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setActivePoint(index);
                        }
                      }}
                    />
                    {showDate ? (
                      <text
                        x={coordinate.x}
                        y={chartHeight - 18}
                        textAnchor="middle"
                        className="fill-muted-foreground text-[10px]"
                      >
                        {formatChartDate(point.date)}
                      </text>
                    ) : null}
                  </g>
                );
              })}

              {active ? (
                <Tooltip
                  x={geometry.coordinates[activePoint ?? 0].x}
                  y={geometry.coordinates[activePoint ?? 0].y}
                  band={active.band}
                  date={active.date}
                  assessment={active.assessmentType}
                />
              ) : null}

              <text
                x="14"
                y={plot.top + (chartHeight - plot.top - plot.bottom) / 2}
                transform={`rotate(-90 14 ${plot.top + (chartHeight - plot.top - plot.bottom) / 2})`}
                textAnchor="middle"
                className="fill-muted-foreground text-[11px] font-semibold"
              >
                IELTS band
              </text>
            </svg>
            {selected.points.length === 1 ? (
              <p className="border-t border-border px-2 pt-3 text-sm text-muted-foreground">
                One result is shown as a point. No trend line is drawn until a
                second comparable result exists.
              </p>
            ) : null}
          </>
        ) : (
          <div className="flex min-h-[280px] flex-col items-center justify-center px-4 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-subtle text-primary">
              <PrepNovaIcon name="results" className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-lg font-semibold">
              No comparable results yet
            </h3>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              Complete two comparable tests to see your progress trend. Pending
              and incomplete results are not plotted.
            </p>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-start">
        <div
          className="rounded-xl border border-primary/15 bg-primary-subtle p-4"
          aria-live="polite"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-primary">
            What the data shows
          </p>
          <p className="mt-2 text-sm font-medium leading-6 text-foreground">
            {selected.summary}
          </p>
          {selected.comparisonLabel ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Comparable cohort: {selected.comparisonLabel}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-4 pt-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <span className="h-0.5 w-5 bg-primary" aria-hidden="true" /> Result
            trend
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              className="w-5 border-t-2 border-dashed border-warning"
              aria-hidden="true"
            />
            Target
          </span>
        </div>
      </div>

      {selected.points.length ? (
        <details className="inset-surface rounded-xl border">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            View accessible result table
          </summary>
          <div className="overflow-x-auto border-t border-border">
            <table className="w-full min-w-[520px] text-left text-sm">
              <caption className="sr-only">
                {selected.label} comparable band results
              </caption>
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Activity</th>
                  <th className="px-4 py-3 font-medium">Band</th>
                  <th className="px-4 py-3 font-medium">Evaluation</th>
                </tr>
              </thead>
              <tbody>
                {selected.points.map((point) => (
                  <tr key={point.id} className="border-t border-border">
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatTableDate(point.date)}
                    </td>
                    <td className="px-4 py-3 font-medium">{point.title}</td>
                    <td className="px-4 py-3">{point.band.toFixed(1)}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {methodLabel(point.evaluationMethod)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </section>
  );
}

const compactColors: Record<DashboardTrendSkill, string> = {
  overall: "#1268f3",
  listening: "#1268f3",
  reading: "#12a864",
  writing: "#ff6b1a",
  speaking: "#8b3ffc",
};

function CompactBandChart({
  series,
  targetBand,
}: {
  series: DashboardTrendSeries[];
  targetBand: number | null;
}) {
  const plotted = series.filter((item) => item.points.length);
  const values = plotted.flatMap((item) =>
    item.points.map((point) => point.band),
  );
  const geometry = buildCompactGeometry(values, targetBand);

  return (
    <section
      aria-labelledby="compact-band-progress-title"
      className="grid gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="compact-band-progress-title" className="text-sm font-bold">
          Learning progress
        </h2>
        <div
          className="flex flex-wrap gap-1.5"
          aria-label="Band progress legend"
        >
          {series.map((item) => (
            <span
              key={item.skill}
              className="inline-flex items-center gap-1.5 px-1 py-1 text-[10px] font-semibold text-muted-foreground"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: compactColors[item.skill] }}
                aria-hidden="true"
              />
              {item.label}
            </span>
          ))}
        </div>
      </div>

      {plotted.length ? (
        <svg
          viewBox="0 0 720 220"
          className="h-[13.25rem] w-full"
          role="img"
          aria-label="IELTS band progress by skill"
          aria-describedby="compact-band-chart-description"
        >
          <desc id="compact-band-chart-description">
            Verified score history from completed comparable activities.
          </desc>
          {geometry.ticks.map((tick) => (
            <g key={tick}>
              <line
                x1="44"
                x2="704"
                y1={geometry.y(tick)}
                y2={geometry.y(tick)}
                stroke="#e7ecf4"
              />
              <text
                x="34"
                y={geometry.y(tick) + 4}
                textAnchor="end"
                className="fill-muted-foreground text-[10px]"
              >
                {tick.toFixed(1)}
              </text>
            </g>
          ))}
          {targetBand != null &&
          targetBand >= geometry.min &&
          targetBand <= geometry.max ? (
            <g>
              <line
                x1="44"
                x2="704"
                y1={geometry.y(targetBand)}
                y2={geometry.y(targetBand)}
                stroke="#1268f3"
                strokeDasharray="6 5"
              />
              <text
                x="704"
                y={geometry.y(targetBand) - 6}
                textAnchor="end"
                className="fill-primary text-[10px] font-semibold"
              >
                Target {targetBand.toFixed(1)}
              </text>
            </g>
          ) : null}
          {plotted.map((item) => {
            const coordinates = item.points.map((point, index) => ({
              x: geometry.x(index, item.points.length),
              y: geometry.y(point.band),
            }));
            const path = coordinates
              .map(
                (coordinate, index) =>
                  `${index ? "L" : "M"} ${coordinate.x} ${coordinate.y}`,
              )
              .join(" ");
            return (
              <g key={item.skill}>
                {coordinates.length > 1 ? (
                  <path
                    d={path}
                    fill="none"
                    stroke={compactColors[item.skill]}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : null}
                {coordinates.map((coordinate, index) => (
                  <circle
                    key={item.points[index].id}
                    cx={coordinate.x}
                    cy={coordinate.y}
                    r="4.5"
                    fill={compactColors[item.skill]}
                    stroke="white"
                    strokeWidth="2"
                    role="img"
                    aria-label={`${item.label}: ${item.points[index].band.toFixed(1)} on ${formatChartDate(item.points[index].date)}`}
                  />
                ))}
              </g>
            );
          })}
          {plotted[0]?.points.map((point, index) => (
            <text
              key={point.id}
              x={geometry.x(index, plotted[0].points.length)}
              y="211"
              textAnchor="middle"
              className="fill-muted-foreground text-[10px]"
            >
              {formatChartDate(point.date)}
            </text>
          ))}
        </svg>
      ) : (
        <div className="inset-surface flex h-[13.25rem] flex-col items-center justify-center rounded-xl text-center">
          <PrepNovaIcon
            name="results"
            className="h-6 w-6 text-muted-foreground"
          />
          <p className="mt-2 text-sm font-bold">No comparable results yet</p>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Complete a scored activity to begin your verified progress history.
          </p>
        </div>
      )}
    </section>
  );
}

function buildCompactGeometry(values: number[], targetBand: number | null) {
  const domain = [...values, ...(targetBand == null ? [] : [targetBand])];
  const dataMin = domain.length ? Math.min(...domain) : 3;
  const dataMax = domain.length ? Math.max(...domain) : 9;
  let min = Math.max(Math.floor((dataMin - 0.75) * 2) / 2, 0);
  let max = Math.min(Math.ceil((dataMax + 0.75) * 2) / 2, 9);
  if (max - min < 2) {
    min = Math.max(min - 0.5, 0);
    max = Math.min(max + 0.5, 9);
  }
  const y = (band: number) =>
    20 + ((max - band) / Math.max(max - min, 0.5)) * 162;
  const x = (index: number, length: number) =>
    length === 1 ? 374 : 54 + (index / Math.max(length - 1, 1)) * 640;
  const ticks = Array.from({ length: 5 }, (_, index) =>
    roundToHalf(min + ((max - min) * index) / 4),
  ).reverse();
  return { min, max, x, y, ticks };
}

function Tooltip({
  x,
  y,
  band,
  date,
  assessment,
}: {
  x: number;
  y: number;
  band: number;
  date: string;
  assessment: string;
}) {
  const width = 188;
  const height = 58;
  const left = Math.min(
    Math.max(x - width / 2, plot.left),
    chartWidth - plot.right - width,
  );
  const top = y < 88 ? y + 14 : y - height - 14;
  const safeAssessment =
    assessment.length > 28 ? `${assessment.slice(0, 27)}…` : assessment;
  return (
    <g pointerEvents="none">
      <rect
        x={left}
        y={top}
        width={width}
        height={height}
        rx="10"
        className="fill-foreground"
      />
      <text
        x={left + 12}
        y={top + 21}
        className="fill-white text-[12px] font-semibold"
      >
        Band {band.toFixed(1)} · {formatChartDate(date)}
      </text>
      <text x={left + 12} y={top + 42} className="fill-white/70 text-[10px]">
        {safeAssessment}
      </text>
    </g>
  );
}

function buildGeometry(values: number[], targetBand: number | null) {
  const domainValues = [...values, ...(targetBand == null ? [] : [targetBand])];
  const dataMin = domainValues.length ? Math.min(...domainValues) : 4;
  const dataMax = domainValues.length ? Math.max(...domainValues) : 9;
  let min = Math.max(Math.floor((dataMin - 0.75) * 2) / 2, 0);
  let max = Math.min(Math.ceil((dataMax + 0.75) * 2) / 2, 9);
  if (max - min < 2) {
    min = Math.max(min - 0.5, 0);
    max = Math.min(max + 0.5, 9);
  }
  const usableWidth = chartWidth - plot.left - plot.right;
  const usableHeight = chartHeight - plot.top - plot.bottom;
  const x = (index: number) =>
    values.length === 1
      ? plot.left + usableWidth / 2
      : plot.left + (index / Math.max(values.length - 1, 1)) * usableWidth;
  const y = (band: number) =>
    plot.top + ((max - band) / Math.max(max - min, 0.5)) * usableHeight;
  const coordinates = values.map((band, index) => ({
    x: x(index),
    y: y(band),
  }));
  const path = coordinates
    .map(
      (coordinate, index) =>
        `${index ? "L" : "M"} ${coordinate.x} ${coordinate.y}`,
    )
    .join(" ");
  const tickCount = 5;
  const ticks = Array.from({ length: tickCount }, (_, index) =>
    roundToHalf(min + ((max - min) * index) / (tickCount - 1)),
  ).reverse();
  return { min, max, y, coordinates, path, ticks: [...new Set(ticks)] };
}

function roundToHalf(value: number) {
  return Math.round(value * 2) / 2;
}

function formatChartDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function formatTableDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function methodLabel(method: string) {
  if (method === "objective_conversion") return "Objective conversion";
  if (method === "human") return "Human reviewed";
  if (method === "combined") return "Combined estimate";
  return "AI estimate";
}
