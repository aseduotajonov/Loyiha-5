export type DashboardTrendSkill =
  "overall" | "listening" | "reading" | "writing" | "speaking";

export type DashboardEvaluationMethod =
  "objective_conversion" | "ai" | "human" | "combined";

export type DashboardConfidence = "high" | "medium" | "low";

export type DashboardTrendPoint = {
  id: string;
  attemptId: string | null;
  date: string;
  band: number;
  title: string;
  skill: DashboardTrendSkill;
  assessmentType: string;
  evaluationMethod: DashboardEvaluationMethod;
  confidence: DashboardConfidence | null;
  comparisonKey: string;
  rawScore: number | null;
  actionRoute: string;
};

export type DashboardTrendSeries = {
  skill: DashboardTrendSkill;
  label: string;
  points: DashboardTrendPoint[];
  summary: string;
  comparisonLabel: string | null;
};

export function selectComparableTrend(
  points: DashboardTrendPoint[],
  limit = 8,
) {
  const chronological = [...points].sort(
    (left, right) =>
      new Date(left.date).getTime() - new Date(right.date).getTime(),
  );
  const latest = chronological.at(-1);
  if (!latest) return [];

  return chronological
    .filter((point) => point.comparisonKey === latest.comparisonKey)
    .slice(-limit);
}

export function buildTrendSeries(
  skill: DashboardTrendSkill,
  label: string,
  points: DashboardTrendPoint[],
): DashboardTrendSeries {
  const comparable = selectComparableTrend(points);
  const latest = comparable.at(-1);

  return {
    skill,
    label,
    points: comparable,
    summary: describeTrend(label, comparable),
    comparisonLabel: latest?.assessmentType ?? null,
  };
}

export function getRecentBandChange(points: DashboardTrendPoint[]) {
  if (points.length < 2) return null;
  return roundToHalf(points.at(-1)!.band - points.at(-2)!.band);
}

// Compare only earlier results of the same skill and assessment type.
export function getPointBandChange(
  point: DashboardTrendPoint,
  history: DashboardTrendPoint[],
) {
  const previous = history
    .filter(
      (item) =>
        item.skill === point.skill &&
        item.comparisonKey === point.comparisonKey &&
        new Date(item.date).getTime() < new Date(point.date).getTime(),
    )
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
  return previous ? roundToHalf(point.band - previous.band) : null;
}

export function describeTrend(label: string, points: DashboardTrendPoint[]) {
  if (!points.length) {
    return `No comparable ${label.toLowerCase()} results are available yet.`;
  }
  if (points.length === 1) {
    return `One comparable ${label.toLowerCase()} result is available. Complete one more to establish a trend.`;
  }

  const change = getRecentBandChange(points) ?? 0;
  const period = `across ${points.length} comparable results`;
  if (change > 0)
    return `${label} improved by ${change.toFixed(1)} band ${period}.`;
  if (change < 0)
    return `${label} decreased by ${Math.abs(change).toFixed(1)} band ${period}.`;
  return `${label} remained stable at Band ${points.at(-1)!.band.toFixed(1)} ${period}.`;
}

export function calculateStudyStreak(activityDates: Date[], now = new Date()) {
  const completedDates = new Set(activityDates.map(toUtcDateKey));
  const cursor = startOfUtcDay(now);

  if (!completedDates.has(toUtcDateKey(cursor))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  let streak = 0;
  while (completedDates.has(toUtcDateKey(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export function isDateInCurrentUtcWeek(value: Date, now = new Date()) {
  const start = startOfUtcDay(now);
  const day = start.getUTCDay();
  const daysSinceMonday = day === 0 ? 6 : day - 1;
  start.setUTCDate(start.getUTCDate() - daysSinceMonday);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 7);
  return value >= start && value < end;
}

function roundToHalf(value: number) {
  return Math.round(value * 2) / 2;
}

function startOfUtcDay(value: Date) {
  return new Date(
    Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()),
  );
}

function toUtcDateKey(value: Date) {
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}-${String(value.getUTCDate()).padStart(2, "0")}`;
}
