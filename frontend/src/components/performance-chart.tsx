import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { UsageStatistics } from "../../../shared/types";
import { formatMetric, fullDay, metrics, metricValue, shortDay, type ChartDay, type Metric } from "../lib/dashboard";
import { Button } from "./ui/button";

function axisMax(value: number) {
  if (value === 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((step) => step * magnitude >= value) ?? 10;
  return step * magnitude;
}

export function PerformanceChart({
  days, overview, metric, onMetric,
}: {
  days: ChartDay[];
  overview: UsageStatistics;
  metric: Metric;
  onMetric: (metric: Metric) => void;
}) {
  const data = days.map((day) => ({ ...day, value: metricValue(metric, day.stats) }));
  const values = data.flatMap(({ value }) => value === null ? [] : [value]).sort((a, b) => a - b);
  const peak = values.at(-1) ?? 0;
  const peakDate = data.find(({ value }) => value === peak)?.date;
  const average = metric === "errors" ? overview.errorRatePercent
    : values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  const max = axisMax(peak * 1.04);
  const ticks = [0, max / 4, max / 2, max * 0.75, max];
  const median = values[Math.floor(values.length / 2)] ?? 0;
  const highlights = metric === "errors" || metric === "latency";
  const axisLabels = [...new Set(Array.from({ length: 5 }, (_, index) =>
    days[Math.round(index * (days.length - 1) / 4)]?.date).filter(Boolean))];
  const seriesLabel = metrics.find(({ key }) => key === metric)?.label;

  return (
    <section aria-label="Performance chart" className="panel px-5 pt-4 pb-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Chart metric" className="flex flex-wrap gap-1.5">
          {metrics.map(({ key, label }) =>
            <Button key={key} variant="segment" aria-pressed={metric === key} onClick={() => onMetric(key)}>{label}</Button>,
          )}
        </div>
        <div className="font-mono text-xs text-muted">
          {peakDate ? `avg ${formatMetric(metric, average, true)} · peak ${formatMetric(metric, peak, true)} on ${shortDay(peakDate)}` : "No data"}
        </div>
      </div>
      {values.length === 0 ? (
        <div className="mt-5 grid h-60 place-items-center text-center text-muted">No {seriesLabel?.toLowerCase()} data for this selection.</div>
      ) : (
        <>
          <div className="relative mt-5 ml-[52px] h-60 min-w-0" role="group" aria-label={`Daily ${seriesLabel?.toLowerCase()}. Use the arrow keys on the chart to explore days.`}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 600, height: 240 }}>
              <BarChart data={data} margin={{ top: 0, right: 0, bottom: 0, left: 0 }} barCategoryGap="20%">
                <CartesianGrid vertical={false} horizontalValues={ticks} stroke="var(--grid)" />
                <XAxis dataKey="date" hide />
                <YAxis hide domain={[0, max]} />
                {average !== null && <ReferenceLine y={average} stroke="var(--fa)" strokeDasharray="3 4" />}
                <Bar dataKey="value" isAnimationActive={false}>
                  {data.map(({ date, value }) => (
                    <Cell key={date} fill={highlights && value !== null && value > 2.5 * median ? "var(--rd)"
                      : highlights && value !== null && value > 1.5 * median ? "var(--am)" : "var(--bar)"}
                      fillOpacity={highlights && value !== null && value > 1.5 * median ? 1 : 0.8} />
                  ))}
                </Bar>
                <Tooltip
                  filterNull={false} isAnimationActive={false} position={{ y: 8 }}
                  cursor={{ fill: "var(--fa)", fillOpacity: 0.08 }}
                  content={({ active, label }) => {
                    const day = active && typeof label === "string" ? data.find(({ date }) => date === label) : undefined;
                    return day ? <ChartTooltip day={day} /> : null;
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
            {ticks.map((tick) => (
              <span key={tick} className="pointer-events-none absolute -left-[52px] w-11 -translate-y-1/2 text-right font-mono text-[11px] whitespace-nowrap text-faint"
                style={{ top: `${(1 - tick / max) * 100}%` }}>
                {formatMetric(metric, tick, true)}
              </span>
            ))}
          </div>
          <div className="mt-2 ml-[52px] flex justify-between font-mono text-[11px] text-faint" aria-hidden="true">
            {axisLabels.map((date) => <span key={date}>{shortDay(date)}</span>)}
          </div>
        </>
      )}
    </section>
  );
}

function ChartTooltip({ day }: { day: ChartDay }) {
  return (
    <div className="panel min-w-[190px] rounded-md px-3 py-2.5 text-xs">
      <div className="mb-1.5 font-mono">{fullDay(day.date)}</div>
      {metrics.map(({ key, tooltip }) => (
        <div key={key} className="flex justify-between gap-4 leading-[1.7]">
          <span className="text-muted">{tooltip}</span>
          <span className="font-mono">{formatMetric(key, metricValue(key, day.stats))}</span>
        </div>
      ))}
    </div>
  );
}
