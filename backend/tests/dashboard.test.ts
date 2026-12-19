import { describe, expect, it } from "vitest";
import { dashboardQuerySchema } from "../src/schemas/dashboard-query.ts";
import { buildDashboard } from "../src/services/dashboard.ts";
import { loadServiceUsage, processServiceUsage } from "../src/services/service-usage.ts";
import type { ServiceUsageRecord } from "../../shared/types.ts";

describe("dashboard", () => {
  it("filters the supplied data and computes the latest search degradation", async () => {
    const dataset = await loadServiceUsage();
    const filters = dashboardQuerySchema.parse({
      search: "  SEA ", startDate: "2026-10-17", endDate: "2026-11-01",
    });
    const dashboard = buildDashboard(dataset, filters);

    expect(dashboard.datasetDateRange).toEqual({ startDate: "2026-10-01", endDate: "2026-10-30" });
    expect(dashboard.selectedDateRange).toEqual({ startDate: "2026-10-17", endDate: "2026-10-30" });
    expect(dashboard.overview).toMatchObject({ recordCount: 14, totalRequests: 3_169_750 });
    expect(dashboard.services).toMatchObject([{ service: "search", regions: ["ap-southeast-1"] }]);
    expect(dashboard.dailySeries.map(({ date }) => date)).toHaveLength(14);
    expect(dashboard.serviceDailySeries).toHaveLength(14);
    expect(dashboard.serviceDailySeries[0]).toMatchObject({ service: "search", date: "2026-10-17", recordCount: 1 });
    expect(dashboard.insights.map(({ service, metric }) => [service, metric])).toEqual([
      ["search", "error_rate"],
      ["search", "average_daily_p95_latency"],
    ]);
    expect(dashboard.insights[0].currentValue).toBeCloseTo(2.6951);
    expect(dashboard.insights[1].currentValue).toBeCloseTo(1_058.7143);

    const full = buildDashboard(dataset, {});
    expect(full.insights).toEqual(dashboard.insights);
    expect(full.dataQuality).toEqual(dashboard.dataQuality);
    const earlier = buildDashboard(dataset, { service: "search", endDate: "2026-10-23" });
    expect(earlier.insights.map(({ metric }) => metric)).toEqual(["average_daily_p95_latency"]);
    expect(earlier.insights[0].currentValue).toBeCloseTo(330.8571);
    expect(buildDashboard(dataset, { service: "search", startDate: "2026-10-18" }).insights).toEqual([]);
  });

  it("returns empty aggregates when combined filters match nothing", async () => {
    const dataset = await loadServiceUsage();
    const dashboard = buildDashboard(dataset, { service: "search", search: "ledger" });

    expect(dashboard.services).toEqual([]);
    expect(dashboard.dailySeries).toEqual([]);
    expect(dashboard.serviceDailySeries).toEqual([]);
    expect(dashboard.insights).toEqual([]);
    expect(dashboard.overview).toMatchObject({ totalRequests: 0, errorRatePercent: null, averageDailyP95Ms: null });
    expect(buildDashboard(dataset, { startDate: "2026-11-01" }).selectedDateRange).toBeNull();
  });

  it("returns an empty dashboard when there are no source rows", () => {
    expect(buildDashboard(processServiceUsage([]), {})).toMatchObject({
      datasetDateRange: null,
      selectedDateRange: null,
      overview: { recordCount: 0, totalRequests: 0, errorRatePercent: null },
      services: [],
      dailySeries: [],
      serviceDailySeries: [],
      insights: [],
    });
  });

  it.each([
    { startDate: "2026-02-30" },
    { startDate: "2026-10-30", endDate: "2026-10-01" },
    { service: ["search", "ledger"] },
    { service: "   " },
    { unrelated: "value" },
  ])("rejects invalid query %j", (query) => {
    expect(dashboardQuerySchema.safeParse(query).success).toBe(false);
  });
});

describe("insight guardrails", () => {
  function compareWeeks(
    previous: Partial<ServiceUsageRecord>,
    current: Partial<ServiceUsageRecord>,
    missing?: number,
  ) {
    const rows = Array.from({ length: 14 }, (_, index): ServiceUsageRecord => ({
      service: "example",
      region: "region",
      requests: 1_000,
      errors: 10,
      p95_ms: 100,
      cost_usd: 10,
      ...(index < 7 ? previous : current),
      date: `2026-10-${String(index + 1).padStart(2, "0")}`,
    })).filter((_, index) => index !== missing);
    return buildDashboard(processServiceUsage(rows), {}).insights;
  }

  it("detects worsening errors and latency for an arbitrary service", () => {
    expect(compareWeeks({}, { errors: 30, p95_ms: 150 })).toMatchObject([
      { service: "example", metric: "error_rate", previousValue: 1, currentValue: 3, percentageChange: 200 },
      { service: "example", metric: "average_daily_p95_latency", previousValue: 100, currentValue: 150, percentageChange: 50 },
    ]);
  });

  it("alerts on meaningful cost growth even when error rate and latency are steady", () => {
    expect(compareWeeks({}, { cost_usd: 20 })).toMatchObject([
      { metric: "infrastructure_cost", previousValue: 70, currentValue: 140, percentageChange: 100 },
    ]);
  });

  it("suppresses traffic-driven cost increases and tiny baselines", () => {
    expect(compareWeeks({}, { requests: 2_000, errors: 20, cost_usd: 20 })).toEqual([]);
    expect(compareWeeks({ errors: 0, p95_ms: 1, cost_usd: 1 }, { errors: 25, p95_ms: 100, cost_usd: 30 }))
      .toEqual([]);
  });

  it("requires comparable weeks and complete coverage for each metric", () => {
    expect(compareWeeks({}, { errors: 30, p95_ms: 200, cost_usd: 20 }, 2)).toEqual([]);
    expect(compareWeeks({ p95_ms: null, cost_usd: -1 }, { errors: 30, p95_ms: 200, cost_usd: 20 }))
      .toMatchObject([{ metric: "error_rate" }]);
  });
});
