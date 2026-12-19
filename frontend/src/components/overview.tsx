import { Bar, BarChart, ResponsiveContainer, YAxis } from "recharts";
import type { UsageStatistics } from "../../../shared/types";
import { comparisonWeeks, formatMetric, metricValue, relativeChange, weeklyMetric, type ChartDay, type Metric } from "../lib/dashboard";

const cards = [
  { metric: "requests", label: "Total requests" },
  { metric: "errors", label: "Overall error rate" },
  { metric: "cost", label: "Infrastructure cost" },
] as const;

export function Overview({ stats, days }: { stats: UsageStatistics; days: ChartDay[] }) {
  const weeks = comparisonWeeks(days);
  return (
    <section aria-label="Overview metrics" className="panel grid divide-y divide-divider sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      {cards.map(({ metric, label }) => {
        const current = weeks ? weeklyMetric(weeks.current, metric) : null;
        const previous = weeks ? weeklyMetric(weeks.previous, metric) : null;
        const change = relativeChange(previous, current);
        const value = metricValue(metric, stats);
        return (
          <div key={metric} className="flex min-w-0 flex-col gap-1.5 px-5 py-4">
            <h2 className="section-label">{label}</h2>
            <div className="flex items-end justify-between gap-3">
              <div className="font-mono text-[26px] font-medium tracking-[-.02em]">
                <span aria-label={value === null ? "Unavailable" : undefined}>{formatMetric(metric, value)}</span>
              </div>
              <MiniBars days={days} metric={metric} />
            </div>
            <div className={`font-mono text-xs ${metric === "errors" && change !== null && change >= 25 ? "text-critical" : change !== null && (metric === "errors" && change >= 10 || metric === "cost" && change >= 15) ? "text-warning" : "text-muted"}`}>
              {change === null ? (
                days.length < 14 ? "Select ≥ 14 days for 7-day trend" : "7-day trend unavailable"
              ) : (
                <>{change >= 0 ? "▲ +" : "▼ "}{change.toFixed(1)}% vs prior 7d
                  {metric === "errors" ? ` · ${formatMetric("errors", current)} now` : metric === "cost" ? " · per service-day" : ""}
                </>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function MiniBars({ days, metric }: { days: ChartDay[]; metric: Metric }) {
  const data = days.map(({ stats }) => ({ value: metricValue(metric, stats) }));
  const peak = Math.max(0, ...data.map(({ value }) => value ?? 0));
  if (peak === 0) return null;
  return (
    <div className="h-[26px] w-[120px] min-w-[20px]" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 120, height: 26 }}>
        <BarChart data={data} margin={{ top: 0, right: 0, bottom: 0, left: 0 }} barCategoryGap="15%" accessibilityLayer={false}>
          <YAxis hide domain={[0, peak]} />
          <Bar dataKey="value" fill="var(--fa)" fillOpacity={0.7} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
