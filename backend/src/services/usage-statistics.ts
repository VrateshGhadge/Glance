import type { ProcessedServiceUsageRecord } from "../../../shared/types.ts";

export interface UsageStatistics {
  recordCount: number;
  totalRequests: number;
  totalErrors: number;
  errorRatePercent: number | null;
  totalRecordedCostUsd: number;
  recordedCostCount: number;
  averageDailyP95Ms: number | null;
  dailyP95Count: number;
}

export function summarizeUsage(records: readonly ProcessedServiceUsageRecord[]): UsageStatistics {
  let totalRequests = 0;
  let totalErrors = 0;
  let recordedCost = 0;
  let recordedCostCount = 0;
  let dailyP95Sum = 0;
  let dailyP95Count = 0;

  for (const record of records) {
    totalRequests += record.requests;
    totalErrors += record.errors;
    if (record.cost_usd !== null) {
      recordedCost += record.cost_usd;
      recordedCostCount++;
    }
    if (record.p95_ms !== null) {
      dailyP95Sum += record.p95_ms;
      dailyP95Count++;
    }
  }

  return {
    recordCount: records.length,
    totalRequests,
    totalErrors,
    errorRatePercent: totalRequests > 0 ? (totalErrors / totalRequests) * 100 : null,
    totalRecordedCostUsd: Number(recordedCost.toFixed(2)),
    recordedCostCount,
    averageDailyP95Ms: dailyP95Count > 0 ? dailyP95Sum / dailyP95Count : null,
    dailyP95Count,
  };
}

export function summarizeByService(records: readonly ProcessedServiceUsageRecord[]) {
  return summarizeGroups(records, "service").map(({ key, stats }) => ({ service: key, ...stats }));
}

export function summarizeByDay(records: readonly ProcessedServiceUsageRecord[]) {
  return summarizeGroups(records, "date").map(({ key, stats }) => ({ date: key, ...stats }));
}

function summarizeGroups(
  records: readonly ProcessedServiceUsageRecord[],
  field: "service" | "date",
) {
  const groups = new Map<string, ProcessedServiceUsageRecord[]>();
  for (const record of records) {
    const key = record[field];
    const group = groups.get(key) ?? [];
    group.push(record);
    groups.set(key, group);
  }

  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, group]) => ({ key, stats: summarizeUsage(group) }));
}
