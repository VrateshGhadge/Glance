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
