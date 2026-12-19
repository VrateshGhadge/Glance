import { readFile } from "node:fs/promises";
import type { ProcessedServiceUsageRecord } from "../../../shared/types.ts";
import {
  serviceUsageRecordSchema,
  serviceUsageRowsSchema,
  type SourceUsageRecord,
} from "../schemas/service-usage.ts";

type SourceRow = {
  row: number;
  record: SourceUsageRecord;
  service: string;
};

type ExcludedRecord =
  | { row: number; record: unknown; reason: "invalid_record"; issues: { path: string; message: string }[] }
  | { row: number; record: SourceUsageRecord; reason: "exact_duplicate"; duplicateOfRow: number }
  | {
      row: number;
      record: SourceUsageRecord;
      reason: "equivalent_service_date" | "conflicting_service_date";
      retainedRow: number | null;
    };

type DataWarning =
  | { row: number; code: "normalized_service"; originalService: string; service: string }
  | { row: number; code: "missing_p95"; date: string; service: string }
  | { row: number; code: "negative_cost"; date: string; service: string; reportedCostUsd: number };

export interface ProcessedServiceUsage {
  sourceRecordCount: number;
  records: ProcessedServiceUsageRecord[];
  excludedRecords: ExcludedRecord[];
  warnings: DataWarning[];
  missingServiceDates: { date: string; service: string }[];
}

const datasetUrl = new URL("../../data/service-usage.json", import.meta.url);
const dayInMs = 86_400_000;

export async function loadServiceUsage(): Promise<ProcessedServiceUsage> {
  const contents = await readFile(datasetUrl, "utf8");
  return processServiceUsage(JSON.parse(contents));
}

export function processServiceUsage(input: unknown): ProcessedServiceUsage {
  const rows = serviceUsageRowsSchema.parse(input);
  const records: ProcessedServiceUsageRecord[] = [];
  const excludedRecords: ExcludedRecord[] = [];
  const warnings: DataWarning[] = [];
  const exactRows = new Map<string, number>();
  const serviceDays = new Map<string, SourceRow[]>();

  rows.forEach((record, index) => {
    const row = index + 1;
    const parsed = serviceUsageRecordSchema.safeParse(record);
    if (!parsed.success) {
      excludedRecords.push({
        row, record, reason: "invalid_record",
        issues: parsed.error.issues.map(({ path, message }) => ({ path: path.join("."), message })),
      });
      return;
    }

    const source = parsed.data;
    const signature = JSON.stringify(source);
    const duplicateOfRow = exactRows.get(signature);
    if (duplicateOfRow !== undefined) {
      excludedRecords.push({ row, record: source, reason: "exact_duplicate", duplicateOfRow });
      return;
    }
    exactRows.set(signature, row);

    const service = source.service.trim().toLowerCase();
    if (source.service !== service) {
      warnings.push({ row, code: "normalized_service", originalService: source.service, service });
    }

    const key = serviceDayKey(source.date, service);
    const group = serviceDays.get(key) ?? [];
    group.push({ row, record: source, service });
    serviceDays.set(key, group);
  });

  const services = new Set<string>();
  const dates = new Set<string>();
  for (const group of serviceDays.values()) {
    services.add(group[0].service);
    dates.add(group[0].record.date);
    const retained = chooseRecord(group);

    for (const candidate of group) {
      if (candidate === retained) continue;
      excludedRecords.push({
        row: candidate.row,
        record: candidate.record,
        reason: retained && sameObservation(candidate.record, retained.record)
          ? "equivalent_service_date"
          : "conflicting_service_date",
        retainedRow: retained?.row ?? null,
      });
    }

    if (!retained) continue;
    const { row, service, record } = retained;
    const { date, cost_usd } = record;
    const p95_ms = record.p95_ms ?? null;
    if (p95_ms === null) warnings.push({ row, code: "missing_p95", date, service });
    if (cost_usd < 0) warnings.push({ row, code: "negative_cost", date, service, reportedCostUsd: cost_usd });

    records.push({ ...record, service, p95_ms, cost_usd: cost_usd < 0 ? null : cost_usd });
  }

  records.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
  return {
    sourceRecordCount: rows.length,
    records,
    excludedRecords: excludedRecords.sort((a, b) => a.row - b.row),
    warnings: warnings.sort((a, b) => a.row - b.row),
    missingServiceDates: findMissingServiceDates(records, [...dates].sort(), [...services].sort()),
  };
}

function chooseRecord(group: SourceRow[]): SourceRow | undefined {
  const canonical = group.filter(({ record, service }) => record.service === service);
  const preferred = canonical.length > 0 ? canonical : group;
  const first = preferred[0];
  return preferred.every(({ record }) => sameObservation(record, first.record)) ? first : undefined;
}

function sameObservation(a: SourceUsageRecord, b: SourceUsageRecord): boolean {
  return a.region === b.region && a.requests === b.requests && a.errors === b.errors
    && (a.p95_ms ?? null) === (b.p95_ms ?? null) && a.cost_usd === b.cost_usd;
}

function serviceDayKey(date: string, service: string): string {
  return `${date}:${service}`;
}

function findMissingServiceDates(
  records: ProcessedServiceUsageRecord[],
  dates: string[],
  services: string[],
): ProcessedServiceUsage["missingServiceDates"] {
  if (dates.length === 0) return [];

  const present = new Set(records.map(({ date, service }) => serviceDayKey(date, service)));
  const missing: ProcessedServiceUsage["missingServiceDates"] = [];
  const start = Date.parse(dates[0]);
  const end = Date.parse(dates[dates.length - 1]);
  for (let day = start; day <= end; day += dayInMs) {
    const date = new Date(day).toISOString().slice(0, 10);
    for (const service of services) {
      if (!present.has(serviceDayKey(date, service))) missing.push({ date, service });
    }
  }
  return missing;
}
