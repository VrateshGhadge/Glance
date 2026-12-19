import type { DashboardFilters, DashboardResponse, DateRange } from "../../../shared/types.ts";
import { detectInsights } from "./insights.ts";
import type { ProcessedServiceUsage } from "./service-usage.ts";
import { summarizeByDay, summarizeByService, summarizeUsage } from "./usage-statistics.ts";

export function buildDashboard(dataset: ProcessedServiceUsage, filters: DashboardFilters): DashboardResponse {
  const { records, datasetDateRange, ...dataQuality } = dataset;
  const selectedDateRange = intersectDateRange(datasetDateRange, filters);
  const selectedRecords = selectedDateRange
    ? records.filter(({ date, service }) =>
      date >= selectedDateRange.startDate && date <= selectedDateRange.endDate
      && (!filters.service || service === filters.service)
      && (!filters.search || service.includes(filters.search)))
    : [];

  return {
    overview: summarizeUsage(selectedRecords),
    services: summarizeByService(selectedRecords),
    dailySeries: summarizeByDay(selectedRecords),
    serviceDailySeries: selectedRecords.map((record) => ({
      service: record.service,
      date: record.date,
      ...summarizeUsage([record]),
    })),
    insights: selectedDateRange ? detectInsights(selectedRecords, selectedDateRange) : [],
    dataQuality,
    datasetDateRange,
    selectedDateRange,
  };
}

function intersectDateRange(
  available: DateRange | null,
  { startDate, endDate }: DashboardFilters,
): DateRange | null {
  if (!available) return null;

  const start = startDate && startDate > available.startDate ? startDate : available.startDate;
  const end = endDate && endDate < available.endDate ? endDate : available.endDate;
  return start <= end ? { startDate: start, endDate: end } : null;
}
