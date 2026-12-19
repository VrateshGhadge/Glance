import { useState } from "react";
import type { DashboardFilters, DashboardResponse, ServicesResponse } from "../../shared/types";
import { DataQuality, qualityItems } from "./components/data-quality";
import { DateRangePicker } from "./components/date-range-picker";
import { Insights } from "./components/insights";
import { Overview } from "./components/overview";
import { PerformanceChart } from "./components/performance-chart";
import { ServiceTable } from "./components/service-table";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { ThemeToggle, type Theme } from "./components/ui/theme-toggle";
import { useApi } from "./hooks/use-api";
import { displayDays, rangeLength, rangeText, type Metric } from "./lib/dashboard";

export function App() {
  const [theme, setTheme] = useState<Theme>("dark");
  const [filters, setFilters] = useState<DashboardFilters>({});
  const [metric, setMetric] = useState<Metric>("requests");
  const [retry, setRetry] = useState(0);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value?.trim()) params.set(key, value);

  const services = useApi<ServicesResponse>("/api/services", retry);
  const dashboard = useApi<DashboardResponse>(`/api/dashboard${params.size ? `?${params}` : ""}`, retry);
  const data = dashboard.data;
  const datasetRange = data?.datasetDateRange;
  const selectedRange = data?.selectedDateRange ?? null;
  const dayCount = rangeLength(selectedRange);
  const serviceList = services.data?.services ?? [];
  const from = filters.startDate ?? datasetRange?.startDate ?? "";
  const to = filters.endDate ?? datasetRange?.endDate ?? "";
  const days = data ? displayDays(selectedRange, data.dailySeries) : [];
  const quality = data ? qualityItems(data.dataQuality) : [];
  const busy = dashboard.loading || services.loading;
  const error = dashboard.error ?? services.error;

  return (
    <div data-theme={theme} className="dashboard min-h-dvh bg-canvas font-sans text-[13px] leading-[1.4] text-ink">
      <main className="mx-auto flex max-w-[1344px] flex-col gap-6 px-4 pt-6 pb-12 sm:px-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl leading-[1.4] font-semibold tracking-[-.01em]">Service Operations Dashboard</h1>
            <div className="mt-1 font-mono text-xs text-faint">
              service-usage.json
              {datasetRange && ` · ${rangeText(datasetRange, true)}`}
              {services.data && ` · ${serviceList.length} ${serviceList.length === 1 ? "service" : "services"} · daily`}
            </div>
          </div>
          <ThemeToggle theme={theme} onThemeChange={setTheme} />
        </header>

        <div role="group" aria-label="Dashboard filters" className="flex flex-wrap items-center gap-2.5">
          <select aria-label="Filter by service" className="control min-w-[170px]"
            disabled={!services.data} value={filters.service ?? ""}
            onChange={(event) => setFilters({ ...filters, service: event.target.value || undefined })}>
            <option value="">All services{services.data ? ` (${serviceList.length})` : ""}</option>
            {serviceList.map(({ service }) => <option key={service} value={service}>{service}</option>)}
          </select>
          <DateRangePicker bounds={datasetRange} from={from} to={to}
            onChange={(range) => setFilters((previous) => ({ ...previous, ...range }))} />
          <Input type="search" aria-label="Search by service name" placeholder="Search service name…"
            className="max-w-[320px] min-w-[min(200px,100%)] flex-1"
            value={filters.search ?? ""} onChange={(event) => setFilters({ ...filters, search: event.target.value })} />
          <Button onClick={() => setFilters({})}>Reset</Button>
          <span role="status" className="ml-auto font-mono text-xs text-faint">
            {busy ? data ? "Updating…" : "Loading…" : data && `${data.services.length} of ${serviceList.length} services · ${dayCount} ${dayCount === 1 ? "day" : "days"}`}
          </span>
        </div>

        {error && (
          <div role="alert" className="panel flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div><p className="font-medium text-critical">Could not load dashboard data</p><p className="mt-1 text-muted">{error}</p></div>
            <Button onClick={() => setRetry((attempt) => attempt + 1)}>Retry</Button>
          </div>
        )}

        {!data && !error && <div className="panel px-5 py-4 text-muted">Loading the service usage dashboard…</div>}
        {data && !dashboard.error && (
          <div className="contents" aria-busy={dashboard.loading}>
            <Overview stats={data.overview} days={days} />
            <Insights dashboard={data} days={days} onInspect={(service) => setFilters((previous) => ({ ...previous, service, search: undefined }))} />
            <PerformanceChart days={days} overview={data.overview} metric={metric} onMetric={setMetric} />
            <ServiceTable dashboard={data} items={quality} />
            <DataQuality report={data.dataQuality} items={quality} />
          </div>
        )}
      </main>
    </div>
  );
}
