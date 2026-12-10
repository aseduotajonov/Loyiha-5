"use client";

import { useMemo, useState } from "react";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import { PrepNovaIcon } from "@/components/prepnova/prepnova-assets";
import type {
  DashboardTrendPoint,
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
  // Band 0 means the activity was not really attempted: it is not progress.
  const visibleSeries = series.map((item) => ({
    ...item,
    points: item.points.filter((point) => point.band > 0),
  }));
  const plotted = visibleSeries.filter(
    (item) => item.points.length && (filter === "all" || item.skill === filter),
  );
  const points = plotted.flatMap((item) => item.points);
  const active = points.find((point) => point.id === activeId);
  const onlySeries = plotted.length === 1 ? plotted[0] : null;
  const values = points.map((point) => point.band);
  const geometry = buildCompactGeometry(values, targetBand);

  // Ordinal time axis: each distinct result time gets its own evenly spaced
  // slot, so results taken on the same day never collapse into a vertical line.
  const slots = [
    ...new Set(points.map((point) => new Date(point.date).getTime())),
  ].sort((left, right) => left - right);
  const slotIndex = new Map(slots.map((time, index) => [time, index]));
  const slotX = (index: number) =>
    slots.length <= 1 ? 374 : 64 + (index / (slots.length - 1)) * 620;
  // Points of different skills sharing a slot (one full mock) sit side by side.
  const slotMembers = new Map<number, string[]>();
  for (const item of plotted) {
    for (const point of item.points) {
      const time = new Date(point.date).getTime();
      slotMembers.set(time, [...(slotMembers.get(time) ?? []), point.id]);
    }
  }
  const pointX = (point: DashboardTrendPoint) => {
    const time = new Date(point.date).getTime();
    const members = slotMembers.get(time) ?? [point.id];
    const offset = (members.indexOf(point.id) - (members.length - 1) / 2) * 11;
    return slotX(slotIndex.get(time) ?? 0) + offset;
  };
  const labelSlots = buildDateLabels(slots, slotX);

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
          {visibleSeries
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
                title={
                  item.points.length ? undefined : "No scored results yet"
                }
                onClick={() => {
                  setFilter(item.skill);
                  setActiveId(null);
                }}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${filter === item.skill ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"} ${item.points.length ? "" : "opacity-50"}`}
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
              className="h-auto min-h-[180px] w-full min-w-[520px] select-none"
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
                  x: pointX(point),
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
              {labelSlots.map((index) => (
                <text
                  key={slots[index]}
                  x={slotX(index)}
                  y="211"
                  textAnchor="middle"
                  className="fill-muted-foreground text-[10px]"
                >
                  {formatChartDate(new Date(slots[index]).toISOString())}
                </text>
              ))}
              {active ? (
                <Tooltip
                  x={pointX(active)}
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
                : onlySeries
                  ? "Each point is one comparable result, in the order you took them."
                  : "Latest band per skill. Select a skill to focus on its trend."}
          </p>
          {!onlySeries && plotted.length > 1 ? (
            <ul className="mt-3 grid gap-2 border-t border-primary/15 pt-3">
              {plotted.map((item) => {
                const latest = item.points.at(-1)!;
                const previous = item.points.at(-2);
                const change = previous
                  ? roundToHalf(latest.band - previous.band)
                  : null;
                return (
                  <li
                    key={item.skill}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: compactColors[item.skill] }}
                        aria-hidden="true"
                      />
                      {item.label}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {latest.band.toFixed(1)}
                      {change ? (
                        <span
                          className={`ml-1.5 text-[10px] ${change > 0 ? "text-success" : "text-destructive"}`}
                        >
                          {change > 0 ? "+" : ""}
                          {change.toFixed(1)}
                        </span>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : null}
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
  const { min, max, ticks } = niceBandScale(values, targetBand);
  const y = (band: number) => 20 + ((max - band) / (max - min)) * 162;
  return { min, max, y, ticks };
}

// Evenly spaced band ticks. Every step divides 9, so the scale can always
// end exactly on Band 9.0 without an odd last interval.
function niceBandScale(values: number[], targetBand: number | null) {
  const domain = [...values, ...(targetBand == null ? [] : [targetBand])];
  const low = Math.max((domain.length ? Math.min(...domain) : 4) - 0.5, 0);
  const high = Math.min((domain.length ? Math.max(...domain) : 9) + 0.5, 9);
  const steps = [0.5, 1, 1.5, 3];
  let min = 0;
  let max = 9;
  let step = 3;
  for (const candidate of steps) {
    let lo = Math.floor(low / candidate) * candidate;
    let hi = Math.min(Math.ceil(high / candidate) * candidate, 9);
    while (hi - lo < 2 * candidate) {
      if (hi + candidate <= 9) hi += candidate;
      else if (lo - candidate >= 0) lo -= candidate;
      else break;
    }
    if ((hi - lo) / candidate <= 6) {
      min = lo;
      max = hi;
      step = candidate;
      break;
    }
  }
  const ticks: number[] = [];
  for (let tick = max; tick >= min - 1e-9; tick -= step) {
    ticks.push(Math.round(tick * 2) / 2);
  }
  return { min, max, ticks };
}

// Pick which slots get a date label: no repeated dates, no overlapping text,
// and the most recent result is always labelled.
function buildDateLabels(slots: number[], slotX: (index: number) => number) {
  const minGap = 64;
  const labels: number[] = [];
  const day = (index: number) =>
    formatChartDate(new Date(slots[index]).toISOString());
  slots.forEach((_, index) => {
    const last = labels.at(-1);
    if (last == null) {
      labels.push(index);
      return;
    }
    if (day(index) === day(last)) return;
    if (slotX(index) - slotX(last) >= minGap) labels.push(index);
  });
  const lastSlot = slots.length - 1;
  const lastLabel = labels.at(-1);
  if (lastSlot > 0 && lastLabel != null && day(lastSlot) !== day(lastLabel)) {
    if (slotX(lastSlot) - slotX(lastLabel) < minGap && labels.length > 1) {
      labels.pop();
    }
    if (slotX(lastSlot) - slotX(labels.at(-1)!) >= minGap) {
      labels.push(lastSlot);
    }
  }
  return labels;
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
  const { min, max, ticks } = niceBandScale(values, targetBand);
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
  return { min, max, y, coordinates, path, ticks };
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
