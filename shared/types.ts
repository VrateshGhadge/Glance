/** One raw daily service/region observation as provided by service-usage.json. */
export interface ServiceUsageRecord {
  /** Calendar date in YYYY-MM-DD format. */
  date: string;
  /** Source label, which can contain inconsistent casing. */
  service: string;
  region: string;
  requests: number;
  errors: number;
  /** Daily 95th-percentile latency in milliseconds, or null if missing. */
  p95_ms: number | null;
  /** Reported USD cost. The source includes a negative value. */
  cost_usd: number;
}

/** A validated service-day with a normalized service label and usable metrics. */
export interface ProcessedServiceUsageRecord extends Omit<ServiceUsageRecord, "cost_usd"> {
  /** USD cost eligible for recorded spend totals, or null if excluded. */
  cost_usd: number | null;
}

export interface DateRange {
  startDate: string;
  endDate: string;
}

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

export interface ServiceInfo {
  service: string;
  regions: string[];
}

export interface ServicesResponse {
  services: ServiceInfo[];
}

export interface DashboardFilters {
  service?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

export interface OperationalInsight {
  service: string;
  metric: "error_rate" | "average_daily_p95_latency" | "infrastructure_cost";
  previousValue: number;
  currentValue: number;
  percentageChange: number;
  explanation: string;
}

type AuditedRecord = Omit<ServiceUsageRecord, "p95_ms"> & { p95_ms?: number | null };

export type ExcludedRecord =
  | { row: number; record: unknown; reason: "invalid_record"; issues: { path: string; message: string }[] }
  | { row: number; record: AuditedRecord; reason: "exact_duplicate"; duplicateOfRow: number }
  | {
      row: number;
      record: AuditedRecord;
      reason: "equivalent_service_date" | "conflicting_service_date";
      retainedRow: number | null;
    };

export type DataWarning =
  | { row: number; code: "normalized_service"; originalService: string; service: string }
  | { row: number; code: "missing_p95"; date: string; service: string }
  | { row: number; code: "negative_cost"; date: string; service: string; reportedCostUsd: number };

export interface DataQualityReport {
  sourceRecordCount: number;
  excludedRecords: ExcludedRecord[];
  warnings: DataWarning[];
  missingServiceDates: { date: string; service: string }[];
}

export type DailyUsageStatistics = { date: string } & UsageStatistics;

export interface DashboardResponse {
  overview: UsageStatistics;
  services: (ServiceInfo & UsageStatistics)[];
  dailySeries: DailyUsageStatistics[];
  serviceDailySeries: (DailyUsageStatistics & { service: string })[];
  insights: OperationalInsight[];
  dataQuality: DataQualityReport;
  datasetDateRange: DateRange | null;
  selectedDateRange: DateRange | null;
}

export interface ApiErrorResponse {
  error: {
    code: "INVALID_QUERY" | "NOT_FOUND" | "INTERNAL_ERROR";
    message: string;
    details?: { path: string; message: string }[];
  };
}
