import assert from "node:assert/strict";
import test from "node:test";
import {
  buildTrendSeries,
  calculateStudyStreak,
  getRecentBandChange,
  getPointBandChange,
  selectComparableTrend,
  type DashboardTrendPoint,
} from "@/lib/dashboard-analytics";

function point(
  id: string,
  date: string,
  band: number,
  comparisonKey = "reading:practice",
): DashboardTrendPoint {
  return {
    id,
    attemptId: id,
    date,
    band,
    title: `Attempt ${id}`,
    skill: "reading",
    assessmentType: "Reading practice",
    evaluationMethod: "objective_conversion",
    confidence: "high",
    comparisonKey,
    rawScore: 30,
    actionRoute: `/attempts/${id}`,
  };
}

test("keeps only the latest comparable assessment cohort", () => {
  const selected = selectComparableTrend([
    point("1", "2026-01-01T00:00:00.000Z", 5.5, "reading:diagnostic"),
    point("2", "2026-01-02T00:00:00.000Z", 6, "reading:practice"),
    point("3", "2026-01-03T00:00:00.000Z", 6.5, "reading:practice"),
  ]);

  assert.deepEqual(
    selected.map((item) => item.id),
    ["2", "3"],
  );
});

test("attempt changes exclude other assessment types and later results", () => {
  const current = point("current", "2026-01-05T00:00:00Z", 6);
  const history = [
    point("earlier", "2026-01-01T00:00:00Z", 5),
    point("different", "2026-01-04T00:00:00Z", 8, "reading:diagnostic"),
    current,
    point("later", "2026-01-06T00:00:00Z", 7),
  ];
  assert.equal(getPointBandChange(current, history), 1);
  assert.equal(getPointBandChange(history[0], history), null);
});

test("does not imply a trend from one result", () => {
  const series = buildTrendSeries("reading", "Reading", [
    point("1", "2026-01-01T00:00:00.000Z", 6),
  ]);
  assert.equal(series.points.length, 1);
  assert.match(series.summary, /one more/i);
  assert.equal(getRecentBandChange(series.points), null);
});

test("describes the change between recent comparable bands", () => {
  const series = buildTrendSeries("reading", "Reading", [
    point("1", "2026-01-01T00:00:00.000Z", 6),
    point("2", "2026-01-08T00:00:00.000Z", 6.5),
  ]);
  assert.equal(getRecentBandChange(series.points), 0.5);
  assert.match(series.summary, /improved by 0\.5 band/i);
});

test("keeps a streak alive when the latest activity was yesterday", () => {
  const now = new Date("2026-08-06T12:00:00.000Z");
  const streak = calculateStudyStreak(
    [
      new Date("2026-08-05T09:00:00.000Z"),
      new Date("2026-08-04T17:00:00.000Z"),
    ],
    now,
  );
  assert.equal(streak, 2);
});
