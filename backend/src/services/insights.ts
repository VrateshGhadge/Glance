import type { DateRange, OperationalInsight, ProcessedServiceUsageRecord } from "../../../shared/types.ts";
import { groupRecords, summarizeUsage } from "./usage-statistics.ts";

const dayInMs = 86_400_000;
const daysPerWeek = 7;
const minWeeklyRequests = 1_000;
const metricRules = {
  error_rate: { label: "Error rate", relative: 50, absolute: 0.25, unit: "%" },
  average_daily_p95_latency: { label: "Average daily p95 latency", relative: 25, absolute: 25, unit: " ms" },
  infrastructure_cost: { label: "Weekly recorded infrastructure cost", relative: 25, absolute: 25, unit: " USD" },
} as const;

export function detectInsights(
  records: readonly ProcessedServiceUsageRecord[],
  range: DateRange,
): OperationalInsight[] {
  const end = Date.parse(range.endDate);
  const currentStart = end - (daysPerWeek - 1) * dayInMs;
  const previousStart = currentStart - daysPerWeek * dayInMs;
  if (previousStart < Date.parse(range.startDate)) return [];

  const comparisonRecords = records.filter(({ date }) => {
    const day = Date.parse(date);
    return day >= previousStart && day <= end;
  });
  const insights: OperationalInsight[] = [];

  for (const [service, group] of groupRecords(comparisonRecords, "service")) {
    const previousRows = group.filter(({ date }) => Date.parse(date) < currentStart);
    const currentRows = group.filter(({ date }) => Date.parse(date) >= currentStart);
    if (!isCompleteWeek(previousRows) || !isCompleteWeek(currentRows)) continue;

    const previous = summarizeUsage(previousRows);
    const current = summarizeUsage(currentRows);
    const enoughTraffic = previous.totalRequests >= minWeeklyRequests && current.totalRequests >= minWeeklyRequests;
    const allDaysHaveTraffic = group.every(({ requests }) => requests > 0);

    if (enoughTraffic && allDaysHaveTraffic && previous.totalErrors >= 10
      && previous.errorRatePercent !== null && current.errorRatePercent !== null) {
      addIncrease(insights, service, "error_rate", previous.errorRatePercent, current.errorRatePercent);
    }

    if (enoughTraffic && allDaysHaveTraffic
      && previous.dailyP95Count === daysPerWeek && current.dailyP95Count === daysPerWeek
      && previous.averageDailyP95Ms !== null && current.averageDailyP95Ms !== null
      && previous.averageDailyP95Ms >= 20) {
      addIncrease(insights, service, "average_daily_p95_latency", previous.averageDailyP95Ms, current.averageDailyP95Ms);
    }

    if (enoughTraffic && allDaysHaveTraffic && previous.recordedCostCount === daysPerWeek
      && current.recordedCostCount === daysPerWeek && previous.totalRecordedCostUsd >= 35) {
      const previousCostPerRequest = previous.totalRecordedCostUsd / previous.totalRequests;
      const currentCostPerRequest = current.totalRecordedCostUsd / current.totalRequests;
      if (currentCostPerRequest >= previousCostPerRequest * 1.20) {
        addIncrease(insights, service, "infrastructure_cost", previous.totalRecordedCostUsd, current.totalRecordedCostUsd);
      }
    }
  }

  return insights;
}

function isCompleteWeek(rows: ProcessedServiceUsageRecord[]): boolean {
  return rows.length === daysPerWeek && new Set(rows.map(({ date }) => date)).size === daysPerWeek;
}

function addIncrease(
  insights: OperationalInsight[],
  service: string,
  metric: OperationalInsight["metric"],
  previousValue: number,
  currentValue: number,
): void {
  const { label, relative, absolute, unit } = metricRules[metric];
  const increase = currentValue - previousValue;
  const percentageChange = (increase / previousValue) * 100;
  if (increase < absolute || percentageChange < relative) return;

  insights.push({
    service,
    metric,
    previousValue,
    currentValue,
    percentageChange,
    explanation: `${service}: ${label} rose from ${previousValue.toFixed(2)}${unit} to ${currentValue.toFixed(2)}${unit} (${percentageChange.toFixed(0)}% higher) compared with the preceding seven days.`,
  });
}
