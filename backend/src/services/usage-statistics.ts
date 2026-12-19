import type { ProcessedServiceUsageRecord, UsageStatistics } from "../../../shared/types.ts";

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
  return groupRecords(records, "service").map(([service, group]) => ({
    service,
    regions: [...new Set(group.map(({ region }) => region))].sort(),
    ...summarizeUsage(group),
  }));
}

export function summarizeByDay(records: readonly ProcessedServiceUsageRecord[]) {
  return groupRecords(records, "date").map(([date, group]) => ({
    date,
    ...summarizeUsage(group),
  }));
}

export function groupRecords(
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

  return [...groups].sort(([a], [b]) => a.localeCompare(b));
}
