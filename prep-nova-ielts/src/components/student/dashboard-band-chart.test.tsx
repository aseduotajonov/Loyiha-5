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

test("compact chart aligns results from different skills to their actual dates", () => {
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
  const positions = [...markup.matchAll(/<circle[^>]*cx="([^"]+)"/g)].map(
    (match) => Number(match[1]),
  );
  assert.equal(positions.length, 4);
  assert.equal(
    positions[1],
    positions[3],
    "same dates must share the same position",
  );
  assert.equal(positions[2], (positions[0] + positions[1]) / 2);
  assert.match(markup, />Jan 6<\/text>/);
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
  const first = { ...point("low", "2026-01-01T00:00:00Z", "reading"), band: 0 };
  const last = { ...point("high", "2026-01-11T00:00:00Z", "reading"), band: 9 };
  const markup = renderToStaticMarkup(
    <DashboardBandChart
      series={[buildTrendSeries("reading", "Reading", [first, last])]}
      targetBand={9}
      variant="compact"
    />,
  );
  assert.match(markup, />0.0<\/text>/);
  assert.match(markup, />9.0<\/text>/);
  assert.match(markup, /Target 9.0/);
  assert.match(markup, /aria-label="Progress skill"/);
  assert.match(markup, /tabindex="0"/);
  assert.doesNotMatch(markup, /NaN|Infinity/);
});
