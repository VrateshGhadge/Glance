import { useState } from "react";
import { Line, LineChart, YAxis } from "recharts";
import type { DashboardResponse, OperationalInsight } from "../../../shared/types";
import { comparisonWeeks, displayDays, formatMetric, metricValue, rangeText, relativeChange, weeklyMetric } from "../lib/dashboard";
import type { QualityItem } from "./data-quality";

const columns = [
  { key: "service", title: "Service", width: "20%", numeric: false },
  { key: "region", title: "Region", width: "12%", numeric: false },
  { key: "requests", title: "Requests", width: "12%", numeric: true },
  { key: "errors", title: "Error rate", width: "11%", numeric: true },
  { key: "latency", title: "Avg p95", width: "14%", numeric: true },
  { key: "cost", title: "Cost", width: "12%", numeric: true },
  { key: "trend", title: "Trend", width: "19%", numeric: false },
] as const;

type Column = typeof columns[number]["key"];
type Sort = { key: Column; ascending: boolean };

function trendText(insights: OperationalInsight[], change: number | null) {
  if (insights.length) {
    const labels = { average_daily_p95_latency: "p95", error_rate: "err", infrastructure_cost: "cost" };
    const order: OperationalInsight["metric"][] = ["average_daily_p95_latency", "error_rate", "infrastructure_cost"];
    return order.flatMap((metric) => {
      const insight = insights.find((item) => item.metric === metric);
      return insight ? [`${labels[metric]} ×${(1 + insight.percentageChange / 100).toFixed(1)}`] : [];
    }).join(" · ");
  }
  return change === null ? "—" : change <= -15 ? "Improving" : "Stable";
}

function compare(a: string | number | null, b: string | number | null, ascending: boolean) {
  if (a === null) return b === null ? 0 : 1;
  if (b === null) return -1;
  const direction = ascending ? 1 : -1;
  return (typeof a === "string" && typeof b === "string" ? a.localeCompare(b) : Number(a) - Number(b)) * direction;
}

export function ServiceTable({ dashboard, items }: { dashboard: DashboardResponse; items: QualityItem[] }) {
  const [sort, setSort] = useState<Sort>({ key: "errors", ascending: false });
  const { selectedDateRange: range, serviceDailySeries, services, insights } = dashboard;
  const rows = services.map((stats) => {
    const days = displayDays(range, serviceDailySeries.filter(({ service }) => service === stats.service));
    const series = days.map(({ stats }) => ({ value: metricValue("latency", stats) }));
    const flagged = insights.filter(({ service }) => service === stats.service);
    const weeks = comparisonWeeks(days);
    const changes = weeks ? (["errors", "latency"] as const)
      .filter((metric) => metric !== "latency" || [...weeks.previous, ...weeks.current].every(({ dailyP95Count }) => dailyP95Count === 1))
      .flatMap((metric) => {
        const change = relativeChange(weeklyMetric(weeks.previous, metric), weeklyMetric(weeks.current, metric));
        return change === null ? [] : [change];
      }) : [];
    const change = changes.length ? Math.max(...changes) : null;
    const notes = items.flatMap(({ notes }) => notes)
      .filter(({ date, service }) => service === stats.service && (!date || (range && date >= range.startDate && date <= range.endDate)))
      .map(({ text }) => text);
    return {
      values: {
        service: stats.service,
        region: stats.regions.join(", "),
        requests: metricValue("requests", stats),
        errors: metricValue("errors", stats),
        latency: metricValue("latency", stats),
        cost: metricValue("cost", stats),
        trend: flagged.length ? Math.max(...flagged.map(({ percentageChange }) => percentageChange), change ?? 0) : change,
      },
      flagged, series, trend: trendText(flagged, change), notes,
    };
  });
  rows.sort((a, b) => compare(a.values[sort.key], b.values[sort.key], sort.ascending) || a.values.service.localeCompare(b.values.service));

  return (
    <section aria-label="Service breakdown">
      <div className="section-heading">
        <h2 className="section-label">Service breakdown</h2>
        {range && <div className="font-mono text-[11px] text-faint">Range {rangeText(range)} · avg p95 = mean of daily p95</div>}
      </div>
      <div className="panel overflow-x-auto" role="region" aria-label="Sortable service breakdown table" tabIndex={0}>
        <table className="w-full min-w-[900px] border-separate border-spacing-0 text-left text-[13px]">
          <thead>
            <tr>
              {columns.map(({ key, title, width, numeric }) => (
                <th
                  key={key} scope="col" style={{ width }}
                  className={`h-9 border-b border-frame px-4 font-normal whitespace-nowrap ${numeric ? "text-right" : ""}`}
                  aria-sort={sort.key === key ? sort.ascending ? "ascending" : "descending" : undefined}
                >
                  <button type="button" className="section-label cursor-pointer hover:text-ink"
                    onClick={() => setSort({ key, ascending: sort.key === key ? !sort.ascending : key === "service" || key === "region" })}>
                    {title}{sort.key === key && <span aria-hidden="true"> {sort.ascending ? "↑" : "↓"}</span>}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ values, flagged, series, trend, notes }) => {
              const color = flagged.length > 1 ? "text-critical" : flagged.length ? "text-warning" : "text-muted";
              const sparkColor = flagged.length > 1 ? "var(--rd)" : flagged.length ? "var(--am)" : "var(--fa)";
              return (
                <tr key={values.service} className="group">
                  <td className="border-b border-divider px-4 py-2.5 group-last:border-b-0 group-hover:bg-hover">
                    <div className="font-mono">{values.service}</div>
                    {notes.length > 0 && <div className="text-[11px] text-faint">{notes.join(" · ")}</div>}
                  </td>
                  <td className="border-b border-divider px-4 py-2.5 font-mono text-xs text-muted group-last:border-b-0 group-hover:bg-hover">{values.region || "—"}</td>
                  {(["requests", "errors", "latency", "cost"] as const).map((metric) => (
                    <td key={metric} className={`border-b border-divider px-4 py-2.5 text-right font-mono whitespace-nowrap group-last:border-b-0 group-hover:bg-hover
                      ${metric === "errors" && flagged.some(({ metric }) => metric === "error_rate") || metric === "latency" && flagged.some(({ metric }) => metric === "average_daily_p95_latency") || metric === "cost" && flagged.some(({ metric }) => metric === "infrastructure_cost") ? color : ""}`}>
                      {formatMetric(metric, values[metric])}
                    </td>
                  ))}
                  <td className="border-b border-divider px-4 py-2.5 group-last:border-b-0 group-hover:bg-hover">
                    <div className="flex items-center gap-2.5">
                      <div className="h-5 w-20 shrink-0" aria-hidden="true">
                        {series.filter(({ value }) => value !== null).length > 1 && (
                          <LineChart width={80} height={20} data={series} margin={{ top: 2, right: 0, bottom: 2, left: 0 }} accessibilityLayer={false}>
                            <YAxis hide domain={["dataMin", "dataMax"]} />
                            <Line dataKey="value" stroke={sparkColor} strokeWidth={1.5} dot={false} isAnimationActive={false} />
                          </LineChart>
                        )}
                      </div>
                      <span className={`font-mono text-xs ${color}`}>{trend}</span>
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={7} className="p-5 text-muted">No services match the current filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
