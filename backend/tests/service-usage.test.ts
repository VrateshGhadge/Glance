import { describe, expect, it } from "vitest";
import { loadServiceUsage, processServiceUsage } from "../src/services/service-usage.ts";
import { summarizeByDay, summarizeByService, summarizeUsage } from "../src/services/usage-statistics.ts";

const sample = {
  date: "2026-10-01",
  service: "payments-api",
  region: "ap-south-1",
  requests: 100,
  errors: 10,
  p95_ms: 50,
  cost_usd: 6,
};

describe("service usage", () => {
  it("reconciles exclusions, coverage, and totals against the supplied file", async () => {
    const { sourceRecordCount, records, excludedRecords, warnings, missingServiceDates } =
      await loadServiceUsage();

    expect(sourceRecordCount).toBe(241);
    expect(records).toHaveLength(239);
    expect(excludedRecords).toMatchObject([
      { row: 91, reason: "exact_duplicate", duplicateOfRow: 90 },
      { row: 152, reason: "conflicting_service_date", retainedRow: 147, record: { service: "Payments-API" } },
    ]);
    expect(warnings).toMatchObject([
      { code: "missing_p95", date: "2026-10-05", service: "media-resize" },
      { code: "negative_cost", date: "2026-10-09", service: "search", reportedCostUsd: -130.28 },
      { code: "missing_p95", date: "2026-10-15", service: "auth-api" },
      { code: "normalized_service", originalService: "Payments-API", service: "payments-api" },
    ]);
    expect(missingServiceDates).toEqual([{ date: "2026-10-19", service: "web-gateway" }]);
    expect(records.filter(({ date }) => date === "2026-10-19")).toHaveLength(7);
    expect(records.find(({ date, service }) => date === "2026-10-19" && service === "payments-api"))
      .toMatchObject({ requests: 95_398, p95_ms: 183 });
    expect(records.find(({ date, service }) => date === "2026-10-09" && service === "search"))
      .toMatchObject({ requests: 273_809, errors: 1_695, p95_ms: 248, cost_usd: null });

    const summary = summarizeUsage(records);
    expect(summary).toMatchObject({
      totalRequests: 44_229_319, totalErrors: 167_518, totalRecordedCostUsd: 16_713.25,
      recordedCostCount: 238, dailyP95Count: 237,
    });
    expect(summary.errorRatePercent).toBeCloseTo(0.3787487662);
    expect(summary.averageDailyP95Ms).toBeCloseTo(295.9156118);

    const services = summarizeByService(records);
    expect(services).toHaveLength(8);
    expect(services.find(({ service }) => service === "web-gateway"))
      .toMatchObject({ recordCount: 29, totalRequests: 15_859_181 });
    expect(services.find(({ service }) => service === "search"))
      .toMatchObject({ recordedCostCount: 29, totalRecordedCostUsd: 3_314.21 });

    const days = summarizeByDay(records);
    expect(days).toHaveLength(30);
    expect(days[0].date).toBe("2026-10-01");
    expect(days[29].date).toBe("2026-10-30");
    expect(days[18]).toMatchObject({ date: "2026-10-19", recordCount: 7, totalRequests: 1_049_175 });
    expect(days[24]).toMatchObject({ date: "2026-10-25", recordCount: 8, totalRequests: 998_917 });
  });

  it("counts a duplicate once and retains the same metrics on another date", () => {
    const result = processServiceUsage([sample, { ...sample }, { ...sample, date: "2026-10-02" }]);
    expect(result.records.map(({ date }) => date)).toEqual(["2026-10-01", "2026-10-02"]);
    expect(result.excludedRecords).toEqual([
      { row: 2, record: sample, reason: "exact_duplicate", duplicateOfRow: 1 },
    ]);
    expect(summarizeUsage(result.records)).toMatchObject({ totalRequests: 200, totalErrors: 20, totalRecordedCostUsd: 12 });
  });

  it("prefers a consistent canonical record and leaves unresolved conflicts missing", () => {
    const result = processServiceUsage([
      { ...sample, service: "Payments-API", requests: 900 },
      sample,
      { ...sample, service: " payments-api " },
      { ...sample, date: "2026-10-03" },
      { ...sample, date: "2026-10-03", requests: 200 },
      { ...sample, date: "2026-10-04", service: "Payments-API" },
    ]);

    expect(result.records.map(({ date, service, requests }) => ({ date, service, requests }))).toEqual([
      { date: "2026-10-01", service: "payments-api", requests: 100 },
      { date: "2026-10-04", service: "payments-api", requests: 100 },
    ]);
    expect(result.excludedRecords).toMatchObject([
      { row: 1, reason: "conflicting_service_date", retainedRow: 2 },
      { row: 3, reason: "equivalent_service_date", retainedRow: 2 },
      { row: 4, reason: "conflicting_service_date", retainedRow: null },
      { row: 5, reason: "conflicting_service_date", retainedRow: null },
    ]);
    expect(result.missingServiceDates).toEqual([
      { date: "2026-10-02", service: "payments-api" },
      { date: "2026-10-03", service: "payments-api" },
    ]);
  });

  it("preserves the field-level reason for invalid records", () => {
    const result = processServiceUsage([
      { ...sample, date: "2026-02-30" },
      { ...sample, errors: 101 },
      { ...sample, requests: "100" },
    ]);

    expect(result.excludedRecords).toMatchObject([
      { row: 1, reason: "invalid_record", issues: [{ path: "date" }] },
      { row: 2, reason: "invalid_record", issues: [{ path: "errors" }] },
      { row: 3, reason: "invalid_record", issues: [{ path: "requests" }] },
    ]);
    expect(result.records).toEqual([]);
  });

  it("leaves missing latency and invalid cost unavailable but still counts traffic", () => {
    const { p95_ms: _p95, ...withoutLatency } = sample;
    const result = processServiceUsage([
      { ...withoutLatency, cost_usd: -2 },
      { ...sample, date: "2026-10-02", p95_ms: 0, cost_usd: 0 },
    ]);

    expect(result.excludedRecords).toEqual([]);
    expect(result.records[0]).toMatchObject({ p95_ms: null, cost_usd: null, requests: 100, errors: 10 });
    expect(result.warnings).toMatchObject([
      { row: 1, code: "missing_p95" },
      { row: 1, code: "negative_cost", reportedCostUsd: -2 },
    ]);
    expect(summarizeUsage(result.records)).toEqual({
      recordCount: 2, totalRequests: 200, totalErrors: 20, errorRatePercent: 10,
      totalRecordedCostUsd: 0, recordedCostCount: 1, averageDailyP95Ms: 0, dailyP95Count: 1,
    });
  });

  it("weights error rates by request volume across days and across services", () => {
    const highVolume = { ...sample, requests: 900, errors: 9 };
    const { records } = processServiceUsage([
      sample,
      { ...highVolume, date: "2026-10-02" },
      { ...highVolume, service: "ledger" },
    ]);

    expect(summarizeByDay(records)[0]).toMatchObject({ totalRequests: 1_000, totalErrors: 19, errorRatePercent: 1.9 });
    expect(summarizeByService(records).find(({ service }) => service === sample.service))
      .toMatchObject({ totalRequests: 1_000, totalErrors: 19, errorRatePercent: 1.9 });
    expect(summarizeUsage(records).errorRatePercent).toBeCloseTo((28 / 1_900) * 100, 10);
  });

  it("handles empty input and reports rates as unknown when no requests were recorded", () => {
    const empty = processServiceUsage([]);
    expect(empty.records).toEqual([]);
    expect(empty.missingServiceDates).toEqual([]);
    expect(summarizeByDay(empty.records)).toEqual([]);
    expect(summarizeByService(empty.records)).toEqual([]);
    expect(summarizeUsage(empty.records)).toEqual({
      recordCount: 0, totalRequests: 0, totalErrors: 0, errorRatePercent: null,
      totalRecordedCostUsd: 0, recordedCostCount: 0, averageDailyP95Ms: null, dailyP95Count: 0,
    });
    const idle = processServiceUsage([{ ...sample, requests: 0, errors: 0 }]);
    expect(summarizeUsage(idle.records)).toMatchObject({ errorRatePercent: null, averageDailyP95Ms: 50 });
    expect(() => processServiceUsage({ records: [] })).toThrow();
  });
});
