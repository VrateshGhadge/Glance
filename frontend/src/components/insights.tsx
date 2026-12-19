import type { DashboardResponse, OperationalInsight } from "../../../shared/types";
import { formatMetric, rangeLength, rangeText, type ChartDay, type Metric } from "../lib/dashboard";
import { Button } from "./ui/button";

const insightMetrics = [
  { key: "error_rate", metric: "errors", label: "Error rate" },
  { key: "average_daily_p95_latency", metric: "latency", label: "p95 latency" },
  { key: "infrastructure_cost", metric: "cost", label: "Infrastructure cost" },
] as const;

export function Insights({ dashboard, days, onInspect }: {
  dashboard: DashboardResponse;
  days: ChartDay[];
  onInspect: (service: string) => void;
}) {
  const { insights, services, selectedDateRange } = dashboard;
  const groups = new Map<string, OperationalInsight[]>();
  for (const insight of insights) {
    const group = groups.get(insight.service) ?? [];
    group.push(insight);
    groups.set(insight.service, group);
  }
  const enoughDays = rangeLength(selectedDateRange) >= 14;
  const comparison = enoughDays ? { startDate: days.at(-14)!.date, endDate: days.at(-8)!.date } : null;

  return (
    <section aria-label="Actionable insights">
      <div className="section-heading">
        <h2 className="section-label">Needs attention · {groups.size} {groups.size === 1 ? "service" : "services"}</h2>
        {comparison && <span className="font-mono text-[11px] text-faint">Last 7 days vs baseline ({rangeText(comparison)})</span>}
      </div>
      <div className="panel divide-y divide-divider">
        {groups.size === 0 && (
          <div className="px-5 py-4 text-muted">
            {services.length === 0 ? "No services match the current filters."
              : enoughDays ? "No increase met the alert thresholds for services with comparable weeks."
                : "Select at least 14 days to compare the last 7 days with a baseline."}
          </div>
        )}
        {[...groups].map(([service, group]) => {
          const severe = group.length > 1;
          const color = severe ? "text-critical" : "text-warning";
          return (
            <div key={service} className="flex flex-wrap items-start gap-x-7 gap-y-4 px-5 py-4">
              <div className="basis-[170px]">
                <div className="flex items-center gap-2">
                  <span className={`size-[7px] rounded-full ${severe ? "bg-critical" : "bg-warning"}`} aria-hidden="true" />
                  <span className="font-mono text-sm font-medium">{service}</span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-faint">{services.find((row) => row.service === service)?.regions.join(", ")}</div>
                <div className={`mt-1.5 font-mono text-xs ${color}`}>Investigate · last 7d</div>
              </div>
              {insightMetrics.map(({ key, metric, label }) => {
                const insight = group.find((item) => item.metric === key);
                if (key === "infrastructure_cost" && !insight) return null;
                return <InsightMetric key={key} metric={metric} label={label} insight={insight} color={color} />;
              })}
              <p className="max-w-[520px] min-w-0 flex-[1_1_280px] leading-[1.55] text-muted">
                {group.map(({ explanation }) => explanation.replace(`${service}: `, "")).join(" ")}
              </p>
              <Button onClick={() => onInspect(service)} aria-label={`Inspect ${service}`}>Inspect</Button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function InsightMetric({ metric, label, insight, color }: {
  metric: Metric;
  label: string;
  insight?: OperationalInsight;
  color: string;
}) {
  return (
    <div className={metric === "errors" ? "basis-[170px]" : "basis-[190px]"}>
      <div className="section-label">{label}</div>
      {insight ? (
        <>
          <div className={`mt-1 font-mono text-[15px] whitespace-nowrap ${color}`}>
            {metric === "latency" ? formatMetric(metric, insight.previousValue).replace(" ms", "") : formatMetric(metric, insight.previousValue)}
            {" → "}{formatMetric(metric, insight.currentValue)}
          </div>
          <div className={`font-mono text-xs ${color}`}>×{(1 + insight.percentageChange / 100).toFixed(1)} vs baseline</div>
        </>
      ) : <div className="mt-1 font-mono text-[15px] text-muted">—</div>}
    </div>
  );
}
