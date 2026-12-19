import type { DailyUsageStatistics, DateRange, UsageStatistics } from "../../../shared/types";

const dayMs = 86_400_000;
const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export const numberText = (value: number) => integer.format(value);
export const currency = (value: number) => dollars.format(value);
export const shortDay = (value: string) => shortDate.format(new Date(value));
export const fullDay = (value: string) => fullDate.format(new Date(value));

export function rangeText({ startDate, endDate }: DateRange, withYear = false) {
  if (startDate === endDate) return withYear ? fullDay(endDate) : shortDay(endDate);
  const sameYear = startDate.slice(0, 4) === endDate.slice(0, 4);
  return `${withYear && !sameYear ? fullDay(startDate) : shortDay(startDate)} – ${withYear ? fullDay(endDate) : shortDay(endDate)}`;
}

export function rangeLength(range: DateRange | null) {
  return range ? Math.round((Date.parse(range.endDate) - Date.parse(range.startDate)) / dayMs) + 1 : 0;
}

export function displayDays(range: DateRange | null, rows: readonly DailyUsageStatistics[]) {
  const byDate = new Map(rows.map((row) => [row.date, row]));
  const first = range ? Date.parse(range.startDate) : 0;
  return Array.from({ length: rangeLength(range) }, (_, offset) => {
    const date = new Date(first + offset * dayMs).toISOString().slice(0, 10);
    return { date, stats: byDate.get(date) };
  });
}

export const metrics = [
  { key: "requests", label: "Request volume", tooltip: "Requests" },
  { key: "errors", label: "Error rate", tooltip: "Error rate" },
  { key: "latency", label: "Response time (p95)", tooltip: "Avg daily p95" },
  { key: "cost", label: "Infrastructure cost", tooltip: "Recorded cost" },
] as const;

export type Metric = typeof metrics[number]["key"];
export type ChartDay = ReturnType<typeof displayDays>[number];

export function metricValue(metric: Metric, stats?: UsageStatistics): number | null {
  if (!stats?.recordCount) return null;
  if (metric === "requests") return stats.totalRequests;
  if (metric === "errors") return stats.errorRatePercent;
  if (metric === "latency") return stats.averageDailyP95Ms;
  return stats.recordedCostCount ? stats.totalRecordedCostUsd : null;
}

function compactNumber(value: number) {
  if (value >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(value >= 1e5 ? 0 : 1)}k`;
  return numberText(value);
}

export function formatMetric(metric: Metric, value: number | null, compact = false) {
  if (value === null) return "—";
  if (metric === "errors") return `${value.toFixed(2)}%`;
  if (metric === "latency") return `${numberText(value)} ms`;
  if (metric === "cost") return compact ? `$${compactNumber(value)}` : currency(value);
  return compact ? compactNumber(value) : numberText(value);
}

export function comparisonWeeks(days: ChartDay[]) {
  const previous = days.slice(-14, -7).flatMap(({ stats }) => stats ? [stats] : []);
  const current = days.slice(-7).flatMap(({ stats }) => stats ? [stats] : []);
  return previous.length === 7 && current.length === 7 ? { previous, current } : null;
}

export function weeklyMetric(rows: DailyUsageStatistics[], metric: Metric) {
  const sum = (field: keyof Omit<DailyUsageStatistics, "date">) =>
    rows.reduce((total, row) => total + (row[field] ?? 0), 0);

  if (metric === "requests") return sum("totalRequests") / sum("recordCount");
  if (metric === "errors") {
    const requests = sum("totalRequests");
    return requests ? (sum("totalErrors") / requests) * 100 : null;
  }
  if (metric === "cost") {
    const count = sum("recordedCostCount");
    return count ? sum("totalRecordedCostUsd") / count : null;
  }
  const count = sum("dailyP95Count");
  return count ? rows.reduce((total, row) => total + (row.averageDailyP95Ms ?? 0) * row.dailyP95Count, 0) / count : null;
}

export function relativeChange(previous: number | null, current: number | null) {
  return previous && current !== null ? ((current - previous) / previous) * 100 : null;
}
