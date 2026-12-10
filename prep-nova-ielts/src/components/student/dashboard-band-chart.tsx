"use client";

import { useMemo, useState } from "react";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import { PrepNovaIcon } from "@/components/prepnova/prepnova-assets";
import type {
  DashboardTrendSeries,
  DashboardTrendSkill,
} from "@/lib/dashboard-analytics";

const chartWidth = 720;
const chartHeight = 292;
const plot = { left: 54, right: 20, top: 24, bottom: 48 };
const emptySeries: DashboardTrendSeries = {
  skill: "overall",
  label: "Overall",
  points: [],
  summary: "No comparable results are available yet.",
  comparisonLabel: null,
};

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
    series.find((item) => item.skill === selectedSkill) ??
    series.find((item) => item.skill === defaultSkill) ??
    series[0] ??
    emptySeries;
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
            value={selected.skill}
            disabled={!series.length}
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
            aria-pressed={selected.skill === item.skill}
            onClick={() => changeSkill(item.skill)}
            className={`min-h-10 rounded-lg px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              selected.skill === item.skill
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
  overall: "#334155",
  listening: "#1268f3",
  reading: "#12a864",
  writing: "#8056ff",
  speaking: "#ff8a3d",
};

function CompactBandChart({
  series,
  targetBand,
}: {
  series: DashboardTrendSeries[];
  targetBand: number | null;
}) {
  const [filter, setFilter] = useState<DashboardTrendSkill | "all">("all");
  const [activeId, setActiveId] = useState<string | null>(null);
  const plotted = series.filter(
    (item) => item.points.length && (filter === "all" || item.skill === filter),
  );
  const points = plotted.flatMap((item) => item.points);
  const active = points.find((point) => point.id === activeId);
  const onlySeries = plotted.length === 1 ? plotted[0] : null;
  const values = plotted.flatMap((item) =>
    item.points.map((point) => point.band),
  );
  const geometry = buildCompactGeometry(values, targetBand);
  const dates = [
    ...new Set(
      plotted.flatMap((item) =>
        item.points.map((point) => new Date(point.date).getTime()),
      ),
    ),
  ].sort((left, right) => left - right);
  const firstDate = dates[0] ?? 0;
  const lastDate = dates.at(-1) ?? firstDate;
  const x = (date: number) =>
    firstDate === lastDate
      ? 374
      : 54 + ((date - firstDate) / (lastDate - firstDate)) * 640;
  const labelDates = dates.reduce<number[]>((labels, date, index) => {
    if (
      index === 0 ||
      index === dates.length - 1 ||
      (x(date) - x(labels.at(-1)!) >= 90 && x(lastDate) - x(date) >= 90)
    )
      labels.push(date);
    return labels;
  }, []);

  return (
    <section
      aria-labelledby="compact-band-progress-title"
      className="grid gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="compact-band-progress-title" className="text-base font-bold">
            Learning progress
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Scored activities over time · Comparable assessments only
          </p>
        </div>
        <div
          className="flex flex-wrap gap-1 rounded-xl bg-muted p-1"
          role="group"
          aria-label="Progress skill"
        >
          <button
            type="button"
            aria-pressed={filter === "all"}
            onClick={() => {
              setFilter("all");
              setActiveId(null);
            }}
            className={`min-h-9 rounded-lg px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${filter === "all" ? "bg-card text-primary shadow-sm" : "text-muted-foreground"}`}
          >
            All skills
          </button>
          {series
            .filter(
              (item) =>
                SPEAKING_ENABLED ||
                item.skill !== "speaking" ||
                item.points.length > 0,
            )
            .map((item) => (
              <button
                key={item.skill}
                type="button"
                aria-pressed={filter === item.skill}
                onClick={() => {
                  setFilter(item.skill);
                  setActiveId(null);
                }}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${filter === item.skill ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: compactColors[item.skill] }}
                  aria-hidden="true"
                />
                {item.label}
              </button>
            ))}
        </div>
      </div>

      <div className="grid items-center gap-5 lg:grid-cols-[minmax(0,1fr)_210px]">
        {plotted.length ? (
          <div
            className="min-w-0 overflow-x-auto rounded-lg"
            tabIndex={0}
            role="group"
            aria-label="Scrollable score chart"
          >
            <svg
              viewBox="0 0 720 220"
              className="h-auto min-h-[180px] w-full min-w-[520px]"
              role="group"
              aria-label="IELTS band progress by skill"
              aria-describedby="compact-band-chart-description"
              onMouseLeave={() => setActiveId(null)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setActiveId(null);
              }}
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
                    stroke="currentColor"
                    className="text-border"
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
                const coordinates = item.points.map((point) => ({
                  x: x(new Date(point.date).getTime()),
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
                        r={
                          activeId === item.points[index].id ||
                          points.length === 1
                            ? "7"
                            : "5"
                        }
                        fill={compactColors[item.skill]}
                        stroke="white"
                        strokeWidth="2"
                        role="button"
                        tabIndex={0}
                        className="cursor-pointer outline-none focus-visible:stroke-slate-900"
                        onMouseEnter={() => setActiveId(item.points[index].id)}
                        onFocus={() => setActiveId(item.points[index].id)}
                        onBlur={() => setActiveId(null)}
                        onClick={() => setActiveId(item.points[index].id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setActiveId(item.points[index].id);
                          }
                        }}
                        aria-label={`${item.label}: ${item.points[index].band.toFixed(1)} on ${formatChartDate(item.points[index].date)}`}
                      >
                        <title>{`${item.points[index].title} · Band ${item.points[index].band.toFixed(1)}`}</title>
                      </circle>
                    ))}
                  </g>
                );
              })}
              {labelDates.map((date) => (
                <text
                  key={date}
                  x={x(date)}
                  y="211"
                  textAnchor="middle"
                  className="fill-muted-foreground text-[10px]"
                >
                  {formatChartDate(new Date(date).toISOString())}
                </text>
              ))}
              {active ? (
                <Tooltip
                  x={x(new Date(active.date).getTime())}
                  y={geometry.y(active.band)}
                  band={active.band}
                  date={active.date}
                  assessment={active.assessmentType}
                />
              ) : null}
            </svg>
            <p className="pb-1 text-[10px] text-muted-foreground sm:hidden">
              Swipe to explore · Tap a point for details
            </p>
          </div>
        ) : (
          <div className="inset-surface flex h-[13.25rem] flex-col items-center justify-center rounded-xl text-center">
            <PrepNovaIcon
              name="results"
              className="h-6 w-6 text-muted-foreground"
            />
            <p className="mt-2 text-sm font-bold">No comparable results yet</p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              Complete a scored{" "}
              {filter === "all" || filter === "overall"
                ? "activity"
                : filter + " activity"}{" "}
              to begin your progress history.
            </p>
          </div>
        )}
        <aside
          className="rounded-2xl border border-primary/15 bg-primary-subtle/50 p-4"
          aria-live="polite"
        >
          <p className="text-[10px] font-bold uppercase tracking-widest text-primary">
            {points.length === 1 ? "Your starting point" : "Progress snapshot"}
          </p>
          <p className="mt-2 text-sm font-semibold">
            {points.length === 0
              ? "A fresh start"
              : points.length === 1
                ? `${onlySeries?.label} · Band ${points[0].band.toFixed(1)}`
                : `${points.length} scored results shown`}
          </p>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            {points.length === 0
              ? "Your first scored result will appear here. Your overall band appears after a full mock test."
              : points.length === 1
                ? "First result recorded. Complete another comparable activity to see how your score changes."
                : "Each line connects the same skill and assessment type. Select a skill to focus on its progress."}
          </p>
          {onlySeries && points.length > 1 ? (
            <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-blue-100 pt-3">
              <div>
                <dt className="text-[10px] text-muted-foreground">
                  Best in view
                </dt>
                <dd className="mt-1 text-xl font-bold">
                  {Math.max(...values).toFixed(1)}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-muted-foreground">
                  Change in view
                </dt>
                <dd className="mt-1 text-xl font-bold">
                  {points.at(-1)!.band - points[0].band > 0 ? "+" : ""}
                  {(points.at(-1)!.band - points[0].band).toFixed(1)}
                </dd>
              </div>
            </dl>
          ) : null}
          {targetBand != null ? (
            <p className="mt-3 flex items-center gap-2 text-[11px] text-primary">
              <span className="w-5 border-t border-dashed border-primary" />
              Target {targetBand.toFixed(1)}
            </p>
          ) : null}
        </aside>
      </div>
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
  const ticks = Array.from({ length: 5 }, (_, index) =>
    roundToHalf(min + ((max - min) * index) / 4),
  ).reverse();
  return { min, max, y, ticks: [...new Set(ticks)] };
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
