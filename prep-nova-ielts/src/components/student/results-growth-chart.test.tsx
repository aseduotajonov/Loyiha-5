import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ResultsGrowthChart } from "./results-growth-chart";
import {
  buildTrendSeries,
  type DashboardTrendPoint,
} from "@/lib/dashboard-analytics";

function point(
  id: string,
  date: string,
  band: number,
  skill: DashboardTrendPoint["skill"] = "reading",
): DashboardTrendPoint {
  return {
    id,
    date,
    skill,
    band,
    attemptId: id,
    title: `Test ${id}`,
    assessmentType: "Practice",
    evaluationMethod: "objective_conversion",
    confidence: "high",
    comparisonKey: `${skill}:practice`,
    rawScore: 25,
    actionRoute: `/attempts/${id}`,
  };
}

test("growth chart renders an empty state without results", () => {
  const markup = renderToStaticMarkup(
    <ResultsGrowthChart series={[]} targetBand={7} />,
  );
  assert.match(markup, /No scored results yet/);
  assert.doesNotMatch(markup, /NaN|Infinity/);
});

test("growth chart labels every point and summarises the change", () => {
  const series = [
    buildTrendSeries("reading", "Reading", [
      point("a", "2026-01-01T00:00:00Z", 0),
      point("b", "2026-01-02T00:00:00Z", 5),
      point("c", "2026-01-09T00:00:00Z", 6.5),
    ]),
  ];
  const markup = renderToStaticMarkup(
    <ResultsGrowthChart series={series} targetBand={7} />,
  );
  assert.equal(markup.match(/<circle/g)?.length, 2, "band 0 is not plotted");
  assert.match(markup, />5\.0<\/text>/);
  assert.match(markup, />6\.5<\/text>/);
  assert.match(markup, />\+1\.5</, "change since first result");
  assert.match(markup, /Target 7\.0/);
  assert.doesNotMatch(markup, /NaN|Infinity/);
});

test("growth chart handles a single result", () => {
  const series = [
    buildTrendSeries("writing", "Writing", [
      point("w", "2026-01-01T00:00:00Z", 6, "writing"),
    ]),
  ];
  const markup = renderToStaticMarkup(
    <ResultsGrowthChart series={series} targetBand={null} />,
  );
  assert.match(markup, /Complete another writing activity/);
  assert.doesNotMatch(markup, /NaN|Infinity/);
});
