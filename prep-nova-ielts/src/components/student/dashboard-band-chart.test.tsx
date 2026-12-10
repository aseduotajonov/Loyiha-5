import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { DashboardBandChart } from "./dashboard-band-chart";
import {
  buildTrendSeries,
  type DashboardTrendPoint,
} from "@/lib/dashboard-analytics";

function point(
  id: string,
  date: string,
  skill: DashboardTrendPoint["skill"],
): DashboardTrendPoint {
  return {
    id,
    date,
    skill,
    band: 6,
    attemptId: id,
    title: id,
    assessmentType: "Practice",
    evaluationMethod: "objective_conversion",
    confidence: "high",
    comparisonKey: `${skill}:practice`,
    rawScore: 25,
    actionRoute: `/attempts/${id}`,
  };
}

for (const variant of ["full", "compact"] as const) {
  test(`${variant} chart renders its empty state without any series`, () => {
    const markup = renderToStaticMarkup(
      <DashboardBandChart series={[]} targetBand={null} variant={variant} />,
    );
    assert.match(markup, /No comparable results yet/);
    assert.doesNotMatch(markup, /NaN|Infinity/);
  });
}

function circleXs(markup: string) {
  return [...markup.matchAll(/<circle[^>]*cx="([^"]+)"/g)].map((match) =>
    Number(match[1]),
  );
}

test("compact chart orders results from different skills chronologically", () => {
  const series = [
    buildTrendSeries("reading", "Reading", [
      point("r1", "2026-01-01T00:00:00Z", "reading"),
      point("r2", "2026-01-11T00:00:00Z", "reading"),
    ]),
    buildTrendSeries("listening", "Listening", [
      point("l1", "2026-01-06T00:00:00Z", "listening"),
      point("l2", "2026-01-11T00:00:00Z", "listening"),
    ]),
  ];
  const markup = renderToStaticMarkup(
    <DashboardBandChart series={series} targetBand={7} variant="compact" />,
  );
  const [r1, r2, l1, l2] = circleXs(markup);
  assert.ok(r1 < l1 && l1 < r2, "results follow the order they were taken");
  assert.ok(
    Math.abs(r2 - l2) <= 12,
    "results from the same attempt stay together",
  );
  assert.notEqual(r2, l2, "results from the same attempt do not overlap");
  assert.match(markup, />Jan 6<\/text>/);
});

test("compact chart gives same-day results their own slot instead of a vertical line", () => {
  const series = [
    buildTrendSeries("writing", "Writing", [
      point("w1", "2026-09-11T08:00:00Z", "writing"),
      point("w2", "2026-09-27T09:00:00Z", "writing"),
      point("w3", "2026-09-27T11:00:00Z", "writing"),
      point("w4", "2026-12-10T08:00:00Z", "writing"),
    ]),
  ];
  const markup = renderToStaticMarkup(
    <DashboardBandChart series={series} targetBand={null} variant="compact" />,
  );
  const xs = circleXs(markup);
  assert.equal(new Set(xs).size, 4);
  assert.ok(xs[2] - xs[1] >= 100, "same-day results are spread apart");
  assert.equal(markup.match(/>Sep 27<\/text>/g)?.length, 1);
});

test("compact chart uses evenly spaced band ticks", () => {
  const series = [
    buildTrendSeries("reading", "Reading", [
      { ...point("r1", "2026-01-01T00:00:00Z", "reading"), band: 2.5 },
      { ...point("r2", "2026-01-05T00:00:00Z", "reading"), band: 6.5 },
    ]),
  ];
  const markup = renderToStaticMarkup(
    <DashboardBandChart series={series} targetBand={9} variant="compact" />,
  );
  const ticks = [
    ...markup.matchAll(/text-anchor="end"[^>]*text-\[10px\]">([\d.]+)</g),
  ].map((match) => Number(match[1]));
  assert.ok(ticks.length >= 3);
  const gaps = new Set(ticks.slice(1).map((tick, i) => ticks[i] - tick));
  assert.deepEqual([...gaps], [0.5], `ticks: ${ticks.join(", ")}`);
  assert.equal(ticks[0], 9);
  assert.equal(ticks.at(-1), 2);
});

test("compact chart centers results when all dates are identical", () => {
  const series = [
    buildTrendSeries("reading", "Reading", [
      point("r1", "2026-01-01T00:00:00Z", "reading"),
    ]),
  ];
  const markup = renderToStaticMarkup(
    <DashboardBandChart series={series} targetBand={null} variant="compact" />,
  );
  assert.match(markup, /<circle[^>]*cx="374"/);
  assert.match(markup, /Your starting point/);
  assert.match(markup, /Complete another comparable activity/);
  assert.doesNotMatch(markup, /<path[^>]*fill="none"[^>]*stroke="#12a864"/);
  assert.doesNotMatch(markup, /NaN|Infinity/);
});

test("compact chart keeps extreme scores on the IELTS scale and offers accessible filters", () => {
  const blank = { ...point("blank", "2026-01-01T00:00:00Z", "reading"), band: 0 };
  const first = { ...point("low", "2026-01-02T00:00:00Z", "reading"), band: 1 };
  const last = { ...point("high", "2026-01-11T00:00:00Z", "reading"), band: 9 };
  const markup = renderToStaticMarkup(
    <DashboardBandChart
      series={[buildTrendSeries("reading", "Reading", [blank, first, last])]}
      targetBand={9}
      variant="compact"
    />,
  );
  assert.equal(circleXs(markup).length, 2, "band 0 is not plotted");
  assert.match(markup, />0.5<\/text>/);
  assert.match(markup, />1.0<\/text>/);
  assert.match(markup, />9.0<\/text>/);
  assert.match(markup, /Target 9.0/);
  assert.match(markup, /aria-label="Progress skill"/);
  assert.match(markup, /tabindex="0"/);
  assert.doesNotMatch(markup, /NaN|Infinity/);
});
